"use client";

import { useState, type KeyboardEvent } from "react";
import Image from "next/image";
import MuxPlayer from "@mux/mux-player-react/lazy";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { VisuallyHidden } from "radix-ui";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { GalleryItem, GalleryPhoto, GalleryVideo } from "./types";
import { aspectOf, posterUrl, runningTime } from "./video";

/** The site's green, as the livestream's player uses it. */
const ACCENT = "#00563f";

/** Square crops: guest photos arrive in every orientation, and a ragged grid
 *  of mixed portrait and landscape reads as broken rather than casual. */
function layoutFor(count: number) {
  if (count >= 4) return "grid-cols-2 sm:grid-cols-3 md:grid-cols-4";
  if (count === 3) return "mx-auto max-w-2xl grid-cols-3";
  return "mx-auto max-w-md grid-cols-2";
}

const keyOf = (item: GalleryItem) =>
  item.kind === "photo" ? item.src : item.playbackId;

const TILE =
  "group relative block aspect-square w-full overflow-hidden rounded-md border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const ZOOM =
  "h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100";

export function PhotoGrid({ items }: { items: GalleryItem[] }) {
  const [openAt, setOpenAt] = useState<number | null>(null);

  function step(delta: number) {
    setOpenAt((i) =>
      i === null ? i : (i + delta + items.length) % items.length,
    );
  }

  function onKeyDown(event: KeyboardEvent) {
    // The player seeks with the arrow keys; inside it, they're its.
    if ((event.target as Element).closest?.("mux-player")) return;
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  }

  const active = openAt === null ? null : items[openAt];

  return (
    <>
      <ul className={`grid gap-3 ${layoutFor(items.length)}`}>
        {items.map((item, index) => (
          <li key={keyOf(item)}>
            <button
              type="button"
              onClick={() => setOpenAt(index)}
              aria-label={`${item.kind === "video" ? "Play" : "View"} ${item.alt}`}
              className={TILE}
            >
              {item.kind === "photo" ? (
                <PhotoTile photo={item} />
              ) : (
                <VideoTile video={item} />
              )}
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={active !== null} onOpenChange={() => setOpenAt(null)}>
        <DialogContent
          className="max-w-[95vw] border-none bg-transparent p-0 shadow-none sm:max-w-4xl"
          showCloseButton={false}
          onKeyDown={onKeyDown}
        >
          <VisuallyHidden.Root>
            <DialogTitle>{active?.alt ?? "Photo"}</DialogTitle>
          </VisuallyHidden.Root>

          {active && (
            <div className="relative">
              {active.kind === "photo" ? (
                <Image
                  src={active.src}
                  alt={active.alt}
                  width={active.width}
                  height={active.height}
                  sizes="(max-width: 768px) 95vw, 896px"
                  className="h-auto max-h-[85vh] w-full rounded-lg object-contain"
                />
              ) : (
                <VideoPlayer key={active.playbackId} video={active} />
              )}

              {items.length > 1 && (
                <>
                  <Arrow side="left" onClick={() => step(-1)} />
                  <Arrow side="right" onClick={() => step(1)} />
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function PhotoTile({ photo }: { photo: GalleryPhoto }) {
  return (
    <Image
      src={photo.thumb}
      alt={photo.alt}
      width={photo.width}
      height={photo.height}
      sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
      className={ZOOM}
    />
  );
}

/** A tile is at most ~220px wide; 480 covers it on a 2x screen. */
const POSTER_SIZE = 480;

function VideoTile({ video }: { video: GalleryVideo }) {
  return (
    <>
      {/* Mux's image service already cuts and sizes the still, so running it
          through Next's optimizer again would only cost a second copy. */}
      <Image
        unoptimized
        src={posterUrl(video.playbackId, POSTER_SIZE)}
        alt=""
        width={POSTER_SIZE}
        height={POSTER_SIZE}
        className={ZOOM}
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 grid place-items-center"
      >
        <span className="rounded-full bg-background/85 p-2.5 text-primary shadow-sm transition-transform duration-300 group-hover:scale-110 motion-reduce:transition-none">
          <Play className="h-5 w-5 translate-x-px fill-current" strokeWidth={1.5} />
        </span>
      </span>
      {video.duration > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-1.5 bottom-1.5 rounded-sm bg-black/65 px-1.5 py-0.5 font-mono text-[0.65rem] tabular-nums text-white"
        >
          {runningTime(video.duration)}
        </span>
      )}
    </>
  );
}

/**
 * As big as fits: the full width for a landscape clip, the full height for a
 * portrait one, so a phone video held upright isn't a postage stamp in a wide
 * black box.
 */
function VideoPlayer({ video }: { video: GalleryVideo }) {
  const ratio = aspectOf(video.aspectRatio);
  return (
    <MuxPlayer
      playbackId={video.playbackId}
      streamType="on-demand"
      accentColor={ACCENT}
      metadata={{ video_title: video.alt }}
      // Opened by a tap, so it may start with sound. Where a browser refuses
      // anyway, it waits on its play button rather than playing silently.
      autoPlay
      className="mx-auto block overflow-hidden rounded-lg bg-black"
      style={{
        aspectRatio: String(ratio),
        width: `min(100%, calc(85vh * ${ratio}))`,
      }}
    />
  );
}

function Arrow({
  side,
  onClick,
}: {
  side: "left" | "right";
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous" : "Next"}
      className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 text-foreground shadow-sm transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
        side === "left" ? "left-2" : "right-2"
      }`}
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} />
    </button>
  );
}
