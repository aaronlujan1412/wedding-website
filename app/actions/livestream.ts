"use server";

import { hasHelperAccess } from "@/components/helpers/access";
import {
  guestView,
  type GuestView,
  type StreamSnapshot,
} from "@/components/livestream/stream";
import { completeStream, readStream } from "@/lib/mux";

type Result<T> = { data: T | null; error: string | null };

/**
 * What the guest page shows, and its poll. Public, like the page: it
 * answers with playback IDs, which are public by design.
 */
export async function readLivestream(): Promise<Result<GuestView>> {
  try {
    const [stream, tester] = await Promise.all([readStream(), hasHelperAccess()]);
    return { data: guestView(stream, tester), error: null };
  } catch (error) {
    console.error("livestream: couldn't read the stream from Mux", error);
    return { data: null, error: "We can’t reach the stream right now." };
  }
}

const LOCKED = "That needs the helpers’ code.";

/** The coordinator's desk: the stream and its YouTube copy, and its poll. */
export async function readStreamDesk(): Promise<Result<StreamSnapshot>> {
  if (!(await hasHelperAccess())) return { data: null, error: LOCKED };
  try {
    return { data: await readStream(), error: null };
  } catch (error) {
    console.error("livestream: couldn't read the stream from Mux", error);
    return { data: null, error: "Can’t reach Mux. Checking again in a few seconds." };
  }
}

/**
 * Ends the broadcast for everyone and finishes the recording, so guests get
 * the replay straight away instead of a reconnect screen. Behind the code:
 * every export here is a public endpoint, and this one stops the wedding.
 */
export async function endBroadcast(): Promise<Result<StreamSnapshot>> {
  if (!(await hasHelperAccess())) return { data: null, error: LOCKED };
  try {
    await completeStream();
    return { data: await readStream(), error: null };
  } catch (error) {
    console.error("livestream: couldn't end the broadcast", error);
    return { data: null, error: "That didn’t go through. Try again in a moment." };
  }
}
