import "server-only";
import { supabase } from "./supabase";

/**
 * Nightly logical backup of everything a person typed in.
 *
 * This project is on a plan with no PITR and no stored snapshots — a `delete`
 * with a bad `where` is final, as we found out. Dumping the rows to a private
 * bucket turns that from "everything" into "since 09:00 this morning".
 *
 * Only tables holding entered data. Generated or derivable content is left out;
 * photo binaries are not here either, since they already live in their own
 * bucket and the home server holds the originals.
 */
export const BACKUP_TABLES = [
  "guest_groups",
  "guests",
  "seating_tables",
  "guest_photos",
  // Rows only, like guest_photos: the videos are on Mux and the home server.
  "guest_videos",
  "faq",
  // The trip comes first on restore: everything below it carries a trip_id and
  // the foreign key will not accept the children before the parent exists.
  "trips",
  "trip_legs",
  "trip_days",
  "trip_items",
  "trip_docs",
  "trip_flights",
  "trip_stays",
  "trip_transit",
  "trip_checklist_items",
  // Rows only: the PDFs themselves live in the `trip-papers` bucket, which a
  // database dump doesn't reach. Restoring these into an environment whose
  // bucket was never populated gives you links to nothing.
  "trip_papers",
  // The Ring's songs and its bout log. Songs first: every bout points at two.
  "wedding_songs",
  "song_bouts",
  // The party games' saved edits (and the live run, which is small). Videos and
  // photos are in the `party-game-assets` bucket, not here.
  "party_game_state",
  "party_game_content_history",
  // What guests said during the livestream, hidden ones included: hiding
  // only takes a comment off the page.
  "livestream_comments",
] as const;

// Deliberately absent: livestream_chat, the comments' on/off switch, which
// is a setting rather than anything anyone wrote. And trip_route_proposals and trip_stay_proposals. They are
// the lodging finder's output, regenerated on its next run, and a proposal
// somebody acted on is already a real trip_stays row by then.

export const BACKUP_BUCKET = "backups";

/** Keep a fortnight. Long enough to notice a mistake, short enough to be free. */
export const BACKUP_KEEP_DAYS = 14;

export type BackupResult = {
  file: string;
  rows: Record<string, number>;
  pruned: string[];
};

export async function runBackup(now = new Date()): Promise<BackupResult> {
  const dump: Record<string, unknown[]> = {};
  const rows: Record<string, number> = {};

  for (const table of BACKUP_TABLES) {
    const { data, error } = await supabase.from(table).select();
    if (error) throw new Error(`${table}: ${error.message}`);
    dump[table] = data ?? [];
    rows[table] = data?.length ?? 0;
  }

  const file = `${now.toISOString().slice(0, 10)}.json`;
  const body = JSON.stringify(
    { takenAt: now.toISOString(), tables: dump },
    null,
    2,
  );

  const { error: uploadError } = await supabase.storage
    .from(BACKUP_BUCKET)
    .upload(file, body, {
      contentType: "application/json",
      // Re-running the same day should overwrite, not pile up.
      upsert: true,
    });

  if (uploadError) throw new Error(`upload: ${uploadError.message}`);

  return { file, rows, pruned: await prune(now) };
}

/** Names are ISO dates, so a string compare is a date compare. */
async function prune(now: Date): Promise<string[]> {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - BACKUP_KEEP_DAYS);
  const oldest = `${cutoff.toISOString().slice(0, 10)}.json`;

  const { data } = await supabase.storage.from(BACKUP_BUCKET).list();
  const stale = (data ?? [])
    .map((f) => f.name)
    .filter((name) => name.endsWith(".json") && name < oldest);

  if (stale.length > 0) {
    await supabase.storage.from(BACKUP_BUCKET).remove(stale);
  }
  return stale;
}
