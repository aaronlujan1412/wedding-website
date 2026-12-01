"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  hideComment,
  postComment,
  readChat,
  setCommentsOff,
} from "@/app/actions/livestream-chat";
import type { Chat, ChatComment } from "./chat";

const POLL_MS = 4_000;

/** How long a comment takes to float up the video. */
export const POPUP_MS = 7_000;

/** More than this in the air at once and the vows are behind a wall of text. */
export const POPUPS_AT_ONCE = 3;

/**
 * Comments that arrive together take off this far apart, so a burst ("THE
 * KISS!!") rises one after another instead of piling up on the bottom edge,
 * and the next leaves just as the oldest fades out the top.
 */
const LAUNCH_GAP_MS = POPUP_MS / POPUPS_AT_ONCE;

/** A comment that would wait longer than this to take off doesn't float: a flood of them is still in the panel. */
const QUEUE_MS = POPUP_MS * 2;

/**
 * The comments, for the panel, the pop-ups over the video and the
 * coordinator's desk. Asks every few seconds while the tab is on screen:
 * the site has no Realtime, for the same reason the honeymoon board
 * doesn't. Each action returns an error to show, or null.
 */
export function useLiveChat(initial: Chat | null) {
  const [chat, setChat] = useState(initial);
  /** Comments that arrived while this page was open: the live pop-ups. */
  const [arrivals, setArrivals] = useState<ChatComment[]>([]);

  /** Every comment this page has seen, so only new ones pop up. */
  const known = useRef(new Set(initial?.comments.map((c) => c.id)));
  /** False until the first answer, which is the backlog, not news. */
  const primed = useRef(initial !== null);
  /** Bumped by every write, so a poll that left before one is dropped. */
  const writes = useRef(0);
  /** The earliest the next comment may take off. */
  const nextLaunch = useRef(0);

  const receive = useCallback((next: Chat) => {
    const fresh = next.comments.filter((c) => !known.current.has(c.id));
    fresh.forEach((c) => known.current.add(c.id));
    setChat(next);

    const news = primed.current ? fresh : [];
    primed.current = true;
    for (const comment of news) {
      const now = Date.now();
      const launch = Math.max(now, nextLaunch.current);
      if (launch - now > QUEUE_MS) break;
      nextLaunch.current = launch + LAUNCH_GAP_MS;
      setTimeout(() => {
        setArrivals((current) => [...current, comment]);
        setTimeout(
          () => setArrivals((current) => current.filter((c) => c.id !== comment.id)),
          POPUP_MS,
        );
      }, launch - now);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      const before = writes.current;
      try {
        const { data } = await readChat();
        if (mounted && data && writes.current === before) receive(data);
      } catch {
        // A dropped connection throws. The next tick tries again.
      }
    };
    // Nothing from the server (the desk, or a failed first read): ask now
    // rather than showing an empty panel for a whole tick.
    if (!primed.current) void poll();
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      mounted = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [receive]);

  async function write(action: () => Promise<{ data: Chat | null; error: string | null }>) {
    writes.current += 1;
    try {
      const { data, error } = await action();
      if (data) receive(data);
      return error;
    } catch {
      return "That didn’t go through. Check your connection and try again.";
    }
  }

  return {
    chat,
    arrivals,
    post: (name: string, body: string, seen: number | null) =>
      write(() => postComment(name, body, seen)),
    hide: (id: string) => {
      setChat((current) =>
        current && { ...current, comments: current.comments.filter((c) => c.id !== id) },
      );
      return write(() => hideComment(id));
    },
    turnOff: (off: boolean) => write(() => setCommentsOff(off)),
  };
}
