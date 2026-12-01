"use client";

import { type FormEvent, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import {
  BODY_MAX,
  NAME_MAX,
  mountainTime,
  tidy,
  videoSeconds,
  videoTime,
  type Chat,
} from "./chat";
import { chatName, popupsShown } from "./device-setting";

/** How close to the bottom still counts as "following along". */
const FOLLOW_PX = 48;

/** The replay's clock, so each comment can say where it is in the video. */
export type Timeline = { startedAt: number; duration: number | null };

type Props = {
  chat: Chat | null;
  /** Each returns an error to show, or null. */
  post: (name: string, body: string) => Promise<string | null>;
  hide: (id: string) => Promise<string | null>;
  turnOff: (off: boolean) => Promise<string | null>;
  /** Null unless there's a replay to jump around in. */
  timeline: Timeline | null;
  seek: (seconds: number) => void;
  /** There's a video for comments to pop up over. */
  onVideo: boolean;
  /** False where the page has its own off switch (the coordinator's desk). */
  showSwitch?: boolean;
};

/**
 * Comments beside the stream. A name once per device, then just type.
 * Each says when it was sent, in the lodge's time, and on the replay where
 * it falls in the video, as a button that jumps there.
 */
export function LiveChat({
  chat,
  post,
  hide,
  turnOff,
  timeline,
  seek,
  onVideo,
  showSwitch = true,
}: Props) {
  const savedName = useSyncExternalStore(chatName.subscribe, chatName.read, () => "");
  const popups = useSyncExternalStore(popupsShown.subscribe, popupsShown.read, () => "on");
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  const log = useRef<HTMLDivElement>(null);
  /** Whether the reader is at the bottom, so new comments may scroll them. */
  const following = useRef(true);

  // Someone scrolled up to read is left where they are.
  useEffect(() => {
    const el = log.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [chat]);

  const onScroll = () => {
    const el = log.current;
    if (el) following.current = el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_PX;
  };

  const askName = !savedName || renaming;
  const closed = Boolean(chat?.closed);
  const moderator = Boolean(chat?.canHide);
  const comments = chat?.comments ?? [];

  const send = (event: FormEvent) => {
    event.preventDefault();
    const who = askName ? name : savedName;
    startSending(async () => {
      const problem = await post(who, body);
      setError(problem);
      if (problem) return;
      chatName.write(tidy(who));
      setRenaming(false);
      setBody("");
      following.current = true;
    });
  };

  const act = async (action: Promise<string | null>) => setError(await action);

  return (
    <section
      aria-labelledby="comments-heading"
      className="flex flex-col rounded-lg border border-border lg:h-[29rem]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2
          id="comments-heading"
          className="font-raleway text-xs uppercase tracking-[0.2em] text-primary"
        >
          Comments
        </h2>
        {onVideo && !closed && (
          <button
            type="button"
            aria-pressed={popups === "on"}
            onClick={() => popupsShown.write(popups === "on" ? "off" : "on")}
            className="font-raleway text-[0.7rem] uppercase tracking-[0.15em] text-muted-foreground hover:text-primary"
          >
            On the video: {popups === "on" ? "shown" : "hidden"}
          </button>
        )}
      </div>

      {moderator && showSwitch && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border bg-muted/40 px-4 py-2 font-raleway text-xs">
          <span className={closed ? "text-warn" : "text-muted-foreground"}>
            {closed ? "Turned off. Guests see none of these" : "You can hide comments"}
          </span>
          <button
            type="button"
            onClick={() => act(turnOff(!closed))}
            className="text-primary underline underline-offset-2 hover:decoration-2"
          >
            {closed ? "Turn back on" : "Turn off for everyone"}
          </button>
        </div>
      )}

      <div
        ref={log}
        onScroll={onScroll}
        role="log"
        aria-labelledby="comments-heading"
        className="max-h-80 min-h-32 flex-1 overflow-y-auto px-4 py-3 lg:max-h-none"
      >
        {closed && !moderator ? (
          <p className="font-garamond text-lg italic text-muted-foreground">
            Comments are turned off.
          </p>
        ) : comments.length === 0 ? (
          <p className="font-garamond text-lg italic text-muted-foreground">
            Nothing yet. Say hello to Savea and Aaron.
          </p>
        ) : (
          <ol className="space-y-3">
            {comments.map((comment) => {
              const seconds = timeline
                ? videoSeconds(comment, timeline.startedAt, timeline.duration)
                : null;
              return (
                <li key={comment.id}>
                  <p className="font-garamond text-lg leading-snug">
                    <span className="font-semibold text-primary">{comment.name}</span>{" "}
                    <span className="break-words text-foreground/90">{comment.body}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 font-raleway text-[0.7rem] text-muted-foreground">
                    <time dateTime={new Date(comment.at).toISOString()}>
                      {mountainTime(comment.at)} MT
                    </time>
                    {seconds !== null && (
                      <button
                        type="button"
                        onClick={() => seek(seconds)}
                        aria-label={`Play the video from ${videoTime(seconds)}`}
                        className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
                      >
                        ▶ {videoTime(seconds)}
                      </button>
                    )}
                    {moderator && (
                      <button
                        type="button"
                        onClick={() => act(hide(comment.id))}
                        className="uppercase tracking-[0.15em] hover:text-warn"
                      >
                        Hide
                      </button>
                    )}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {!closed && (
        <form onSubmit={send} className="space-y-2 border-t border-border p-3">
          {askName ? (
            <input
              aria-label="Your name"
              placeholder="Your name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={NAME_MAX}
              autoComplete="name"
              required
              className={FIELD}
            />
          ) : (
            <p className="font-raleway text-xs text-muted-foreground">
              As {savedName} ·{" "}
              <button
                type="button"
                onClick={() => {
                  setName(savedName);
                  setRenaming(true);
                }}
                className="underline underline-offset-2 hover:text-primary"
              >
                change
              </button>
            </p>
          )}
          <div className="flex gap-2">
            <input
              aria-label="Your comment"
              placeholder="Say something"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={BODY_MAX}
              enterKeyHint="send"
              required
              className={`${FIELD} min-w-0 flex-1`}
            />
            <button
              type="submit"
              disabled={sending}
              className="rounded-md bg-primary px-4 font-raleway text-xs uppercase tracking-[0.15em] text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              Send
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="border-t border-border px-4 py-2 font-raleway text-xs text-warn">
          {error}
        </p>
      )}
    </section>
  );
}

/** 16px on phones: anything smaller and iOS Safari zooms in on focus. */
const FIELD =
  "w-full rounded-md border border-input bg-background px-3 py-2 font-raleway text-base md:text-sm";
