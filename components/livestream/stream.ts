import { CEREMONY_START } from "@/components/schedule/ceremony";

/**
 * The ceremony goes out on one Mux live stream. The camera (a DJI Pocket 3,
 * by USB into OBS on a laptop) pushes it to Mux, Mux plays it on
 * /livestream, and Mux copies it to YouTube from its own servers, so the
 * lodge's internet only ever carries one upload. YouTube is the way in if this site is the thing
 * that's down.
 *
 * There's no table of our own: whether the camera is sending is Mux's to
 * know, and a copy of that answer could only ever disagree with it. The page
 * asks Mux (through `lib/mux.ts`) and this file decides what a guest sees.
 */

/**
 * When guests start seeing the stream. Before it, anything on the stream is
 * a rehearsal, and only someone with the helpers' code (or a host) sees it:
 * a test from the living room shouldn't be the site's livestream for a
 * week. Mountain Standard Time; December has no daylight saving.
 */
export const STREAM_OPENS = Date.parse("2026-12-01T00:00:00-07:00");

/** The ceremony's first minute as an instant, for "that's 6:15 your time". */
export const CEREMONY_STARTS_AT = Date.parse(
  `2026-12-01T${CEREMONY_START}:00-07:00`,
);

/**
 * The YouTube copy, always linked under the player. A channel's `/live`
 * address follows whatever it's streaming now, so this never changes from
 * one broadcast to the next, but only to a PUBLIC broadcast: an unlisted
 * one never shows there. Empty hides the link.
 */
export const YOUTUBE_URL = "https://www.youtube.com/@aaronlujan8267/live";

/** How Mux is getting on copying the stream somewhere else (YouTube). */
export type CopyStatus = "idle" | "starting" | "broadcasting" | "errored";

/**
 * Everything the site knows about the stream, narrowed from Mux's objects.
 * Playback IDs are public by design (the stream has a public playback
 * policy). The stream key never gets this far.
 */
export type StreamSnapshot = {
  /** A broadcast is under way. Mux keeps saying so through a reconnect
      window, while it waits for a camera that dropped to come back. */
  live: boolean;
  livePlaybackId: string | null;
  /** The newest recording: the one being made, while live. */
  recording: {
    playbackId: string | null;
    ready: boolean;
    /** Milliseconds since the epoch. */
    createdAt: number;
    /** The clock time at 0:00 in the video, in milliseconds. */
    startedAt: number;
    /** Seconds, once Mux knows. */
    duration: number | null;
  } | null;
  copies: { name: string; status: CopyStatus }[];
};

/** What the guest page shows. `rehearsal` marks something only the code's
    holders can see, so they know guests aren't watching it too. */
export type GuestView =
  | { kind: "soon" }
  | { kind: "live"; playbackId: string; rehearsal: boolean }
  | { kind: "wrapping-up"; rehearsal: boolean }
  | {
      kind: "replay";
      playbackId: string;
      rehearsal: boolean;
      /** Where the video's clock starts, so a comment can find its moment. */
      startedAt: number;
      duration: number | null;
    };

/**
 * The live stream takes over when Mux says it's live; the recording takes
 * over when it stops. For guests, only from `STREAM_OPENS`: before that,
 * live is a test and every recording is a test's. `tester` is someone with
 * the helpers' code or a host session, who sees the tests.
 */
export function guestView(
  stream: StreamSnapshot,
  tester: boolean,
  now = Date.now(),
): GuestView {
  const open = now >= STREAM_OPENS;

  if (stream.live && stream.livePlaybackId && (open || tester)) {
    return { kind: "live", playbackId: stream.livePlaybackId, rehearsal: !open };
  }

  const recording = stream.recording;
  if (recording && (tester || recording.createdAt >= STREAM_OPENS)) {
    const rehearsal = recording.createdAt < STREAM_OPENS;
    return recording.ready && recording.playbackId
      ? {
          kind: "replay",
          playbackId: recording.playbackId,
          rehearsal,
          startedAt: recording.startedAt,
          duration: recording.duration,
        }
      : { kind: "wrapping-up", rehearsal };
  }

  return { kind: "soon" };
}
