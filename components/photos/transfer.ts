/**
 * Sends one file as a raw request body and reports how much of it has gone.
 *
 * XMLHttpRequest rather than fetch, because fetch cannot say how much of a
 * request body has gone, and the big transfers are what the progress bar is
 * for. Raw body rather than multipart: there is exactly one file, and both
 * places this sends to (the home server, a Mux upload URL) take it as is.
 */

/**
 * Give up once the upload stops moving, not after a fixed time. A phone on a
 * weak signal that is still making progress, and showing it on the bar, gets
 * to finish; a home server that is asleep is noticed within this long.
 */
const STALL_MS = 30_000;

export function sendFile({
  method,
  url,
  file,
  headers,
  onProgress,
}: {
  method: "POST" | "PUT";
  url: string;
  file: File;
  headers: Record<string, string>;
  onProgress: (fraction: number) => void;
}): Promise<boolean> {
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

    xhr.open(method, url);
    for (const [name, value] of Object.entries(headers)) {
      xhr.setRequestHeader(name, value);
    }

    xhr.upload.addEventListener("progress", (event) => {
      watch();
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    });
    xhr.addEventListener("load", () => finish(xhr.status >= 200 && xhr.status < 300));
    // Asleep, mid-reboot, the guest's network dropped, or stalled. Every one
    // of those means the same thing to the caller: it didn't get there.
    for (const failure of ["error", "abort", "timeout"] as const) {
      xhr.addEventListener(failure, () => finish(false));
    }

    watch();
    xhr.send(file);
  });
}
