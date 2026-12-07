"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  KEEP_ORIGINALS,
  ORIGINALS_ENDPOINT,
  ORIGINAL_WORTH_KEEPING_RATIO,
} from "@/lib/photo-config";
import { preparePhoto } from "./downscale";
import { sendOriginalHome } from "./sendOriginal";
import { sendFile } from "./transfer";
import type { VideoStatus } from "./types";
import { isVideoFile } from "./video";

export type QueueItem = {
  key: string;
  name: string;
  status: "working" | "done" | "error";
  /** Under the name: why it failed, or what happens next. */
  message?: string;
};

type Result<T> = { data: T | null; error: string | null };

export type AlbumActions = {
  photos: {
    /** Saves the web-sized copy and returns the new row's id. */
    upload: (body: FormData) => Promise<Result<{ id: string }>>;
    /** Mints a ticket authorising one direct push to the home server. */
    createOriginalUpload: (
      photoId: string,
    ) => Promise<{ data: { ticket: string } | null }>;
    /** Records that the home server accepted it. */
    confirmOriginalAtHome: (photoId: string) => Promise<unknown>;
    /** Fallback: park the original in Supabase when home does not answer. */
    attachOriginal: (photoId: string, body: FormData) => Promise<unknown>;
  };
  videos: {
    /** A row for one video, and a ticket to send the untouched file home. */
    start: () => Promise<Result<{ id: string; ticket: string | null }>>;
    /** A one-time Mux upload URL, opened once the home pass is over. */
    openStream: (
      videoId: string,
      originalAtHome: boolean,
    ) => Promise<Result<{ url: string }>>;
    /** Where each video has got to, asking Mux about any still on the way. */
    check: (
      videoIds: string[],
    ) => Promise<Result<{ id: string; status: VideoStatus }[]>>;
  };
};

/**
 * Where a batch is. Null when nothing is uploading.
 *
 * The bar is measured in bytes, so a 300 MB video is most of a batch and a
 * 3 MB photo isn't. `total` starts at every pass the batch might make and only
 * ever shrinks, as passes turn out not to happen, so the bar never moves
 * backwards.
 */
type Batch = {
  stage: "photos" | "originals" | "videos";
  photos: number;
  /** Photos' web copies settled, saved or not. */
  added: number;
  videos: number;
  /** Videos settled, sent or not. */
  sent: number;
  total: number;
  /** Bytes of the passes that have finished, or given up. */
  done: number;
  /** Bytes of the transfer on the wire right now. */
  current: number;
};

export type BatchProgress = Pick<
  Batch,
  "stage" | "photos" | "added" | "videos" | "sent"
> & { fraction: number };

/**
 * What a photo's web copy counts for on the bar. It's ~500 KB, but it's
 * resized on the phone first, which takes longer than its size suggests.
 */
const WEB_COPY_BYTES = 1_000_000;

/** How often an uploader's page asks whether Mux has finished, and for how long. */
const WATCH_EVERY_MS = 5_000;
const WATCH_FOR_MS = 15 * 60_000;

function sum<T>(items: T[], of: (item: T) => number) {
  return items.reduce((total, item) => total + of(item), 0);
}

const photoOriginalBytes = (file: File) => (KEEP_ORIGINALS ? file.size : 0);
const videoHomeBytes = (file: File) => (ORIGINALS_ENDPOINT ? file.size : 0);

