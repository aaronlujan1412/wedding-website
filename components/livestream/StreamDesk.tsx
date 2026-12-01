"use client";

import MuxPlayer from "@mux/mux-player-react/lazy";
import { useEffect, useState, useTransition } from "react";
import { endBroadcast, readStreamDesk } from "@/app/actions/livestream";
import { readChat, setCommentsOff } from "@/app/actions/livestream-chat";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CopyStatus, StreamSnapshot } from "./stream";

const POLL_MS = 5_000;

type Tone = "ready" | "pending" | "warn" | "quiet";

const TONE_INK: Record<Tone, string> = {
  ready: "text-ready",
  pending: "text-pending",
  warn: "text-warn",
  quiet: "text-muted-foreground",
};

const TONE_DOT: Record<Tone, string> = {
  ready: "bg-ready",
  pending: "bg-caution",
  warn: "bg-warn",
  quiet: "bg-muted-foreground/40",
};

/**
 * The coordinator's view of the stream: is it live, is YouTube getting its
 * copy, what are guests seeing, and the button that ends it. The camera
 * itself starts and stops in OBS on the laptop; Mux only takes video from
 * an app like that, never from a web page.
 */
export function StreamDesk() {
  const [stream, setStream] = useState<StreamSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [ended, setEnded] = useState(false);
  const [ending, startEnding] = useTransition();

  useEffect(() => {
    let mounted = true;
    const poll = async () => {
      try {
        const result = await readStreamDesk();
        if (!mounted) return;
        setError(result.error);
        if (result.data) {
          setStream(result.data);
          // Mux has let go of the camera, so the next broadcast is a new one.
          if (!result.data.live) setEnded(false);
        }
      } catch {
        if (mounted) setError("No connection. Checking again in a few seconds.");
      }
    };
    void poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  function end() {
    startEnding(async () => {
      try {
        const result = await endBroadcast();
        setError(result.error);
        if (result.error) return;
        setEnded(true);
        setConfirming(false);
        if (result.data) setStream(result.data);
      } catch {
        setError("No connection. Try again in a moment.");
      }
    });
  }

  const live = Boolean(stream?.live) && !ended;

  return (
    <div className="mt-6 space-y-6">
      {stream ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          <Status label="On the website" {...siteStatus(stream, ended)} />
          {stream.copies.map((copy) => (
            <Status
              key={copy.name}
              label={`The ${copy.name} copy`}
              {...copyStatus(copy.status, live)}
            />
          ))}
        </dl>
      ) : (
        !error && (
          <p className="font-garamond text-lg italic text-muted-foreground">
            Checking the stream…
          </p>
        )
      )}

      {error && <p className="font-raleway text-sm text-warn">{error}</p>}

      <CommentsSwitch />

      {ended && (
        <p className="rounded-md border border-pending px-4 py-3 font-garamond text-lg text-pending">
          Ended, and the replay is on its way. If OBS is still streaming, click
          Stop Streaming now, or it starts a new broadcast in a minute.
        </p>
      )}

      {live && stream?.livePlaybackId && (
        <figure>
          <div className="overflow-hidden rounded-lg bg-black">
            <MuxPlayer
              playbackId={stream.livePlaybackId}
              streamType="live"
              autoPlay="muted"
              muted
              style={{ aspectRatio: "16 / 9", width: "100%" }}
            />
          </div>
          <figcaption className="mt-2 font-garamond text-base italic text-muted-foreground">
            What guests see. It runs about half a minute behind the camera.
          </figcaption>
        </figure>
      )}

      {live &&
        (confirming ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="destructive" size="lg" onClick={end} disabled={ending}>
              {ending ? "Ending…" : "Yes, end it for everyone"}
            </Button>
            <Button variant="outline" size="lg" onClick={() => setConfirming(false)}>
              Keep streaming
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="lg" onClick={() => setConfirming(true)}>
            End broadcast
          </Button>
        ))}
    </div>
  );
}

/**
 * The guest comments' off switch, for spam: the link is public. Off takes
 * every comment off guests' screens and stops new ones; nothing is deleted,
 * and on brings them all back. No confirm step: in an emergency it should
 * be one tap, and it's one tap to undo.
 */
function CommentsSwitch() {
  const [off, setOff] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flipping, startFlipping] = useTransition();

  useEffect(() => {
    let mounted = true;
    const poll = async () => {
      try {
        const { data } = await readChat();
        if (mounted && data) setOff(data.closed);
      } catch {
        // The stream's own poll above says when the connection's gone.
      }
    };
    void poll();
    const timer = setInterval(poll, POLL_MS * 2);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  function flip() {
    startFlipping(async () => {
      try {
        const result = await setCommentsOff(!off);
        setError(result.error);
        if (result.data) setOff(result.data.closed);
      } catch {
        setError("No connection. Try again in a moment.");
      }
    });
  }

  if (off === null) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
      <div>
        <p className="font-raleway text-xs uppercase tracking-[0.15em] text-muted-foreground">
          Guest comments
        </p>
        <p
          className={cn(
            "mt-1 flex items-center gap-2 font-garamond text-xl",
            TONE_INK[off ? "warn" : "ready"],
          )}
        >
          <span
            aria-hidden="true"
            className={cn("size-2.5 shrink-0 rounded-full", TONE_DOT[off ? "warn" : "ready"])}
          />
          {off ? "Off. Guests see none" : "On"}
        </p>
        {error && <p className="mt-1 font-raleway text-sm text-warn">{error}</p>}
      </div>
      <Button variant={off ? "default" : "outline"} onClick={flip} disabled={flipping}>
        {off ? "Turn back on" : "Turn off"}
      </Button>
    </div>
  );
}

function siteStatus(stream: StreamSnapshot, ended: boolean) {
  if (ended) return { tone: "quiet" as const, text: "Ended" };
  if (stream.live) return { tone: "ready" as const, text: "Live" };
  return { tone: "quiet" as const, text: "Off. Click Start Streaming in OBS" };
}

function copyStatus(status: CopyStatus, live: boolean) {
  switch (status) {
    case "broadcasting":
      return { tone: "ready" as const, text: "Sending" };
    case "starting":
      return { tone: "pending" as const, text: "Starting…" };
    case "errored":
      // The site's own stream doesn't depend on it, so this is a shrug on
      // the day, not an emergency: guests on the site still see everything.
      return { tone: "warn" as const, text: "Not sending. The site still is" };
    case "idle":
      return live
        ? { tone: "pending" as const, text: "Waiting for the camera" }
        : { tone: "quiet" as const, text: "Off" };
  }
}

function Status({ label, tone, text }: { label: string; tone: Tone; text: string }) {
  return (
    <div className="rounded-lg border border-border px-4 py-3">
      <dt className="font-raleway text-xs uppercase tracking-[0.15em] text-muted-foreground">
        {label}
      </dt>
      <dd className={cn("mt-1 flex items-center gap-2 font-garamond text-xl", TONE_INK[tone])}>
        <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", TONE_DOT[tone])} />
        {text}
      </dd>
    </div>
  );
}
