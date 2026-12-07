import type { Database } from "@/lib/database.types";

export type GalleryPhoto = {
  kind: "photo";
  /** The web copy, opened in the lightbox. */
  src: string;
  /** What the grid's tile shows: a small copy, or `src` when there's none. */
  thumb: string;
  /** Intrinsic dimensions — next/image only uses these as an aspect ratio. */
  width: number;
  height: number;
  alt: string;
};

/** A guest video, played from Mux. Only playable ones reach the gallery. */
export type GalleryVideo = {
  kind: "video";
  playbackId: string;
  /** "16:9", "9:16"… as Mux reports it. */
  aspectRatio: string;
  /** Seconds. */
  duration: number;
  alt: string;
};

export type GalleryItem = GalleryPhoto | GalleryVideo;

/**
 * What the /photos grid is currently showing. `curated` is our own photos,
 * shown until guests have posted anything, so the page is never an empty grid.
 */
export type Gallery =
  | { source: "guests"; items: GalleryItem[] }
  | { source: "curated"; items: GalleryPhoto[] };

/** Where a guest video is between the picker and the gallery. */
export type VideoStatus = Database["public"]["Enums"]["guest_video_status"];

/** The verified household a browser is posting as. */
export type PhotoSession = { id: number; name: string };
