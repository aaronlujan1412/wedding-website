"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { Camera, Eye, EyeOff, Loader2, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  attachHostOriginal,
  checkHostVideos,
  confirmHostOriginalAtHome,
  createHostOriginalUpload,
  deletePhoto,
  deleteVideo,
  openHostVideoStream,
  setPhotoHidden,
  setVideoHidden,
  startHostVideo,
  uploadHostPhoto,
} from "@/app/actions/photo-review";
import { usePhotoUpload } from "./usePhotoUpload";
import { UploadQueue } from "./UploadQueue";
import { UploadProgress } from "./UploadProgress";
import { posterUrl, runningTime } from "./video";

type Shared = {
  id: string;
  hidden: boolean;
  createdAt: string;
  groupName: string;
};

export type ReviewItem =
  | (Shared & { kind: "photo"; thumb: string; width: number; height: number })
  | (Shared & {
      kind: "video";
      /** Null while Mux is still making it playable. */
      playbackId: string | null;
      duration: number;
      originalAtHome: boolean;
    });

export function ReviewGrid({ photos }: { photos: ReviewItem[] }) {
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <HostUpload />

      {error && (
        <p className="mb-4 font-raleway text-sm text-destructive">{error}</p>
      )}

      {photos.length === 0 ? (
        <section className="rounded-lg border border-dashed border-border px-6 py-16 text-center">
          <h2 className="font-garamond text-2xl text-foreground">
            Nothing posted yet
          </h2>
          <p className="mx-auto mt-3 max-w-sm font-garamond text-lg text-muted-foreground">
            Guest uploads land here first. Hiding one pulls it off /photos but
            keeps the file, so a mis-click is undoable.
          </p>
        </section>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {photos.map((item) => (
            <ReviewTile key={item.id} item={item} onError={setError} />
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * Hosts posting their own. These skip review entirely — they go up visible,
 * because reviewing your own upload the moment after making it is theatre.
 */
function HostUpload() {
  const { queue, progress, inputRef, handleFiles, done } = usePhotoUpload({
    photos: {
      upload: uploadHostPhoto,
      createOriginalUpload: createHostOriginalUpload,
      confirmOriginalAtHome: confirmHostOriginalAtHome,
      attachOriginal: attachHostOriginal,
    },
    videos: {
      start: startHostVideo,
      openStream: openHostVideoStream,
      check: checkHostVideos,
    },
  });

  return (
    <div className="mb-10 rounded-lg border border-border bg-card p-6 text-center">
      <p className="font-garamond text-xl text-foreground">Add your own</p>
      <p className="mt-2 font-raleway text-sm text-muted-foreground">
        Posted as Aaron &amp; Savea, and visible on the site straight away.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="sr-only"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <Button
        className="mt-4"
        disabled={progress !== null}
        onClick={() => inputRef.current?.click()}
      >
        {progress ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
            Uploading…
          </>
        ) : (
          <>
            <Camera className="h-4 w-4" strokeWidth={1.5} />
            Choose photos &amp; videos
          </>
        )}
      </Button>

      <div className="mx-auto max-w-md">
        {progress && <UploadProgress progress={progress} />}
        <UploadQueue items={queue} />
      </div>

      {done > 0 && !progress && (
        <p className="mt-3 font-garamond text-lg text-primary">
          {done === 1 ? "Up it goes." : `All ${done} are up.`}
        </p>
      )}
    </div>
  );
}

function ReviewTile({
  item,
  onError,
}: {
  item: ReviewItem;
  onError: (message: string | null) => void;
}) {
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ error: string | null }>) {
    onError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) onError(result.error);
    });
  }

  return (
    <li className={pending ? "opacity-50" : undefined}>
      <div className="relative overflow-hidden rounded-md border border-border bg-card">
        {item.kind === "photo" ? (
          <Image
            src={item.thumb}
            alt={`Posted by ${item.groupName}`}
            width={item.width}
            height={item.height}
            sizes="(max-width: 640px) 50vw, 33vw"
            className={`aspect-square w-full object-cover ${
              item.hidden ? "grayscale opacity-40" : ""
            }`}
          />
        ) : (
          <VideoThumb video={item} />
        )}
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate font-garamond text-base text-foreground">
          {item.groupName}
        </span>
        <span className="shrink-0 font-mono text-[0.65rem] tabular-nums text-muted-foreground">
          {new Date(item.createdAt).toLocaleDateString()}
        </span>
      </div>

      {item.kind === "video" && !item.originalAtHome && (
        <p className="mt-1 font-raleway text-xs text-pending">
          No original at home — Mux has the best copy
        </p>
      )}

      <div className="mt-1 flex gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run(() =>
              item.kind === "video"
                ? setVideoHidden(item.id, !item.hidden)
                : setPhotoHidden(item.id, !item.hidden),
            )
          }
          className="inline-flex items-center gap-1 font-raleway text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline disabled:opacity-50"
        >
          {item.hidden ? (
            <>
              <Eye className="h-3.5 w-3.5" strokeWidth={1.5} /> Show
            </>
          ) : (
            <>
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} /> Hide
            </>
          )}
        </button>

        <button
          type="button"
          disabled={pending}
          onClick={() => {
            const message =
              item.kind === "video"
                ? "Take this video off the site for good? The original on the home server is kept."
                : "Delete this photo for good? This can't be undone.";
            if (!confirm(message)) return;
            run(() =>
              item.kind === "video" ? deleteVideo(item.id) : deletePhoto(item.id),
            );
          }}
          className="inline-flex items-center gap-1 font-raleway text-xs text-muted-foreground underline-offset-4 hover:text-destructive hover:underline disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Delete
        </button>
      </div>
    </li>
  );
}

function VideoThumb({
  video,
}: {
  video: Extract<ReviewItem, { kind: "video" }>;
}) {
  if (video.playbackId === null) {
    return (
      <div className="grid aspect-square w-full place-items-center bg-muted">
        <span className="flex items-center gap-1.5 font-raleway text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
          Mux is on it
        </span>
      </div>
    );
  }

  return (
    <>
      <Image
        unoptimized
        src={posterUrl(video.playbackId, 400)}
        alt={`Video posted by ${video.groupName}`}
        width={400}
        height={400}
        className={`aspect-square w-full object-cover ${
          video.hidden ? "grayscale opacity-40" : ""
        }`}
      />
      <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-sm bg-black/65 px-1.5 py-0.5 font-mono text-[0.65rem] tabular-nums text-white">
        <Play className="h-3 w-3 fill-current" strokeWidth={1.5} aria-hidden="true" />
        {runningTime(video.duration)}
      </span>
    </>
  );
}
