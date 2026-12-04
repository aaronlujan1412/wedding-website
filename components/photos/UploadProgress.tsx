import { useId } from "react";
import type { BatchProgress } from "./usePhotoUpload";

/**
 * One bar for the whole batch — web copies, full-size copies and videos — so
 * the only thing anyone needs to know is to wait until it's full. The old note
 * told guests they could close the page while the full-size copies were still
 * going, and closing it is exactly what loses them.
 */
export function UploadProgress({ progress }: { progress: BatchProgress }) {
  const labelId = useId();
  const percent = Math.round(progress.fraction * 100);

  const label = labelFor(progress, percent);

  return (
    <div className="mt-5 text-left">
      <p id={labelId} className="font-raleway text-sm text-foreground/80">
        {label}
      </p>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 font-raleway text-xs text-muted-foreground">
        Hang tight and keep this page open until the bar fills.
      </p>
    </div>
  );
}

function labelFor(progress: BatchProgress, percent: number) {
  switch (progress.stage) {
    case "photos":
      return `Adding photo ${Math.min(progress.added + 1, progress.photos)} of ${progress.photos}`;
    case "originals":
      return `Tucking away full-size copies… ${percent}%`;
    case "videos":
      return progress.videos === 1
        ? `Sending your video… ${percent}%`
        : `Sending video ${Math.min(progress.sent + 1, progress.videos)} of ${progress.videos}… ${percent}%`;
  }
}
