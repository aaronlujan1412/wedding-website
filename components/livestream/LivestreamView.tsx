"use client";

import MuxPlayer from "@mux/mux-player-react/lazy";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { readLivestream } from "@/app/actions/livestream";
import { CEREMONY_START } from "@/components/schedule/ceremony";
import { formatTime } from "@/components/schedule/clock";
import type { Chat } from "./chat";
import { LiveChat } from "./LiveChat";
import { CEREMONY_STARTS_AT, YOUTUBE_URL, type GuestView } from "./stream";

const POLL_MS = 15_000;

/** `--color-primary`. The player takes a colour, not a CSS variable. */
const ACCENT = "#00563f";

/**
 * The guest page under its heading. It asks every 15 seconds while it's on
 * screen, so it turns into the stream when the camera starts and into the
 * replay when it stops, and nobody has to know to refresh. `initial` is
 * null when the server couldn't reach Mux. The comments sit beside the
 * player from the moment there's something to watch.
 */
export function LivestreamView({
  initial,
  initialChat,
}: {
  initial: GuestView | null;
  initialChat: Chat | null;
}) {
  const [view, setView] = useState(initial);

  useEffect(() => {
    let mounted = true;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { data } = await readLivestream();
        // A miss keeps the last answer: a blip at Mux shouldn't pull the
        // player out from under someone watching.
        if (mounted && data) setView(data);
      } catch {
        // A dropped connection throws rather than returning an error.
        // The next tick tries again.
      }
    };
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      mounted = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, []);

  if (!view) return <Unreachable />;

  return (
    <>
      {view.kind !== "soon" && view.rehearsal && (
        <p className="mb-6 rounded-md border border-dashed border-pending px-4 py-2 text-center font-raleway text-xs uppercase tracking-[0.15em] text-pending">
          Rehearsal · Guests won’t see this until December 1
        </p>
      )}
      {view.kind === "soon" ? (
        <Soon />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div>
            {view.kind === "live" && (
              <Player playbackId={view.playbackId} live caption="The ceremony, live" />
            )}
            {view.kind === "replay" && (
              <Player
                playbackId={view.playbackId}
                live={false}
                caption="The ceremony, start to finish"
              />
            )}
            {view.kind === "wrapping-up" && (
              <Notice>
                That’s a wrap. The recording will be right here in a few minutes.
              </Notice>
            )}
          </div>
          <LiveChat initial={initialChat} />
        </div>
      )}
      <YouTubeLink />
    </>
  );
}

function Player({
  playbackId,
  live,
  caption,
}: {
  playbackId: string;
  live: boolean;
  caption: string;
}) {
  return (
    <figure>
      <div className="overflow-hidden rounded-lg bg-black shadow-lg">
        <MuxPlayer
          playbackId={playbackId}
          streamType={live ? "live" : "on-demand"}
          accentColor={ACCENT}
          metadata={{ video_title: caption }}
          style={{ aspectRatio: "16 / 9", width: "100%" }}
        />
      </div>
      <figcaption className="mt-3 text-center font-garamond text-lg italic text-muted-foreground">
        {caption}
      </figcaption>
    </figure>
  );
}

function Soon() {
  const yourTime = useSyncExternalStore(noSubscription, startInYourTime, () => null);
  return (
    <Notice>
      <p>
        The ceremony streams right here on Tuesday, December 1, at{" "}
        {formatTime(CEREMONY_START)} Mountain time.
      </p>
      {yourTime && <p className="mt-2">That’s {yourTime} where you are.</p>}
      <p className="mt-4 font-raleway text-xs not-italic uppercase tracking-[0.15em] text-muted-foreground">
        Leave this page open and it starts on its own
      </p>
    </Notice>
  );
}

const noSubscription = () => () => {};

/**
 * The start in the viewer's own clock, or null when that's Mountain time
 * anyway. Remote guests are the whole audience for this page, and "4:15
 * Mountain" is arithmetic for most of them. Only the browser knows the
 * viewer's zone, so the server renders without it.
 */
function startInYourTime() {
  const options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  };
  const at = new Date(CEREMONY_STARTS_AT);
  const yours = new Intl.DateTimeFormat(undefined, options).format(at);
  const mountain = new Intl.DateTimeFormat(undefined, {
    ...options,
    timeZone: "America/Denver",
  }).format(at);
  return yours === mountain ? null : yours;
}

/** The site can't reach Mux, so YouTube is the way in, not a footnote. */
function Unreachable() {
  return (
    <Notice>
      <p>We can’t reach the stream from here right now.</p>
      {YOUTUBE_URL ? (
        <a
          href={YOUTUBE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 font-raleway text-sm not-italic uppercase tracking-[0.15em] text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Watch on YouTube
        </a>
      ) : (
        <p className="mt-2">This page keeps trying, so leave it open.</p>
      )}
    </Notice>
  );
}

/**
 * Always there and always quiet: anyone the player fails can let themselves
 * out, and nobody has to be sent a link mid-ceremony. Big enough to notice
 * would make it the main way in, and the player decoration.
 */
function YouTubeLink() {
  if (!YOUTUBE_URL) return null;
  return (
    <p className="mt-8 text-center font-raleway text-xs uppercase tracking-[0.15em] text-muted-foreground">
      Trouble watching?{" "}
      <a
        href={YOUTUBE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline decoration-primary/40 underline-offset-[0.25em] hover:decoration-primary"
      >
        Watch on YouTube →
      </a>
    </p>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl rounded-lg border border-border px-6 py-10 text-center font-garamond text-xl italic text-foreground/90">
      {children}
    </div>
  );
}
