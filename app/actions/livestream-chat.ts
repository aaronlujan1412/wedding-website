"use server";

import { hasHelperAccess } from "@/components/helpers/access";
import {
  BODY_MAX,
  NAME_MAX,
  TYPICAL_DELAY_MS,
  tidy,
  type Chat,
  type ChatComment,
} from "@/components/livestream/chat";
import { STREAM_OPENS } from "@/components/livestream/stream";
import { fingerprint } from "@/lib/rate-limit";
import { supabase } from "@/lib/supabase";

type Result<T> = { data: T | null; error: string | null };

/** Enough to scroll back through a ceremony; older ones stay in the table. */
const SHOWN = 100;

/** Per caller (an HMAC of their IP), per minute: a household chatting is fine, a script isn't. */
const PER_MINUTE = 8;

/**
 * How far back a "this is what I was watching" time may be: the stream's
 * delay plus a slow typist. Anything else is a broken player or a made-up
 * number, and the comment falls back to the typical delay.
 */
const SEEN_WINDOW_MS = 2 * 60_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LOCKED = "That needs the helpers’ code.";

type Access = { moderator: boolean; closed: boolean; allowed: boolean; since: number };

/**
 * Who's in the chat, by the same rule as the stream. From December 1 it's
 * everyone, and only comments from that day count. Before it, it's a
 * rehearsal that only hosts and the helpers' code can see, so tonight's
 * "testing, testing" never reaches a guest.
 */
async function access(): Promise<Access> {
  const [moderator, closed] = await Promise.all([hasHelperAccess(), isClosed()]);
  const open = Date.now() >= STREAM_OPENS;
  return { moderator, closed, allowed: open || moderator, since: open ? STREAM_OPENS : 0 };
}

/**
 * The off switch. A failed read counts as on: if the database is down,
 * the comments are failing anyway, and a broken switch shouldn't be what
 * silences everyone.
 */
async function isClosed() {
  const { data } = await supabase.from("livestream_chat").select("closed_at").maybeSingle();
  return Boolean(data?.closed_at);
}

async function chatFor({ moderator, closed, since }: Access): Promise<Chat> {
  // Turned off, guests get nothing at all: the point is to take spam off
  // their screens. Hosts and the code still see everything.
  if (closed && !moderator) return { comments: [], canHide: false, closed };

  const { data, error } = await supabase
    .from("livestream_comments")
    .select("id, name, body, created_at, seen_at")
    .is("hidden_at", null)
    .gte("created_at", new Date(since).toISOString())
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(SHOWN);
  if (error) throw new Error(error.message);

  // Newest SHOWN, drawn oldest first: a chat reads downwards.
  const comments = data.reverse().map((row): ChatComment => {
    const at = Date.parse(row.created_at);
    return {
      id: row.id,
      name: row.name,
      body: row.body,
      at,
      seen: row.seen_at ? Date.parse(row.seen_at) : at - TYPICAL_DELAY_MS,
    };
  });
  return { comments, canHide: moderator, closed };
}

/** The panel's first draw and its poll. Public, like the page. */
export async function readChat(): Promise<Result<Chat>> {
  const who = await access();
  if (!who.allowed) return { data: { comments: [], canHide: false, closed: false }, error: null };
  try {
    return { data: await chatFor(who), error: null };
  } catch (error) {
    console.error("livestream chat: couldn't read comments", error);
    return { data: null, error: "Can’t load the comments right now." };
  }
}

/**
 * Anyone with the link can post, under whatever name they type. React
 * escapes what's drawn, so a comment is only ever text. `rawSeen` is the
 * clock time of the frame they were watching, from their player.
 */
export async function postComment(
  rawName: string,
  rawBody: string,
  rawSeen?: number | null,
): Promise<Result<Chat>> {
  const who = await access();
  if (!who.allowed) return { data: null, error: "The comments open on December 1." };
  if (who.closed) return { data: null, error: "Comments are turned off right now." };

  // Arguments to a server action are whatever the caller sent, not what
  // the form would have.
  const name = typeof rawName === "string" ? tidy(rawName) : "";
  const body = typeof rawBody === "string" ? tidy(rawBody) : "";
  if (!name) return { data: null, error: "Add your name first." };
  if (!body) return { data: null, error: "Write something first." };
  if (name.length > NAME_MAX || body.length > BODY_MAX) {
    return { data: null, error: "That’s a bit long. Trim it down?" };
  }

  const now = Date.now();
  const seen =
    typeof rawSeen === "number" &&
    Number.isFinite(rawSeen) &&
    rawSeen >= now - SEEN_WINDOW_MS &&
    rawSeen <= now + 5_000
      ? new Date(Math.min(rawSeen, now)).toISOString()
      : null;

  const caller = await fingerprint();
  const { count } = await supabase
    .from("livestream_comments")
    .select("id", { count: "exact", head: true })
    .eq("fingerprint", caller)
    .gte("created_at", new Date(now - 60_000).toISOString());
  // A failed count lets the comment through: a throttle that breaks
  // shouldn't be what stops Grandma saying congratulations.
  if ((count ?? 0) >= PER_MINUTE) {
    return { data: null, error: "That’s a lot at once. Give it a minute." };
  }

  const { error } = await supabase
    .from("livestream_comments")
    .insert({ name, body, fingerprint: caller, seen_at: seen });
  if (error) {
    console.error("livestream chat: couldn't post", error);
    return { data: null, error: "That didn’t send. Try again?" };
  }

  // Sent either way; if the re-read fails, the next poll brings it.
  return { data: await chatFor(who).catch(() => null), error: null };
}

/** Hides a comment from everyone. Behind the code: the link is public. */
export async function hideComment(id: string): Promise<Result<Chat>> {
  if (!(await hasHelperAccess())) return { data: null, error: LOCKED };
  if (typeof id !== "string" || !UUID.test(id)) {
    return { data: null, error: "That comment isn’t there." };
  }

  const { error } = await supabase
    .from("livestream_comments")
    .update({ hidden_at: new Date().toISOString() })
    .eq("id", id);
  if (error) {
    console.error("livestream chat: couldn't hide", error);
    return { data: null, error: "That didn’t go through. Try again?" };
  }

  return { data: await chatFor(await access()).catch(() => null), error: null };
}

/**
 * The off switch, for spam: off takes every comment off guests' screens
 * and stops new ones, and on brings them all back. Nothing is deleted.
 */
export async function setCommentsOff(off: boolean): Promise<Result<Chat>> {
  if (!(await hasHelperAccess())) return { data: null, error: LOCKED };
  if (typeof off !== "boolean") return { data: null, error: "That didn’t go through." };

  const { error } = await supabase
    .from("livestream_chat")
    .update({ closed_at: off ? new Date().toISOString() : null })
    .eq("id", true);
  if (error) {
    console.error("livestream chat: couldn't flip the switch", error);
    return { data: null, error: "That didn’t go through. Try again?" };
  }

  return { data: await chatFor(await access()).catch(() => null), error: null };
}
