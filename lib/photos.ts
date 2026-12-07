import "server-only";

import { cookies } from "next/headers";
import { supabase } from "./supabase";
import { GUEST_COOKIE, readGuestToken } from "./guest-session";
import { PHOTO_BUCKET } from "./photo-config";
import { settlePendingVideos } from "./video-storage";
import { curatedPhotos } from "@/components/photos/curated";
import type { Gallery, GalleryItem } from "@/components/photos/types";
import type { ReviewItem } from "@/components/photos/ReviewGrid";

/**
 * Reads backing the /photos page.
 *
 * Deliberately NOT in a `"use server"` module, for the same reason as
 * `rsvp-queries.ts`: every export of one of those becomes a callable POST
 * endpoint. These are only ever called from the server component, so keeping
 * them out of the action manifest means there is no endpoint to reach.
 */

/** Hard ceiling so one very enthusiastic guest can't make the page enormous. */
const MAX_ITEMS = 300;

const photoUrl = (path: string) =>
  supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;

/** Newest first, across photos and videos. ISO timestamps sort as strings. */
const newestFirst = (a: { createdAt: string }, b: { createdAt: string }) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;

export async function getGallery(limit = MAX_ITEMS): Promise<Gallery> {
  // Anything Mux finished since the last render shows up in this one.
  await settlePendingVideos();

  const [photos, videos] = await Promise.all([
    supabase
      .from("guest_photos")
      .select(
        "group_id, storage_path, thumb_path, width, height, caption, created_at",
      )
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("guest_videos")
      .select("group_id, playback_id, aspect_ratio, duration_seconds, created_at")
      .eq("status", "ready")
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(limit),
  ]);

  const dated: { createdAt: string; item: GalleryItem }[] = [
    ...(photos.data ?? []).map((row) => ({
      createdAt: row.created_at,
      item: {
        kind: "photo" as const,
        src: photoUrl(row.storage_path),
        thumb: photoUrl(row.thumb_path ?? row.storage_path),
        width: row.width,
        height: row.height,
        alt:
          row.caption ??
          (row.group_id === null
            ? "A photo from Aaron and Savea"
            : "A photo shared by a wedding guest"),
      },
    })),
    ...(videos.data ?? []).flatMap((row) =>
      row.playback_id === null
        ? []
        : [
            {
              createdAt: row.created_at,
              item: {
                kind: "video" as const,
                playbackId: row.playback_id,
                aspectRatio: row.aspect_ratio ?? "16:9",
                duration: row.duration_seconds ?? 0,
                alt:
                  row.group_id === null
                    ? "A video from Aaron and Savea"
                    : "A video shared by a wedding guest",
              },
            },
          ],
    ),
  ];

  // Nothing posted yet was the normal state until the wedding, so it isn't an
  // error state: the page shows ours instead of an empty grid.
  if (dated.length === 0) return { source: "curated", items: curatedPhotos };

  return {
    source: "guests",
    items: dated
      .sort(newestFirst)
      .slice(0, limit)
      .map(({ item }) => item),
  };
}

/** The guest group this browser has verified as, or null. */
export async function getPhotoSession() {
  const store = await cookies();
  const groupId = await readGuestToken(store.get(GUEST_COOKIE)?.value);
  if (groupId === null) return null;

  const { data } = await supabase
    .from("guest_groups")
    .select("id, name")
    .eq("id", groupId)
    .single();

  return data;
}

/**
 * Every photo and video, hidden ones included, for the host review page.
 * Server-component only — see the note at the top of this file.
 *
 * Videos still with Mux are listed too, so a host's own upload is visible
 * straight away. Ones that never reached Mux aren't: there's nothing to show.
 */
export async function getPhotosForReview() {
  await settlePendingVideos();

  const [photos, videos] = await Promise.all([
    supabase
      .from("guest_photos")
      .select(
        "id, storage_path, thumb_path, width, height, hidden, created_at, guest_groups(name)",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("guest_videos")
      .select(
        "id, status, playback_id, duration_seconds, original_at_home, hidden, created_at, guest_groups(name)",
      )
      .in("status", ["processing", "ready"])
      .order("created_at", { ascending: false }),
  ]);

  const items: ReviewItem[] = [
    ...(photos.data ?? []).map((row) => ({
      kind: "photo" as const,
      id: row.id,
      thumb: photoUrl(row.thumb_path ?? row.storage_path),
      width: row.width,
      height: row.height,
      hidden: row.hidden,
      createdAt: row.created_at,
      groupName: row.guest_groups?.name ?? "Aaron & Savea",
    })),
    ...(videos.data ?? []).map((row) => ({
      kind: "video" as const,
      id: row.id,
      playbackId: row.status === "ready" ? row.playback_id : null,
      duration: row.duration_seconds ?? 0,
      originalAtHome: row.original_at_home,
      hidden: row.hidden,
      createdAt: row.created_at,
      groupName: row.guest_groups?.name ?? "Aaron & Savea",
    })),
  ];

  return {
    data: items.sort(newestFirst),
    error: photos.error ?? videos.error,
  };
}
