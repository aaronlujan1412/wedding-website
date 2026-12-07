import {
  JPEG_QUALITY,
  MAX_EDGE_PX,
  THUMB_EDGE_PX,
  THUMB_QUALITY,
} from "@/lib/photo-config";

export type PreparedPhoto = {
  file: File;
  /** The grid's copy. Null if this browser couldn't make one; the grid then shows `file`. */
  thumb: File | null;
  width: number;
  height: number;
};

function encode(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
}

/**
 * Resize a picked photo in the browser before it goes anywhere.
 *
 * Three things fall out of doing this client-side rather than on the server:
 * a 4 MB phone photo becomes roughly 500 KB, so uploads survive lodge wifi;
 * storage stays inside the Supabase free tier; and re-encoding through a
 * canvas discards EXIF, which is how the guest's GPS coordinates stop being
 * attached to the photo.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  // `from-image` applies the EXIF rotation during decode. Without it every
  // photo shot in portrait lands sideways, because stripping EXIF also throws
  // away the orientation flag the browser would otherwise have honoured.
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });

  const scale = Math.min(1, MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable in this browser.");

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await encode(canvas, JPEG_QUALITY);
  if (!blob) throw new Error("This photo could not be re-encoded.");

  const name = file.name.replace(/\.[^.]+$/, "") || "photo";
  return {
    file: new File([blob], `${name}.jpg`, { type: "image/jpeg" }),
    thumb: await thumbnailOf(canvas, name).catch(() => null),
    width,
    height,
  };
}

/**
 * The grid's copy, drawn from the web copy: it's already decoded and the
 * right way up. Sized by its SHORTEST edge, because the tiles are square
 * crops. Best-effort, as the photo uploads without one.
 */
async function thumbnailOf(source: HTMLCanvasElement, name: string) {
  const scale = Math.min(
    1,
    THUMB_EDGE_PX / Math.min(source.width, source.height),
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);

  const context = canvas.getContext("2d");
  if (!context) return null;

  // A ~3x step down in one draw; at the default quality some browsers sample
  // too coarsely and fine detail (hair, lace) comes out jagged.
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);

  const blob = await encode(canvas, THUMB_QUALITY);
  return blob && new File([blob], `${name}.thumb.jpg`, { type: "image/jpeg" });
}
