#!/usr/bin/env node
/**
 * Makes a grid thumbnail for every guest photo without one: everything posted
 * before thumbnails existed, and any upload whose thumbnail didn't make it.
 * Each is cut from the web copy already in the bucket, sized the way the
 * browser sizes new ones (`components/photos/downscale.ts`).
 *
 * Only ever adds: a `.thumb.jpg` beside each web copy, and its path on the
 * row. Rows that already have one are skipped, so it's safe to run again.
 *
 *   node --env-file=.env.local  scripts/backfill-thumbnails.mjs
 *   node --env-file=.env.remote scripts/backfill-thumbnails.mjs --production
 *
 * Needs the guest_photo_thumbnails migration on that database first.
 */

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { assertSafeTarget } from "./db-target.mjs";

// Mirrors lib/photo-config.ts. Importing that file directly works, but Node
// warns on every run and suggests "type": "module" in package.json: a change
// to how the whole repo loads, made to quiet one script.
const PHOTO_BUCKET = "guest-photos";
const THUMB_EDGE_PX = 600;
const THUMB_QUALITY = 0.75;
const thumbPathFor = (storagePath) =>
  storagePath.replace(/\.[^.]+$/, ".thumb.jpg");

/** A few at a time: quicker than one by one, gentle on the storage API. */
const AT_ONCE = 6;

assertSafeTarget("add photo thumbnails", {
  production: process.argv.includes("--production"),
});

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false } },
);

// PostgREST returns at most 1,000 rows a request; the album holds a few
// hundred. A rerun picks up anything past that anyway.
const { data: rows, error } = await db
  .from("guest_photos")
  .select("id, storage_path")
  .is("thumb_path", null);

if (error) {
  console.error(`Couldn't read the photos: ${error.message}`);
  process.exit(1);
}
if (rows.length === 0) {
  console.log("Every photo already has a thumbnail.");
  process.exit(0);
}

async function makeThumb({ id, storage_path }) {
  const { data: blob, error: readError } = await db.storage
    .from(PHOTO_BUCKET)
    .download(storage_path);
  if (readError) throw new Error(`download: ${readError.message}`);

  // `outside` sizes by the SHORTEST edge, like the browser: tiles are square
  // crops. Web copies are canvas-encoded, so there's no EXIF to rotate by.
  const thumb = await sharp(Buffer.from(await blob.arrayBuffer()))
    .resize({
      width: THUMB_EDGE_PX,
      height: THUMB_EDGE_PX,
      fit: "outside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: Math.round(THUMB_QUALITY * 100), mozjpeg: true })
    .toBuffer();

  const path = thumbPathFor(storage_path);
  // upsert: a run that died between the upload and the update left it there.
  const { error: writeError } = await db.storage
    .from(PHOTO_BUCKET)
    .upload(path, thumb, { contentType: "image/jpeg", upsert: true });
  if (writeError) throw new Error(`upload: ${writeError.message}`);

  const { error: rowError } = await db
    .from("guest_photos")
    .update({ thumb_path: path })
    .eq("id", id);
  if (rowError) throw new Error(`update: ${rowError.message}`);

  return thumb.length;
}

let made = 0;
let bytes = 0;
const failed = [];

for (let i = 0; i < rows.length; i += AT_ONCE) {
  const batch = rows.slice(i, i + AT_ONCE);
  const results = await Promise.allSettled(batch.map(makeThumb));
  results.forEach((result, j) => {
    if (result.status === "fulfilled") {
      made += 1;
      bytes += result.value;
    } else {
      failed.push(`${batch[j].id}: ${result.reason?.message ?? result.reason}`);
    }
  });
  process.stdout.write(`\r${made + failed.length} / ${rows.length}`);
}

console.log(
  `\n${made} thumbnails made (${made ? Math.round(bytes / made / 1000) : 0} KB each on average), ${failed.length} failed.`,
);
for (const line of failed) console.error(`  ${line}`);
if (failed.length > 0) process.exitCode = 1;
