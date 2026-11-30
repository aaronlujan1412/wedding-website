"use server";

import { hasHelperAccess } from "@/components/helpers/access";
import { BODY_MAX, NAME_MAX, tidy, type Chat } from "@/components/livestream/chat";
import { STREAM_OPENS } from "@/components/livestream/stream";
import { fingerprint } from "@/lib/rate-limit";
import { supabase } from "@/lib/supabase";

type Result<T> = { data: T | null; error: string | null };

/** Enough to scroll back through a ceremony; older ones stay in the table. */
const SHOWN = 100;

/** Per caller (an HMAC of their IP), per minute: a household chatting is fine, a script isn't. */
const PER_MINUTE = 8;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Who's in the chat, by the same rule as the stream. From December 1 it's
 * everyone, and only comments from that day count. Before it, it's a
 * rehearsal that only hosts and the helpers' code can see, so tonight's
 * "testing, testing" never reaches a guest.
 */
async function access() {
  const moderator = await hasHelperAccess();
  const open = Date.now() >= STREAM_OPENS;
  return { moderator, allowed: open || moderator, since: open ? STREAM_OPENS : 0 };
}

async function chatFor(moderator: boolean, since: number): Promise<Chat> {
  const { data, error } = await supabase
    .from("livestream_comments")
    .select("id, name, body")
    .is("hidden_at", null)
    .gte("created_at", new Date(since).toISOString())
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(SHOWN);
  if (error) throw new Error(error.message);
  // Newest SHOWN, drawn oldest first: a chat reads downwards.
  return { comments: data.reverse(), canHide: moderator };
}

/** The panel's first draw and its poll. Public, like the page. */
export async function readChat(): Promise<Result<Chat>> {
  const { moderator, allowed, since } = await access();
  if (!allowed) return { data: { comments: [], canHide: false }, error: null };
  try {
    return { data: await chatFor(moderator, since), error: null };
  } catch (error) {
    console.error("livestream chat: couldn't read comments", error);
    return { data: null, error: "Can’t load the comments right now." };
  }
}

/**
 * Anyone with the link can post, under whatever name they type. React
 * escapes what's drawn, so a comment is only ever text.
 */
export async function postComment(rawName: string, rawBody: string): Promise<Result<Chat>> {
  const { moderator, allowed, since } = await access();
  if (!allowed) return { data: null, error: "The comments open on December 1." };

  // Arguments to a server action are whatever the caller sent, not what
  // the form would have.
  const name = typeof rawName === "string" ? tidy(rawName) : "";
  const body = typeof rawBody === "string" ? tidy(rawBody) : "";
  if (!name) return { data: null, error: "Add your name first." };
  if (!body) return { data: null, error: "Write something first." };
  if (name.length > NAME_MAX || body.length > BODY_MAX) {
    return { data: null, error: "That’s a bit long. Trim it down?" };
  }

  const caller = await fingerprint();
  const { count } = await supabase
    .from("livestream_comments")
    .select("id", { count: "exact", head: true })
    .eq("fingerprint", caller)
    .gte("created_at", new Date(Date.now() - 60_000).toISOString());
  // A failed count lets the comment through: a throttle that breaks
  // shouldn't be what stops Grandma saying congratulations.
  if ((count ?? 0) >= PER_MINUTE) {
    return { data: null, error: "That’s a lot at once. Give it a minute." };
  }

  const { error } = await supabase
    .from("livestream_comments")
    .insert({ name, body, fingerprint: caller });
  if (error) {
    console.error("livestream chat: couldn't post", error);
    return { data: null, error: "That didn’t send. Try again?" };
  }

  // Sent either way; if the re-read fails, the next poll brings it.
  return { data: await chatFor(moderator, since).catch(() => null), error: null };
}

/** Hides a comment from everyone. Behind the code: the link is public. */
export async function hideComment(id: string): Promise<Result<Chat>> {
  if (!(await hasHelperAccess())) return { data: null, error: "That needs the helpers’ code." };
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

  const { since } = await access();
  return { data: await chatFor(true, since).catch(() => null), error: null };
}
