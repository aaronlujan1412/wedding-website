"use client";

import {
  type FormEvent,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { hideComment, postComment, readChat } from "@/app/actions/livestream-chat";
import { BODY_MAX, NAME_MAX, tidy, type Chat } from "./chat";

const POLL_MS = 4_000;

/** How close to the bottom still counts as "following along". */
const FOLLOW_PX = 48;

/**
 * Comments beside the stream. A name once per device, then just type. It
 * asks for new comments every few seconds while the tab is on screen: the
 * site has no Realtime, for the same reason the honeymoon board doesn't.
 */
export function LiveChat({ initial }: { initial: Chat | null }) {
  const [chat, setChat] = useState(initial);
  const savedName = useSyncExternalStore(subscribeName, readName, () => "");
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  const log = useRef<HTMLDivElement>(null);
  /** Whether the reader is at the bottom, so new comments may scroll them. */
  const following = useRef(true);
  /** Bumped by every post and hide, so a poll that left before one is dropped. */
  const writes = useRef(0);

  useEffect(() => {
    let mounted = true;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      const before = writes.current;
      try {
        const { data } = await readChat();
        if (mounted && data && writes.current === before) setChat(data);
      } catch {
        // A dropped connection throws. The next tick tries again.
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

  const send = (event: FormEvent) => {
    event.preventDefault();
    const who = askName ? name : savedName;
    startSending(async () => {
      writes.current += 1;
      try {
        const { data, error } = await postComment(who, body);
        if (error) {
          setError(error);
          return;
        }
        setError(null);
        saveName(tidy(who));
        setRenaming(false);
        setBody("");
        following.current = true;
        if (data) setChat(data);
      } catch {
        setError("That didn’t send. Check your connection and try again.");
      }
    });
  };

  const hide = async (id: string) => {
    writes.current += 1;
    setChat((current) =>
      current && { ...current, comments: current.comments.filter((c) => c.id !== id) },
    );
    try {
      const { data, error } = await hideComment(id);
      if (error) setError(error);
      if (data) setChat(data);
    } catch {
      setError("That didn’t go through. Try again?");
    }
  };

  const comments = chat?.comments ?? [];

  return (
    <section
      aria-labelledby="comments-heading"
      className="flex flex-col rounded-lg border border-border lg:h-[29rem]"
    >
      <h2
        id="comments-heading"
        className="border-b border-border px-4 py-3 font-raleway text-xs uppercase tracking-[0.2em] text-primary"
      >
        Comments
      </h2>

      <div
        ref={log}
        onScroll={onScroll}
        role="log"
        aria-labelledby="comments-heading"
        className="max-h-80 min-h-32 flex-1 overflow-y-auto px-4 py-3 lg:max-h-none"
      >
        {comments.length === 0 ? (
          <p className="font-garamond text-lg italic text-muted-foreground">
            Nothing yet. Say hello to Savea and Aaron.
          </p>
        ) : (
          <ol className="space-y-2">
            {comments.map((comment) => (
              <li key={comment.id} className="font-garamond text-lg leading-snug">
                <span className="font-semibold text-primary">{comment.name}</span>{" "}
                <span className="break-words text-foreground/90">{comment.body}</span>
                {chat?.canHide && (
                  <button
                    type="button"
                    onClick={() => hide(comment.id)}
                    className="ml-2 font-raleway text-[0.65rem] uppercase tracking-[0.15em] text-muted-foreground hover:text-warn"
                  >
                    Hide
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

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
        {error && (
          <p role="alert" className="font-raleway text-xs text-warn">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}

/** 16px on phones: anything smaller and iOS Safari zooms in on focus. */
const FIELD =
  "w-full rounded-md border border-input bg-background px-3 py-2 font-raleway text-base md:text-sm";

/*
 * The name, kept on this device. A store rather than state so it can be
 * read without a hydration mismatch, and so a second tab picks it up. A
 * private window that refuses storage still keeps it for this visit.
 */
const NAME_KEY = "livestream-chat-name";
const nameListeners = new Set<() => void>();
let nameThisVisit = "";

function subscribeName(listener: () => void) {
  nameListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    nameListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? nameThisVisit;
  } catch {
    return nameThisVisit;
  }
}

function saveName(name: string) {
  nameThisVisit = name;
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Kept for this visit only.
  }
  nameListeners.forEach((listener) => listener());
}
