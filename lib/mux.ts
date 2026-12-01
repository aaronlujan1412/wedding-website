import "server-only";

import type { CopyStatus, StreamSnapshot } from "@/components/livestream/stream";

/**
 * The ceremony's live stream, read straight from Mux's API.
 *
 * Mux's live stream object carries the stream key, which is as good as a
 * password to broadcast as the wedding. Nothing in this file returns Mux's
 * objects: every read is narrowed to a `StreamSnapshot` before it leaves.
 *
 * Needs MUX_TOKEN_ID and MUX_TOKEN_SECRET (an access token with Mux Video
 * read and write) and MUX_LIVE_STREAM_ID, which `scripts/mux-setup.mjs`
 * prints when it creates the stream.
 */

const API = "https://api.mux.com/video/v1";

type PlaybackId = { id: string; policy: string };

type LiveStream = {
  status: "idle" | "active" | "disabled";
  playback_ids?: PlaybackId[];
  /** Oldest first: the newest recording is the last one. */
  recent_asset_ids?: string[];
  active_asset_id?: string;
  simulcast_targets?: { passthrough?: string; status: CopyStatus }[];
};

type Asset = {
  status: "preparing" | "ready" | "errored";
  /** Seconds since the epoch, as a string. */
  created_at: string;
  playback_ids?: PlaybackId[];
  /** Seconds. Missing while it's still being made. */
  duration?: number;
  /**
   * Each stretch of a live recording, back to back: the camera's, and the
   * "be right back" slate's while it was gone. The first one's start is
   * where the video's own clock begins.
   */
  recording_times?: { started_at: string; duration: number; type: string }[];
};

class MuxError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function mux<T>(path: string, init?: RequestInit): Promise<T> {
  const id = process.env.MUX_TOKEN_ID;
  const secret = process.env.MUX_TOKEN_SECRET;
  if (!id || !secret) {
    throw new Error("MUX_TOKEN_ID and MUX_TOKEN_SECRET aren't set");
  }

  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${btoa(`${id}:${secret}`)}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new MuxError(
      `Mux answered ${response.status} to ${init?.method ?? "GET"} ${path}`,
      response.status,
    );
  }
  return ((await response.json()) as { data: T }).data;
}

function streamPath() {
  const id = process.env.MUX_LIVE_STREAM_ID;
  if (!id) throw new Error("MUX_LIVE_STREAM_ID isn't set");
  return `/live-streams/${id}`;
}

function publicId(ids: PlaybackId[] | undefined) {
  return ids?.find((p) => p.policy === "public")?.id ?? null;
}

async function fetchSnapshot(): Promise<StreamSnapshot> {
  const stream = await mux<LiveStream>(streamPath());

  // A recording deleted after a test 404s while its id is still in the
  // list. That's "no recording", not a stream that can't be read.
  const assetId = stream.active_asset_id ?? stream.recent_asset_ids?.at(-1);
  const asset = assetId
    ? await mux<Asset>(`/assets/${assetId}`).catch((error: unknown) => {
        if (error instanceof MuxError && error.status === 404) return null;
        throw error;
      })
    : null;

  return {
    live: stream.status === "active",
    livePlaybackId: publicId(stream.playback_ids),
    recording: asset && {
      playbackId: publicId(asset.playback_ids),
      ready: asset.status === "ready",
      createdAt: Number(asset.created_at) * 1000,
      startedAt:
        Date.parse(asset.recording_times?.[0]?.started_at ?? "") ||
        Number(asset.created_at) * 1000,
      duration: asset.duration ?? null,
    },
    copies: (stream.simulcast_targets ?? []).map((target) => ({
      name: target.passthrough || "Copy",
      status: target.status,
    })),
  };
}

/**
 * Every open guest page asks every 15 seconds, and fifty of them would be
 * a lot of calls to Mux for one answer. Each server instance shares one
 * answer for five seconds: the promise is shared, so callers arriving
 * while a read is in flight wait on that read instead of starting another.
 */
const FRESH_FOR_MS = 5_000;
let shared: { at: number; snapshot: Promise<StreamSnapshot> } | null = null;

export function readStream(): Promise<StreamSnapshot> {
  if (shared && Date.now() - shared.at < FRESH_FOR_MS) return shared.snapshot;

  const snapshot = fetchSnapshot();
  shared = { at: Date.now(), snapshot };
  // A failed read isn't shared: the next caller tries again.
  snapshot.catch(() => {
    if (shared?.snapshot === snapshot) shared = null;
  });
  return snapshot;
}

/**
 * Ends the broadcast now. Without this, a camera that stops cleanly still
 * leaves the stream open for the whole reconnect window, in case it comes
 * back, and guests sit on "be right back" for ten minutes after the vows.
 * This finishes the recording at once; Mux lets go of the camera a minute
 * later, giving whoever's holding it time to stop it.
 */
export async function completeStream() {
  await mux(`${streamPath()}/complete`, { method: "PUT" });
  shared = null;
}
