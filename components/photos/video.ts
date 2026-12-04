/**
 * Small helpers for drawing a Mux video in the album, shared by the gallery
 * and the host review page.
 */

/**
 * A still from the video, cut and sized by Mux's image service. Square and
 * smart-cropped for the grid's tiles, so a portrait phone clip keeps the
 * people in it rather than the ceiling.
 */
export function posterUrl(playbackId: string, size: number) {
  const params = new URLSearchParams({
    width: String(size),
    height: String(size),
    fit_mode: "smartcrop",
  });
  return `https://image.mux.com/${playbackId}/thumbnail.webp?${params}`;
}

/** "16:9" → 16 / 9. Falls back to landscape for anything unreadable. */
export function aspectOf(ratio: string) {
  const [width, height] = ratio.split(":").map(Number);
  return width > 0 && height > 0 ? width / height : 16 / 9;
}

/** 0:42, 3:07, 1:02:15. */
export function runningTime(seconds: number) {
  const whole = Math.max(0, Math.round(seconds));
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/**
 * Whether a picked file is a video. The type is usually enough, but some
 * Android and Linux browsers hand over a phone's .mov with no type at all.
 */
export function isVideoFile(file: File) {
  return (
    file.type.startsWith("video/") ||
    (file.type === "" && /\.(mov|mp4|m4v|webm|3gp|mkv)$/i.test(file.name))
  );
}