function fractionOf(b: Batch) {
  return b.total === 0 ? 1 : Math.min(1, (b.done + b.current) / b.total);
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Shared by the guest panel and the host panel; only the actions differ.
 *
 * Photos go first, in two passes: the resized copies, because that is what
 * makes them appear on the site, then the originals. Videos come last, each
 * one home and then to Mux — they're the long part, and a guest who gives up
 * halfway through one has every photo safe already. The batch isn't done
 * until all of it is: one progress bar covers the lot, so "wait for the bar"
 * is the one thing a guest needs to know.
 */
export function usePhotoUpload(actions: AlbumActions) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [batch, setBatch] = useState<Batch | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const router = useRouter();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function update(key: string, patch: Partial<QueueItem>) {
    setQueue((q) => q.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function fail(key: string, message: string) {
    update(key, { status: "error", message });
  }

  function track(patch: (b: Batch) => Partial<Batch>) {
    setBatch((b) => (b ? { ...b, ...patch(b) } : b));
  }

  /** A pass finished: all of its bytes count. */
  function settle(bytes: number) {
    track((b) => ({ done: b.done + bytes, current: 0 }));
  }

  /**
   * A pass won't finish, or won't happen at all. What already went still
   * counts, and the rest comes off the total, so the bar holds still or
   * jumps forward but never slides back.
   */
  function release(bytes: number) {
    track((b) => ({
      done: b.done + b.current,
      total: b.total - (bytes - b.current),
      current: 0,
    }));
  }

  /** How far the transfer on the wire has got, for a pass of `bytes`. */
  const onWire = (bytes: number) => (fraction: number) =>
    track(() => ({ current: fraction * bytes }));

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;

    const picked = Array.from(files).map((file) => ({
      file,
      key: crypto.randomUUID(),
    }));
    const photos = picked.filter(({ file }) => !isVideoFile(file));
    const videos = picked.filter(({ file }) => isVideoFile(file));

    setQueue((q) => [
      ...picked.map(({ file, key }) => ({
        key,
        name: file.name,
        status: "working" as const,
      })),
      ...q,
    ]);
    setBatch({
      stage: photos.length > 0 ? "photos" : "videos",
      photos: photos.length,
      added: 0,
      videos: videos.length,
      sent: 0,
      total:
        sum(photos, ({ file }) => WEB_COPY_BYTES + photoOriginalBytes(file)) +
        sum(videos, ({ file }) => videoHomeBytes(file) + file.size),
      done: 0,
      current: 0,
    });

    const releaseScreen = await keepScreenOn();
    window.addEventListener("beforeunload", askBeforeLeaving);

    let processing: { id: string; key: string }[] = [];
    try {
      const originals = await addPhotos(photos);
      if (photos.length > 0) router.refresh();
      await sendOriginals(originals);
      processing = await sendVideos(videos);
    } finally {
      if (inputRef.current) inputRef.current.value = "";
      window.removeEventListener("beforeunload", askBeforeLeaving);
      releaseScreen();
      setBatch(null);
    }

    if (processing.length > 0) void watchVideos(processing);
  }

  async function addPhotos(picked: { file: File; key: string }[]) {
    const originals: { id: string; file: File }[] = [];

    // Sequential on purpose: venue wifi is the constraint here, and a dozen
    // parallel uploads on a weak connection is how you get a dozen timeouts.
    for (const { file, key } of picked) {
      const original = photoOriginalBytes(file);
      try {
        const prepared = await preparePhoto(file);

        const body = new FormData();
        body.set("file", prepared.file);
        if (prepared.thumb) body.set("thumb", prepared.thumb);
        body.set("width", String(prepared.width));
        body.set("height", String(prepared.height));

        const result = await actions.photos.upload(body);
        if (result.error || !result.data) {
          fail(key, result.error ?? "That one didn't go through.");
          release(WEB_COPY_BYTES + original);
          continue;
        }

        update(key, { status: "done" });
        settle(WEB_COPY_BYTES);

        const worthKeeping =
          file.size > prepared.file.size * ORIGINAL_WORTH_KEEPING_RATIO;
        if (KEEP_ORIGINALS && worthKeeping) {
          originals.push({ id: result.data.id, file });
        } else {
          release(original);
        }
      } catch {
        fail(key, "We couldn't read that one — try a JPEG or PNG.");
        release(WEB_COPY_BYTES + original);
      } finally {
        track((b) => ({ added: b.added + 1 }));
      }
    }

    return originals;
  }

  async function sendOriginals(originals: { id: string; file: File }[]) {
    if (originals.length === 0) return;
    track(() => ({ stage: "originals" }));

    for (const { id, file } of originals) {
      await sendOriginal(id, file);
      settle(file.size);
    }
  }

  async function sendOriginal(id: string, file: File) {
    // Straight to the home server, so the full-resolution file never touches
    // Supabase and its storage tier stops being the limit on keeping these.
    let delivered = false;
    try {
      const ticket = await actions.photos.createOriginalUpload(id);
      if (ticket.data) {
        delivered = await sendOriginalHome(
          file,
          ticket.data.ticket,
          onWire(file.size),
        );
        if (delivered) await actions.photos.confirmOriginalAtHome(id);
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
      await actions.photos.attachOriginal(id, body);
    } catch {
      // Best-effort by design. The photo is already saved and shown; losing
      // the full-size copy costs an archive entry, not the guest's upload.
    }
  }

  async function sendVideos(picked: { file: File; key: string }[]) {
    if (picked.length === 0) return [];
    track(() => ({ stage: "videos" }));

    const processing: { id: string; key: string }[] = [];
    for (const { file, key } of picked) {
      const id = await sendVideo(file, key);
      if (id) processing.push({ id, key });
      track((b) => ({ sent: b.sent + 1 }));
    }
    return processing;
  }

  /** One video, home and then to Mux. Its row's id once Mux has it, or null. */
  async function sendVideo(file: File, key: string) {
    const home = videoHomeBytes(file);
    // What's still to settle or release, whichever way this goes.
    let owed = home + file.size;
    const settleNext = (bytes: number) => {
      settle(bytes);
      owed -= bytes;
    };
    const releaseNext = (bytes: number) => {
      release(bytes);
      owed -= bytes;
    };

    try {
      const started = await actions.videos.start();
      if (!started.data) {
        fail(key, started.error ?? "That video didn't go through. Try again?");
        releaseNext(owed);
        return null;
      }
      const { id, ticket } = started.data;

      // The untouched file first: it's the one copy nothing can replace.
      // A home server that doesn't answer costs this video its archive copy,
      // never its place on the site, and Mux keeps it at 4K instead.
      let atHome = false;
      if (home > 0) {
        if (ticket) atHome = await sendOriginalHome(file, ticket, onWire(home));
        if (atHome) settleNext(home);
        else releaseNext(home);
      }

      const stream = await actions.videos.openStream(id, atHome);
      if (!stream.data) {
        fail(key, stream.error ?? "That video didn't go through. Try again?");
        releaseNext(owed);
        return null;
      }

      const sent = await sendFile({
        method: "PUT",
        url: stream.data.url,
        file,
        headers: { "content-type": file.type || "application/octet-stream" },
        onProgress: onWire(file.size),
      });
      if (!sent) {
        fail(key, "That video didn't go through. Try again?");
        releaseNext(owed);
        return null;
      }

      settleNext(file.size);
      update(key, {
        status: "done",
        message: "Getting it ready to play — it'll show up in a minute or two.",
      });
      return id;
    } catch {
      // A dropped connection throws from a server action rather than
      // returning an error.
      fail(key, "That video didn't go through. Try again?");
      releaseNext(owed);
      return null;
    }
  }

  /**
   * Mux takes a minute or two to make a video playable. Rather than leave the
   * guest wondering where it went, the page asks after each one and refreshes
   * the gallery as they land.
   */
  async function watchVideos(entries: { id: string; key: string }[]) {
    let waiting = entries;
    const until = Date.now() + WATCH_FOR_MS;

    while (waiting.length > 0 && Date.now() < until && mounted.current) {
      await sleep(WATCH_EVERY_MS);

      let answer: Awaited<ReturnType<AlbumActions["videos"]["check"]>>;
      try {
        answer = await actions.videos.check(waiting.map((w) => w.id));
      } catch {
        continue;
      }
      // Signed out, or the session ran out. Nothing more to ask.
      if (!answer.data) return;

      const statusOf = new Map(answer.data.map((v) => [v.id, v.status]));
      let landed = false;
      for (const { id, key } of waiting) {
        const status = statusOf.get(id);
        if (status === "ready") {
          update(key, { message: undefined });
          landed = true;
        } else if (status === "failed") {
          fail(key, "We couldn't make that one play. Try again, or another video?");
        }
      }
      if (landed) router.refresh();

      waiting = waiting.filter(({ id }) => {
        const status = statusOf.get(id);
        return status !== "ready" && status !== "failed";
      });
    }
  }

  return {
    queue,
    progress: batch && {
      stage: batch.stage,
      photos: batch.photos,
      added: batch.added,
      videos: batch.videos,
      sent: batch.sent,
      fraction: fractionOf(batch),
    },
    inputRef,
    handleFiles,
    done: queue.filter((i) => i.status === "done").length,
  };
}
