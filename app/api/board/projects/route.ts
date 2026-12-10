import { supabase } from "@/lib/supabase";
import { authorised, unauthorised, refused } from "@/lib/board-agent";
import { boardSlug } from "@/lib/board-types";

/**
 * Create a project — a board — with the starting set of columns.
 *
 * Additive and reversible, like creating a card: Aaron can archive anything
 * here, and the agent cannot. So, like a card, it needs no review flag.
 *
 * The columns come from `board_create_project`, the function the owner's
 * `createProject` action calls, so a board the agent makes is seeded exactly
 * like one Aaron makes, Done-is-Aaron's included. Seeding them here by hand
 * would let the two drift, and the first board to drift would be one with no
 * column the agent is barred from.
 */

export const dynamic = "force-dynamic";

const MAX_NAME = 120;
const MAX_DESCRIPTION = 2_000;

/** Postgres's unique_violation: two creates raced past the duplicate check. */
const UNIQUE_VIOLATION = "23505";

export async function POST(request: Request) {
  if (!authorised(request)) return unauthorised();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return refused("Body is not JSON.", 400);
  }

  const p = (body ?? {}) as { name?: unknown; description?: unknown };

  if (typeof p.name !== "string" || !p.name.trim()) {
    return refused("A board needs a name.", 400);
  }
  const name = p.name.trim();
  if (name.length > MAX_NAME) return refused("That name is too long.", 400);

  if (
    p.description !== undefined &&
    p.description !== null &&
    typeof p.description !== "string"
  ) {
    return refused("description must be a string.", 400);
  }
  const description =
    typeof p.description === "string" ? p.description.trim() : "";
  if (description.length > MAX_DESCRIPTION) {
    return refused("That description is too long.", 400);
  }

  const slug = boardSlug(name);
  const taken = await alreadyTaken(slug);
  if (taken) return refused(taken);

  const { data: id, error } = await supabase.rpc("board_create_project", {
    p_slug: slug,
    p_name: name,
    p_description: description || undefined,
  });

  if (error) {
    if (error.code === UNIQUE_VIOLATION) {
      return refused((await alreadyTaken(slug)) ?? error.message);
    }
    return refused(error.message, 500);
  }

  const [{ data: project }, { data: columns }] = await Promise.all([
    supabase
      .from("board_projects")
      .select("id, slug, name, description")
      .eq("id", id)
      .single(),
    supabase
      .from("board_columns")
      .select("id, key, name, position, agent_can_enter")
      .eq("project_id", id)
      .order("position"),
  ]);

  return Response.json({ ok: true, project, columns: columns ?? [] });
}

/**
 * Why `slug` cannot be used, or null if it can.
 *
 * Checks every status, not only active: the slug is unique across the table,
 * so a clash with an inactive board fails the insert all the same, and the
 * insert's error would not say which board it clashed with.
 */
async function alreadyTaken(slug: string): Promise<string | null> {
  const { data: existing } = await supabase
    .from("board_projects")
    .select("slug, name, status")
    .eq("slug", slug)
    .maybeSingle();

  if (!existing) return null;
  if (existing.status !== "active") {
    return `There is already a board "${existing.name}" (${existing.slug}), but it is not active. Pick another name, or ask Aaron about that one.`;
  }
  return `There is already a board "${existing.name}". File cards there with --project ${existing.slug}, or pick another name.`;
}
