import { ORIGINALS_ENDPOINT } from "@/lib/photo-config";
import { sendFile } from "./transfer";

/**
 * Pushes one untouched file — a photo's or a video's — straight from the
 * browser to the home server. The ticket says which row it belongs to; the
 * receiver stores it under that id.
 */
export function sendOriginalHome(
  file: File,
  ticket: string,
  onProgress: (fraction: number) => void,
): Promise<boolean> {
  if (!ORIGINALS_ENDPOINT) return Promise.resolve(false);

  return sendFile({
    method: "POST",
    url: `${ORIGINALS_ENDPOINT.replace(/\/+$/, "")}/upload`,
    file,
    headers: {
      "content-type": file.type || "application/octet-stream",
      "x-upload-ticket": ticket,
      "x-original-name": encodeURIComponent(file.name),
    },
    onProgress,
  });
}
