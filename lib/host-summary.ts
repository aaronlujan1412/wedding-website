import "server-only";

import { supabase } from "./supabase";

/**
 * At-a-glance counts for the host hub. Server-component only — see the note in
 * `rsvp-queries.ts` about keeping reads off the action surface.
 *
 * `head: true` means Postgres returns the count without any rows, so this
 * stays cheap even once the album fills up.
 */
export async function getHostSummary() {
  // Videos count once Mux has them, which is when they show on the review page.
  const videos = () =>
    supabase
      .from("guest_videos")
      .select("*", { count: "exact", head: true })
      .in("status", ["processing", "ready"]);

  const [photos, hidden, clips, hiddenClips, awaiting] = await Promise.all([
    supabase.from("guest_photos").select("*", { count: "exact", head: true }),
    supabase
      .from("guest_photos")
      .select("*", { count: "exact", head: true })
      .eq("hidden", true),
    videos(),
    videos().eq("hidden", true),
    supabase
      .from("guests")
      .select("*", { count: "exact", head: true })
      .is("attending", null),
  ]);

  return {
    photos: (photos.count ?? 0) + (clips.count ?? 0),
    hiddenPhotos: (hidden.count ?? 0) + (hiddenClips.count ?? 0),
    awaitingReply: awaiting.count ?? 0,
    honeymoon: await getHoneymoonCounts(),
  };
}

/**
 * The honeymoon board's line on the hub. `actionable` is the one that matters:
 * things whose booking window has already opened and that still aren't booked.
 * In Japan that gap is measured in minutes for the popular ones. `suggested` is
 * the next most useful: cards waiting in a draft lane for the other of you to
 * agree.
 */
async function getHoneymoonCounts() {
  const today = new Date().toISOString().slice(0, 10);

  const [decided, suggested, actionable, next] = await Promise.all([
    supabase
      .from("trip_items")
      .select("*", { count: "exact", head: true })
      .eq("lane", "decided")
      .not("on_date", "is", null),
    supabase
      .from("trip_items")
      .select("*", { count: "exact", head: true })
      .neq("lane", "decided"),
    supabase
      .from("trip_items")
      .select("*", { count: "exact", head: true })
      .eq("lane", "decided")
      .in("booking_status", ["idea", "to_book"])
      .not("booking_opens_on", "is", null)
      .lte("booking_opens_on", today),
    supabase
      .from("trip_flights")
      .select("from_airport, to_airport, departs_at")
      .gt("departs_at", new Date().toISOString())
      .order("departs_at")
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    decided: decided.count ?? 0,
    suggested: suggested.count ?? 0,
    actionable: actionable.count ?? 0,
    nextFlight: next.data ?? null,
  };
}
