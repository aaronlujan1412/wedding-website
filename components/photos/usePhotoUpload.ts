"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  KEEP_ORIGINALS,
  ORIGINAL_WORTH_KEEPING_RATIO,
} from "@/lib/photo-config";
import { preparePhoto } from "./downscale";
import { sendOriginalHome } from "./sendOriginal";

export type QueueItem = {
  key: string;
  name: string;
  status: "working" | "done" | "error";
  message?: string;
};

export type PhotoActions = {
  /** Saves the web-sized copy and returns the new row's id. */
  upload: (
    body: FormData,
  ) => Promise<{ data: { id: string } | null; error: string | null }>;
  /** Mints a ticket authorising one direct push to the home server. */
  createOriginalUpload: (
    photoId: string,
  ) => Promise<{ data: { ticket: string } | null }>;
  /** Records that the home server accepted it. */
  confirmOriginalAtHome: (photoId: string) => Promise<unknown>;
  /** Fallback: park the original in Supabase when home does not answer. */
  attachOriginal: (photoId: string, body: FormData) => Promise<unknown>;
};

/**
 * Where a batch is, as counts. Null when nothing is uploading.
 *
 * `originals` starts at one per photo and only ever shrinks — as photos fail,
 * or turn out not worth a second upload — so the bar never moves backwards.
 */
type BatchCounts = {
  stage: "adding" | "originals";
  photos: number;
  /** Web copies settled, saved or not. */
  added: number;
  originals: number;
  /** Originals settled: at home, parked in Supabase, or given up on. */
  sent: number;
  /** How far the original on the wire has got, 0 to 1. */
  current: number;
};

export type BatchProgress = BatchCounts & { fraction: number };

/**
 * An original is several times its web copy's bytes and is most of the wait,
 * so it gets that much more of the bar. Only the bar's pace depends on this.
 */
const ORIGINAL_SHARE = 3;

function fractionOf(c: BatchCounts) {
  const total = c.photos + ORIGINAL_SHARE * c.originals;
  const done = c.added + ORIGINAL_SHARE * (c.sent + c.current);
  return total === 0 ? 1 : Math.min(1, done / total);
}

/**
 * Asks the phone not to lock mid-upload: a locked phone suspends the page and
 * the full-size copies with it. Best-effort, as older browsers have no wake lock.
 */
async function keepScreenOn(): Promise<() => void> {
  try {
    const lock = await navigator.wakeLock?.request("screen");
    return () => void lock?.release().catch(() => {});
  } catch {
    return () => {};
  }
}

/** Where the browser allows it, asks before closing a page mid-upload. */
function askBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault();
}

/**
 * Shared by the guest panel and the host panel; only the actions differ.
 *
 * Two passes on purpose. The first sends the resized copies, because that is
 * what makes the photo appear on the site. The originals follow, and the batch
 * isn't done until they have: the progress bar covers both, so "wait for the
 * bar" is the one thing a guest needs to know.
 */
export function usePhotoUpload(actions: PhotoActions) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [counts, setCounts] = useState<BatchCounts | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function update(key: string, patch: Partial<QueueItem>) {
    setQueue((q) => q.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function count(patch: (c: BatchCounts) => Partial<BatchCounts>) {
    setCounts((c) => (c ? { ...c, ...patch(c) } : c));
  }

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;

    const picked = Array.from(files).map((file) => ({
      file,
      key: crypto.randomUUID(),
    }));

    setQueue((q) => [
      ...picked.map(({ file, key }) => ({
        key,
        name: file.name,
        status: "working" as const,
      })),
      ...q,
    ]);
    setCounts({
      stage: "adding",
      photos: picked.length,
      added: 0,
      originals: picked.length,
      sent: 0,
      current: 0,
    });

    const releaseScreen = await keepScreenOn();
    window.addEventListener("beforeunload", askBeforeLeaving);

    try {
      const originals = await addPhotos(picked);
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
      await sendOriginals(originals);
    } finally {
      window.removeEventListener("beforeunload", askBeforeLeaving);
      releaseScreen();
      setCounts(null);
    }
  }

  async function addPhotos(picked: { file: File; key: string }[]) {
    const originals: { id: string; file: File }[] = [];

    // Sequential on purpose: venue wifi is the constraint here, and a dozen
    // parallel uploads on a weak connection is how you get a dozen timeouts.
    for (const { file, key } of picked) {
      try {
        const prepared = await preparePhoto(file);

        const body = new FormData();
        body.set("file", prepared.file);
        body.set("width", String(prepared.width));
        body.set("height", String(prepared.height));

        const result = await actions.upload(body);
        if (result.error || !result.data) {
          update(key, {
            status: "error",
            message: result.error ?? "That one didn't go through.",
          });
          count((c) => ({ added: c.added + 1, originals: c.originals - 1 }));
          continue;
        }

        update(key, { status: "done" });

        const worthKeeping =
          file.size > prepared.file.size * ORIGINAL_WORTH_KEEPING_RATIO;
        if (KEEP_ORIGINALS && worthKeeping) {
          originals.push({ id: result.data.id, file });
          count((c) => ({ added: c.added + 1 }));
        } else {
          count((c) => ({ added: c.added + 1, originals: c.originals - 1 }));
        }
      } catch {
        update(key, {
          status: "error",
          message: "We couldn't read that one — try a JPEG or PNG.",
        });
        count((c) => ({ added: c.added + 1, originals: c.originals - 1 }));
      }
    }

    return originals;
  }

  async function sendOriginals(originals: { id: string; file: File }[]) {
    count(() => ({ stage: "originals" }));

    for (const { id, file } of originals) {
      await sendOriginal(id, file);
      count((c) => ({ sent: c.sent + 1, current: 0 }));
    }
  }

  async function sendOriginal(id: string, file: File) {
    // Straight to the home server, so the full-resolution file never touches
    // Supabase and its storage tier stops being the limit on keeping these.
    let delivered = false;
    try {
      const ticket = await actions.createOriginalUpload(id);
      if (ticket.data) {
        delivered = await sendOriginalHome(file, ticket.data.ticket, (f) =>
          count(() => ({ current: f })),
        );
        if (delivered) await actions.confirmOriginalAtHome(id);
      }
    } catch {
      // Fall through to the bucket.
    }

    if (delivered) return;

    // The home server is down, and a wedding photo uploads exactly once —
    // so park it in Supabase rather than lose it. pull-originals.mjs drains
    // that bucket later, and it should normally be empty.
    const body = new FormData();
    body.set("file", file);
    try {
      await actions.attachOriginal(id, body);
    } catch {
      // Best-effort by design. The photo is already saved and shown; losing
      // the full-size copy costs an archive entry, not the guest's upload.
    }
  }

  return {
    queue,
    progress: counts && { ...counts, fraction: fractionOf(counts) },
    inputRef,
    handleFiles,
    done: queue.filter((i) => i.status === "done").length,
  };
}
