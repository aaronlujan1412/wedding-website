import "server-only";

import { mux, MuxError, publicId, type PlaybackId } from "./mux-api";

/**
 * Guest videos on Mux: a one-time upload URL for the browser, then reads of
 * how far Mux has got with the file. Everything is narrowed before it
 * leaves; the upload URL is the only part a browser ever sees, and it's
 * good for one file.
 *
 * No webhooks, as with the live stream. A video's row is moved along when
 * someone asks about it (`settleVideo` in `video-storage.ts`), which
 * happens within seconds while its uploader's page is open, and on every
 * gallery render otherwise.
 */

type Upload = {
  id: string;
  url: string;
  status: "waiting" | "asset_created" | "errored" | "cancelled" | "timed_out";
  asset_id?: string;
};

type Asset = {
  status: "preparing" | "ready" | "errored";
  playback_ids?: PlaybackId[];
  /** Seconds. Missing until it's ready. */
  duration?: number;
  /** "16:9", "9:16"… */
  aspect_ratio?: string;
};

/**
 * How long the upload URL lasts. The browser asks for it only once the
 * original has gone home, so this covers just the one transfer, but that
 * transfer can be most of a gigabyte on a home connection.
 */
const UPLOAD_WINDOW_SECONDS = 6 * 60 * 60;

/**
 * The best copy Mux keeps, and so the best the site can stream. 1080p when
 * the untouched file is safe at home, since that's the archive. 2160p when it
 * isn't, so the copy that survives is as close to the original as Mux will
 * hold.
 */
export type StreamTier = "1080p" | "2160p";

export async function createVideoUpload({
  videoId,
  origin,
  tier,
}: {
  videoId: string;
  origin: string;
  tier: StreamTier;
}) {
  const upload = await mux<Upload>("/uploads", {
    method: "POST",
    body: JSON.stringify({
      // The URL is signed for this site's pages only.
      cors_origin: origin,
      timeout: UPLOAD_WINDOW_SECONDS,
      // `next dev` shares the production Mux account, so anything uploaded
      // from it is a test asset: watermarked, cut to ten seconds, free, and
      // deleted by Mux after a day.
      test: process.env.NODE_ENV !== "production",
      new_asset_settings: {
        playback_policies: ["public"],
        // Free to encode; the plus and premium tiers buy quality nobody
        // watching a guest's phone clip on a phone will see.
        video_quality: "basic",
        max_resolution_tier: tier,
        // Ties the asset back to its row when reading it in the dashboard.
        passthrough: videoId,
      },
    }),
  });
  return { id: upload.id, url: upload.url };
}

export async function cancelVideoUpload(uploadId: string) {
  await mux(`/uploads/${encodeURIComponent(uploadId)}/cancel`, { method: "PUT" });
}

export type UploadState =
  | { state: "waiting" }
  | { state: "created"; assetId: string }
  | { state: "failed" };

export async function readVideoUpload(uploadId: string): Promise<UploadState> {
  const upload = await mux<Upload>(`/uploads/${encodeURIComponent(uploadId)}`);
  if (upload.status === "waiting") return { state: "waiting" };
  if (upload.status === "asset_created" && upload.asset_id) {
    return { state: "created", assetId: upload.asset_id };
  }
  // Errored, cancelled, or the guest left and the URL ran out.
  return { state: "failed" };
}

export type AssetState =
  | { state: "preparing" }
  | {
      state: "ready";
      playbackId: string;
      aspectRatio: string;
      duration: number;
    }
  | { state: "failed" };

export async function readVideoAsset(assetId: string): Promise<AssetState> {
  let asset: Asset;
  try {
    asset = await mux<Asset>(`/assets/${encodeURIComponent(assetId)}`);
  } catch (error) {
    // Deleted from the dashboard. Nothing will ever play it again.
    if (error instanceof MuxError && error.status === 404) {
      return { state: "failed" };
    }
    throw error;
  }

  if (asset.status === "preparing") return { state: "preparing" };

  const playbackId = publicId(asset.playback_ids);
  if (asset.status === "errored" || !playbackId) return { state: "failed" };

  return {
    state: "ready",
    playbackId,
    aspectRatio: asset.aspect_ratio ?? "16:9",
    duration: asset.duration ?? 0,
  };
}

export async function deleteVideoAsset(assetId: string) {
  try {
    await mux(`/assets/${encodeURIComponent(assetId)}`, { method: "DELETE" });
  } catch (error) {
    // Already gone is the outcome we wanted.
    if (!(error instanceof MuxError && error.status === 404)) throw error;
  }
}
