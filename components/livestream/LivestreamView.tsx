"use client";

import MuxPlayer from "@mux/mux-player-react/lazy";
import {
  type ComponentRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { readLivestream } from "@/app/actions/livestream";
import { CEREMONY_START } from "@/components/schedule/ceremony";
import { formatTime } from "@/components/schedule/clock";
import { videoSeconds, type Chat, type ChatComment } from "./chat";
import { popupsShown } from "./device-setting";
import { LiveChat, type Timeline } from "./LiveChat";
import { CEREMONY_STARTS_AT, YOUTUBE_URL, type GuestView } from "./stream";
import { POPUP_MS, POPUPS_AT_ONCE, useLiveChat } from "./useLiveChat";

const POLL_MS = 15_000;

/** `--color-primary`. The player takes a colour, not a CSS variable. */
const ACCENT = "#00563f";

type PlayerElement = ComponentRef<typeof MuxPlayer>;

/**
 * The guest page under its heading. It asks every 15 seconds while it's on
 * screen, so it turns into the stream when the camera starts and into the
 * replay when it stops, and nobody has to know to refresh. `initial` is
 * null when the server couldn't reach Mux. The comments sit beside the
 * player from the moment there's something to watch, and float over it.
 */
export function LivestreamView({
  initial,
  initialChat,
}: {
  initial: GuestView | null;
  initialChat: Chat | null;
}) {
  const [view, setView] = useState(initial);
  const { chat, arrivals, post, hide, turnOff } = useLiveChat(initialChat);
  const popupsOn = useSyncExternalStore(popupsShown.subscribe, popupsShown.read, () => "on");

  const player = useRef<PlayerElement>(null);
  /** Where the replay is, to the half second: what's popping up depends on it. */
  const [playhead, setPlayhead] = useState(0);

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

  const timeline: Timeline | null =
    view.kind === "replay" ? { startedAt: view.startedAt, duration: view.duration } : null;

  // Live, a comment floats up as it arrives. On the replay it floats up
  // where it was sent from, so it lands on the moment it was about.
  const visible = new Set(chat?.comments.map((c) => c.id));
  const floating: ChatComment[] =
    !chat || chat.closed || popupsOn !== "on"
      ? []
      : timeline
        ? replayPopups(chat.comments, timeline, playhead)
        : arrivals.filter((c) => visible.has(c.id));

  /** The clock time of the frame on screen, for a comment's place in the replay. */
  const watching = () => {
    const at = player.current?.currentPdt?.getTime();
    return at !== undefined && Number.isFinite(at) ? at : null;
  };

  const seek = (seconds: number) => {
    const el = player.current;
    if (!el) return;
    el.currentTime = seconds;
    el.play().catch(() => {});
    // On a phone the comments are under the player, off the top of the screen.
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const trackPlayhead = () =>
    setPlayhead(Math.floor((player.current?.currentTime ?? 0) * 2) / 2);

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
              <Player
                playerRef={player}
                playbackId={view.playbackId}
                live
                caption="The ceremony, live"
                popups={floating}
              />
            )}
            {view.kind === "replay" && (
              <Player
                playerRef={player}
                playbackId={view.playbackId}
                live={false}
                caption="The ceremony, start to finish"
                popups={floating}
                onTimeUpdate={trackPlayhead}
              />
            )}
            {view.kind === "wrapping-up" && (
              <Notice>
                That’s a wrap. The recording will be right here in a few minutes.
              </Notice>
            )}
          </div>
          <LiveChat
            chat={chat}
            post={(name, body) => post(name, body, watching())}
            hide={hide}
            turnOff={turnOff}
            timeline={timeline}
            seek={seek}
            onVideo={view.kind !== "wrapping-up"}
          />
        </div>
      )}
      <YouTubeLink />
    </>
  );
}

/**
 * The comments whose place in the replay falls in the POPUP_MS before the
 * playhead, in the order they come up in the video. A comment's place is
 * what its sender was watching, which isn't always the order they were sent.
 */
function replayPopups(
  comments: ChatComment[],
  { startedAt, duration }: Timeline,
  playhead: number,
) {
  return comments
    .flatMap((comment) => {
      const at = videoSeconds(comment, startedAt, duration);
      return at !== null && at <= playhead && at > playhead - POPUP_MS / 1000
        ? [{ comment, at }]
        : [];
    })
    .sort((a, b) => a.at - b.at)
    .map(({ comment }) => comment);
}

function Player({
  playerRef,
  playbackId,
  live,
  caption,
  popups,
  onTimeUpdate,
}: {
  playerRef: RefObject<PlayerElement | null>;
  playbackId: string;
  live: boolean;
  caption: string;
  popups: ChatComment[];
  onTimeUpdate?: () => void;
}) {
  return (
    <figure>
      <div className="relative overflow-hidden rounded-lg bg-black shadow-lg">
        <MuxPlayer
          ref={playerRef}
          playbackId={playbackId}
          streamType={live ? "live" : "on-demand"}
          accentColor={ACCENT}
          metadata={{ video_title: caption }}
          onTimeUpdate={onTimeUpdate}
          style={{ aspectRatio: "16 / 9", width: "100%" }}
        />
        <Popups comments={popups.slice(-POPUPS_AT_ONCE)} />
      </div>
      <figcaption className="mt-3 text-center font-garamond text-lg italic text-muted-foreground">
        {caption}
      </figcaption>
    </figure>
  );
}

/**
 * Comments floating up the video like a video call's reactions: each takes
 * off from its own spot along the bottom, just above the player's controls,
 * and rises to the top in a gentle S, fading as it goes (`animate-popup-rise`
 * on a box as tall as the video, `animate-popup-sway` on the bubble). Hidden
 * from screen readers: the panel already reads them out. Not in fullscreen,
 * which takes the player out of the page.
 */
function Popups({ comments }: { comments: ChatComment[] }) {
  if (comments.length === 0) return null;
  return (
    <ol
      aria-hidden="true"
      style={{ "--popup-ms": `${POPUP_MS}ms` } as CSSProperties}
      className="pointer-events-none absolute inset-x-0 top-0 bottom-12 sm:bottom-14"
    >
      {comments.map((comment) => {
        const x = startX(comment.id);
        return (
          <li
            key={comment.id}
            // `translate` pulls a bubble back by the same share of its own
            // width, so one starting at the right edge stays on the video.
            style={{ left: `${x}%`, translate: `-${x}% 0` }}
            className="absolute inset-y-0 flex w-max items-end animate-popup-rise"
          >
            <p className="line-clamp-2 max-w-[min(18rem,60vw)] rounded-2xl bg-black/65 px-3 py-1 font-raleway text-xs text-white animate-popup-sway sm:text-sm">
              <span className="font-semibold">{comment.name}</span> {comment.body}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Where along the bottom a comment takes off, as a percentage: scattered,
 * but read off its id, so it's the same on every render rather than jumping
 * sideways each time the page polls. Kept off the very edges, where the
 * sway would push it out of the frame.
 */
function startX(id: string) {
  return 6 + (parseInt(id.slice(0, 6), 16) / 0xffffff) * 88;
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
