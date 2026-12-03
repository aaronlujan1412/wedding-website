import { ORIGINALS_ENDPOINT } from "@/lib/photo-config";

/**
 * Pushes one untouched file straight from the browser to the home server.
 *
 * Raw body rather than multipart: there is exactly one file and the receiver
 * is ours, so parsing form boundaries on the other end buys nothing.
 *
 * XMLHttpRequest rather than fetch, because fetch cannot say how much of a
 * request body has gone, and this is the slow part the progress bar is for.
 */

/**
 * Give up once the upload stops moving, not after a fixed time. A phone on a
 * weak signal that is still making progress, and showing it on the bar, gets
 * to finish; a home server that is asleep is noticed within this long.
 */
const STALL_MS = 30_000;

export function sendOriginalHome(
  file: File,
  ticket: string,
  onProgress: (fraction: number) => void,
): Promise<boolean> {
  if (!ORIGINALS_ENDPOINT) return Promise.resolve(false);

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let stall: ReturnType<typeof setTimeout> | undefined;

    const watch = () => {
      clearTimeout(stall);
      stall = setTimeout(() => xhr.abort(), STALL_MS);
    };
    const finish = (delivered: boolean) => {
      clearTimeout(stall);
      resolve(delivered);
    };

    xhr.open("POST", `${ORIGINALS_ENDPOINT.replace(/\/+$/, "")}/upload`);
    xhr.setRequestHeader("content-type", file.type || "application/octet-stream");
    xhr.setRequestHeader("x-upload-ticket", ticket);
    xhr.setRequestHeader("x-original-name", encodeURIComponent(file.name));

    xhr.upload.addEventListener("progress", (event) => {
      watch();
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    });
    xhr.addEventListener("load", () => finish(xhr.status >= 200 && xhr.status < 300));
    // Asleep, paused before a gaming session, mid-reboot, the guest's network
    // dropped, or stalled. Every one of those means "use the fallback".
    for (const failure of ["error", "abort", "timeout"] as const) {
      xhr.addEventListener(failure, () => finish(false));
    }

    watch();
    xhr.send(file);
  });
}
