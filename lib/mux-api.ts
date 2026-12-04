import "server-only";

/**
 * The one way this app talks to Mux, shared by the live stream (`mux.ts`) and
 * guest videos (`mux-videos.ts`).
 *
 * Needs MUX_TOKEN_ID and MUX_TOKEN_SECRET: an access token with Mux Video read
 * and write. Callers narrow whatever comes back before it leaves the server,
 * because Mux's objects carry credentials (a live stream's key, an upload's
 * signed URL) next to the harmless fields.
 */

const API = "https://api.mux.com/video/v1";

export type PlaybackId = { id: string; policy: string };

export class MuxError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function mux<T>(path: string, init?: RequestInit): Promise<T> {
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
  // A delete answers 204 with no body at all.
  if (response.status === 204) return undefined as T;
  return ((await response.json()) as { data: T }).data;
}

/** The public playback id, the only kind this app hands to a browser. */
export function publicId(ids: PlaybackId[] | undefined) {
  return ids?.find((p) => p.policy === "public")?.id ?? null;
}
