import "server-only";

import { supabase } from "./supabase";
import { createUploadTicket } from "./upload-ticket";
import {
  cancelVideoUpload,
  createVideoUpload,
  deleteVideoAsset,
  readVideoAsset,
  readVideoUpload,
} from "./mux-videos";
import type { Database } from "./database.types";
import type { VideoStatus } from "@/components/photos/types";

/**
 * The writes behind every video upload, and the reads that move a video along.
 *
 * Same contract as `photo-storage.ts`: not a `"use server"` module, and no auth
 * of its own. Each caller checks who's asking first (a guest session for guest
 * uploads, the host cookie for host ones) and passes the owner in: a guest
 * group's id, or null for the hosts.
 *
 * A video goes up in two passes, both straight from the browser: the
 * untouched file to the home server, then the same file to Mux, which makes
 * the copy the site plays. Home goes first because it's the copy nothing can
 * replace. If the guest closes the page halfway, what landed is the original.
 */

type Owner = number | null;
type Result<T> = { data: T; error: null } | { data: null; error: string };

const DIDNT_GO = "That video didn't go through. Try again?";

/** A guest can't ask about more than this many videos in one go. */
const MAX_CHECK = 50;

async function ownedVideo(owner: Owner, id: string) {
  const { data } = await supabase
    .from("guest_videos")
    .select("id, group_id, mux_upload_id")
    .eq("id", id)
    .maybeSingle();
  return data && data.group_id === owner ? data : null;
}

/**
 * Opens a row for one video, and a ticket to send its original home.
 *
 * The ticket is the photo originals' own: it lets the receiver store one file
 * under this id, and the receiver doesn't care whether that id is a photo's or
 * a video's. Null when the ticket secret isn't set (local dev), which the
 * browser treats exactly like a home server that didn't answer.
 */
export async function startVideo(
  owner: Owner,
): Promise<Result<{ id: string; ticket: string | null }>> {
  const { data, error } = await supabase
    .from("guest_videos")
    .insert({ group_id: owner })
    .select("id")
    .single();

  if (error || !data) return { data: null, error: DIDNT_GO };

  const ticket = await createUploadTicket(data.id).catch(() => null);
  return { data: { id: data.id, ticket }, error: null };
}

/**
 * A one-time upload URL on Mux for this video, after the home pass.
 *
 * `originalAtHome` is the browser's word, like `confirmOriginalAtHome` for
 * photos: the receiver can't reach Supabase to say so itself. It decides how
 * much Mux keeps (see `StreamTier`), so a false "yes" only costs this video its
 * 4K backup.
 */
export async function openVideoStream(
  owner: Owner,
  id: string,
  originalAtHome: boolean,
  origin: string,
): Promise<Result<{ url: string }>> {
  const video = await ownedVideo(owner, id);
  // One Mux upload per row. A second ask is a retry the browser shouldn't make.
  if (!video || video.mux_upload_id) return { data: null, error: DIDNT_GO };

  let upload: { id: string; url: string };
  try {
    upload = await createVideoUpload({
      videoId: id,
      origin,
      tier: originalAtHome ? "1080p" : "2160p",
    });
  } catch {
    return { data: null, error: DIDNT_GO };
  }

  // Guarded on the column still being empty, so two racing asks can't both
  // win. The loser's upload is cancelled rather than left open for six hours.
  const { data: claimed } = await supabase
    .from("guest_videos")
    .update({ mux_upload_id: upload.id, original_at_home: originalAtHome })
    .eq("id", id)
    .is("mux_upload_id", null)
    .select("id");

  if (!claimed?.length) {
    await cancelVideoUpload(upload.id).catch(() => {});
    return { data: null, error: DIDNT_GO };
  }

  return { data: { url: upload.url }, error: null };
}

type Unsettled = {
  id: string;
  status: VideoStatus;
  mux_upload_id: string | null;
  mux_asset_id: string | null;
};

async function mark(
  id: string,
  update: Database["public"]["Tables"]["guest_videos"]["Update"],
) {
  await supabase.from("guest_videos").update(update).eq("id", id);
}

/**
 * Asks Mux how far one video has got, and writes down anything new.
 * Returns where it is now. Mux being unreachable throws; the row is left as
 * it was, and the next ask picks it up.
 */
async function settleVideo(video: Unsettled): Promise<VideoStatus> {
  if (video.status === "ready" || video.status === "failed") return video.status;
  // Still on its way home, or the guest left before it got to Mux.
  if (!video.mux_upload_id) return video.status;

  let assetId = video.mux_asset_id;
  if (!assetId) {
    const upload = await readVideoUpload(video.mux_upload_id);
    if (upload.state === "waiting") return "uploading";
    if (upload.state === "failed") {
      await mark(video.id, { status: "failed" });
      return "failed";
    }
    assetId = upload.assetId;
    await mark(video.id, { mux_asset_id: assetId, status: "processing" });
  }

  const asset = await readVideoAsset(assetId);
  if (asset.state === "preparing") return "processing";
  if (asset.state === "failed") {
    await mark(video.id, { status: "failed" });
    return "failed";
  }

  await mark(video.id, {
    status: "ready",
    playback_id: asset.playbackId,
    aspect_ratio: asset.aspectRatio,
    duration_seconds: asset.duration,
  });
  return "ready";
}

const UNSETTLED = "id, status, mux_upload_id, mux_asset_id" as const;

/**
 * Where each of the owner's videos is, for the uploader's page to wait on.
 * Ids that aren't theirs are left out of the answer rather than refused.
 */
export async function checkVideos(
  owner: Owner,
  ids: string[],
): Promise<Result<{ id: string; status: VideoStatus }[]>> {
  const query = supabase
    .from("guest_videos")
    .select(UNSETTLED)
    .in("id", ids.slice(0, MAX_CHECK));
  const { data, error } = await (owner === null
    ? query.is("group_id", null)
    : query.eq("group_id", owner));

  if (error) return { data: null, error: "We couldn't check on those videos." };

  const settled = await Promise.all(
    data.map(async (video) => ({
      id: video.id,
      status: await settleVideo(video).catch(() => video.status),
    })),
  );
  return { data: settled, error: null };
}

/**
 * Moves along every video Mux is still working on, so a render shows any that
 * finished since the last one. Rows that never reached Mux cost nothing here:
 * they have no upload to ask about.
 */
export async function settlePendingVideos() {
  const { data } = await supabase
    .from("guest_videos")
    .select(UNSETTLED)
    .in("status", ["uploading", "processing"])
    .not("mux_upload_id", "is", null)
    .limit(20);

  await Promise.allSettled((data ?? []).map(settleVideo));
}

/**
 * Takes a video off Mux and out of the gallery for good. The original on the
 * home server stays: that's the archive, and deleting from it is a decision
 * for a person at that machine, not a button on a web page.
 */
export async function removeVideo(id: string): Promise<Result<true>> {
  const { data: video } = await supabase
    .from("guest_videos")
    .select("mux_upload_id, mux_asset_id")
    .eq("id", id)
    .maybeSingle();

  if (!video) return { data: null, error: "That video is already gone." };

  const { error } = await supabase.from("guest_videos").delete().eq("id", id);
  if (error) return { data: null, error: error.message };

  // Best-effort, after the row: the gallery stops showing it either way, and
  // a stray asset costs cents a month.
  if (video.mux_asset_id) {
    await deleteVideoAsset(video.mux_asset_id).catch(() => {});
  } else if (video.mux_upload_id) {
    await cancelVideoUpload(video.mux_upload_id).catch(() => {});
  }

  return { data: true, error: null };
}
