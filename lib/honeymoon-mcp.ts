import "server-only";

import { revalidatePath } from "next/cache";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { Constants } from "@/lib/database.types";
import { getItineraryPage, getNotesPage } from "@/lib/honeymoon-queries";
import { paperUrl } from "@/lib/trip-papers";
import {
  itineraryDates,
  planDays,
  type Entry,
  type PlanDay,
} from "@/components/honeymoon/itinerary";
import { addDays, kindOf } from "@/components/honeymoon/trip";
import type {
  Lane,
  Planner,
  Trip,
  TripFlight,
  TripItem,
  TripStay,
  TripTransit,
} from "@/components/honeymoon/types";

/**
 * The honeymoon planner as MCP tools, for Claude on a phone in Japan
 * (`app/api/mcp/route.ts` serves them; `lib/mcp-oauth.ts` lets it in).
 *
 * It reads the same rows the pages do and builds days with the Itinerary's own
 * `planDays()`, so "what's on today" here and on /honeymoon/itinerary can't
 * disagree. Writes are the few a phone needs — add or change a card, write a
 * note, tick a box — validated here because the server actions behind the
 * pages check the host COOKIE, which an API caller doesn't have. Nothing here
 * deletes; a wrong card is fixed on the site, where a person can see it go.
 */

const TZ = "Asia/Tokyo";
const LANES = Constants.public.Enums.trip_lane;
const KINDS = Constants.public.Enums.trip_item_kind;
const STATUSES = Constants.public.Enums.trip_booking_status;
const PLANNERS = Constants.public.Enums.trip_planner;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const INSTRUCTIONS = `Aaron and Savea's honeymoon planner (hallelujan.com/honeymoon).

How it is organised:
- Everything belongs to one trip. Days are dates in Japan time (Asia/Tokyo); "today" means today in Japan.
- Cards (things to do) live in a LANE: "decided" is the agreed plan, "savea" and "aaron" are each person's drafts. Only decided cards are the itinerary.
- A card with no date is in that lane's PILE (the backlog of ideas). Giving it a date puts it on that day; a start_time makes it timed, otherwise it's a loose "sometime that day" card.
- Beds are stays, train/bus rides are rides, flights are flights. These are read-only here.
- Notes are free text in notebooks (Savea, Aaron, Together, ...), in markdown.

Use day_plan first for anything about a day ("what's on today", "where are we sleeping tonight", "when's our train"). Use find_cards to look through ideas and piles, and details for the full record behind any id. When adding a card for one of them, put it in their own lane unless they say it's agreed. Never invent ids: every id comes from a tool result.`;

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

function tokyoToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function clock(iso: string, tz: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

function zoneName(iso: string, tz: string) {
  return (
    new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" })
      .formatToParts(new Date(iso))
      .find((p) => p.type === "timeZoneName")?.value ?? tz
  );
}

function dayName(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function yen(amount: number) {
  return `¥${amount.toLocaleString("en-US")}`;
}

function cost(row: { cost_amount: number | null; cost_currency: string }) {
  if (typeof row.cost_amount !== "number") return null;
  return row.cost_currency === "USD"
    ? `$${(row.cost_amount / 100).toFixed(2)}`
    : yen(row.cost_amount);
}

function oneLine(text: string | null | undefined, max = 160) {
  if (!text) return null;
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

const STATUS_WORD: Record<string, string | null> = {
  idea: null,
  to_book: "NEEDS BOOKING",
  booked: "booked",
  in_hand: "tickets in hand",
};

function itemLine(item: TripItem, withNotes = true) {
  const bits = [
    item.start_time ? item.start_time.slice(0, 5) : "sometime",
    item.title + (item.title_ja ? ` (${item.title_ja})` : ""),
  ];
  const facts = [
    kindOf(item.kind).label,
    item.duration_min ? `${item.duration_min} min` : null,
    STATUS_WORD[item.booking_status],
    item.booking_ref ? `ref ${item.booking_ref}` : null,
    item.must_do ? "must-do" : null,
    item.city,
    item.opens_at || item.closes_at
      ? `open ${item.opens_at?.slice(0, 5) ?? "?"}–${item.closes_at?.slice(0, 5) ?? "?"}`
      : null,
    cost(item),
  ].filter(Boolean);
  const note = withNotes ? oneLine(item.notes) : null;
  return `- ${bits.join(" ")} — ${facts.join(", ")} [card ${item.id}]${note ? `\n  note: ${note}` : ""}`;
}

function flightLine(f: TripFlight, leaves: boolean, lands: boolean) {
  const dep = `${clock(f.departs_at, f.departs_tz)} ${zoneName(f.departs_at, f.departs_tz)}`;
  const arr = `${clock(f.arrives_at, f.arrives_tz)} ${zoneName(f.arrives_at, f.arrives_tz)}`;
  const what = `${f.airline} ${f.flight_number} ${f.from_airport} → ${f.to_airport}`;
  const time = leaves && lands ? `${dep} → lands ${arr}` : leaves ? `departs ${dep} (lands ${arr})` : `lands ${arr}`;
  const extra = [
    f.confirmation ? `conf ${f.confirmation}` : null,
    f.departure_terminal && leaves ? `terminal ${f.departure_terminal}` : null,
    f.seat_aaron || f.seat_savea ? `seats A ${f.seat_aaron ?? "?"} / S ${f.seat_savea ?? "?"}` : null,
  ].filter(Boolean);
  return `- FLIGHT ${time}: ${what}${extra.length ? ` — ${extra.join(", ")}` : ""} [flight ${f.id}]`;
}

function rideLine(r: TripTransit, leaves: boolean, lands: boolean) {
  const dep = clock(r.departs_at, TZ);
  const arr = clock(r.arrives_at, TZ);
  const what = [r.operator, r.service].filter(Boolean).join(" ") || r.mode;
  const time = leaves && lands ? `${dep}–${arr}` : leaves ? `${dep} (arrives next day ${arr})` : `arrives ${arr}`;
  const extra = [
    r.departs_platform ? `platform ${r.departs_platform}` : null,
    r.car ? `car ${r.car}` : null,
    r.seat_aaron || r.seat_savea ? `seats A ${r.seat_aaron ?? "?"} / S ${r.seat_savea ?? "?"}` : null,
    r.reserved ? "reserved" : "not reserved",
    r.covered_by_pass ? "on the rail pass" : null,
    r.confirmation ? `conf ${r.confirmation}` : null,
  ].filter(Boolean);
  return `- RIDE ${time}: ${what}, ${r.from_place} → ${r.to_place} — ${extra.join(", ")} [ride ${r.id}]`;
}

function stayName(s: TripStay) {
  return `${s.name}${s.city ? `, ${s.city}` : ""}`;
}

function entryLine(entry: Entry): string {
  switch (entry.kind) {
    case "item":
      return itemLine(entry.item);
    case "flight":
      return flightLine(entry.flight, entry.leaves, entry.lands);
    case "ride":
      return rideLine(entry.ride, entry.leaves, entry.lands);
    case "doc":
      return `- ${entry.doc.starts_at ? clock(entry.doc.starts_at, TZ) : ""} ${entry.doc.title}${entry.doc.detail ? ` — ${oneLine(entry.doc.detail)}` : ""} [doc ${entry.doc.id}]`;
    case "checkin":
      return `- Online check-in opens for ${entry.flight.airline} ${entry.flight.flight_number}${entry.flight.checkin_url ? ` (${entry.flight.checkin_url})` : ""}`;
    case "gap":
      return `- NO RIDE BOOKED: ${entry.from} → ${entry.to}`;
  }
}

function describeDay(day: PlanDay, index: number, total: number, drafts: TripItem[]) {
  const lines: string[] = [];
  const head = [`## ${dayName(day.date)} (${day.date}) — day ${index + 1} of ${total}`];
  if (day.leg) head.push(`· ${day.leg.name}${day.startsLeg ? " (first day here)" : ""}`);
  lines.push(head.join(" "));

  if (day.note?.title || day.note?.note) {
    lines.push(`Day note: ${[day.note.title, day.note.note].filter(Boolean).join(" — ")}`);
  }
  if (day.checkOut) {
    lines.push(`Check out: ${stayName(day.checkOut)} by ${day.checkOut.check_out_time?.slice(0, 5) ?? "11:00 (usual)"} [stay ${day.checkOut.id}]`);
  }
  if (day.checkIn) {
    lines.push(`Check in: ${stayName(day.checkIn)} from ${day.checkIn.check_in_time?.slice(0, 5) ?? "15:00 (usual)"} [stay ${day.checkIn.id}]`);
  }
  if (day.bed) {
    const bed = day.bed;
    const meals = [
      bed.has_breakfast ? `breakfast${bed.breakfast_time ? ` ${bed.breakfast_time.slice(0, 5)}` : ""}` : null,
      bed.has_dinner ? `dinner${bed.dinner_time ? ` ${bed.dinner_time.slice(0, 5)}` : ""}` : null,
    ].filter(Boolean);
    lines.push(
      `Bed tonight: ${stayName(bed)}${bed.address ? ` — ${bed.address}` : ""}${meals.length ? ` (${meals.join(", ")} included)` : ""} [stay ${bed.id}]`,
    );
  } else if (day.onPlane) {
    lines.push("Tonight: on the plane.");
  } else if (day.needsBed) {
    lines.push("Bed tonight: NOTHING BOOKED.");
  }
  if (day.cash > 0) lines.push(`Cash to carry (planned): ${yen(day.cash)}`);

  lines.push("");
  lines.push(day.entries.length ? "Plan:" : "Plan: nothing agreed for this day yet.");
  for (const entry of day.entries) lines.push(entryLine(entry));

  for (const list of day.checklists) {
    if (!list.items.length) continue;
    lines.push("", `Checklist — ${list.title}:`);
    for (const item of list.items) {
      lines.push(`- [${item.done ? "x" : " "}] ${item.label}${item.owner ? ` (${item.owner})` : ""} [check ${item.id}]`);
    }
  }
  if (day.warnings.length) {
    lines.push("", "Warnings:", ...day.warnings.map((w) => `- ${w}`));
  }
  if (drafts.length) {
    lines.push("", "Also on this day in the drafts (not agreed):");
    for (const item of drafts) lines.push(`${itemLine(item, false)} (${item.lane}'s lane)`);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type Result = { content: { type: "text"; text: string }[]; isError?: boolean };

const text = (value: string): Result => ({ content: [{ type: "text", text: value }] });
const failure = (value: string): Result => ({ content: [{ type: "text", text: value }], isError: true });

async function loadPlan() {
  const page = await getItineraryPage();
  if (!page.trip) return null;
  const days = planDays(page);
  const dates = itineraryDates(page);
  return { page, trip: page.trip, days, dates };
}

function inTrip(trip: Trip, date: string) {
  return date >= trip.starts_on && date <= trip.ends_on;
}

function refresh() {
  revalidatePath("/honeymoon", "layout");
}

async function nextPosition(lane: Lane, onDate: string | null) {
  const query = supabase
    .from("trip_items")
    .select("position")
    .eq("lane", lane)
    .order("position", { ascending: false })
    .limit(1);
  const { data } = await (onDate === null ? query.is("on_date", null) : query.eq("on_date", onDate));
  return (data?.[0]?.position ?? 0) + 1;
}

function blank(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

const httpUrl = z
  .string()
  .url()
  .refine((u) => /^https?:\/\//.test(u), "Must be an http(s) link.");

/** Drops what only the board's drawing code uses. */
function publicRow(row: Record<string, unknown>) {
  const { trip_id, position, cut_at, saved_by, vetoed_by, ...rest } = row;
  void trip_id; void position; void cut_at; void saved_by; void vetoed_by;
  return Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null && v !== "" && !(Array.isArray(v) && v.length === 0)));
}

/** Which table an id belongs to, on this trip. */
async function locate(tripId: string, id: string) {
  const tables = [
    ["card", "trip_items"],
    ["stay", "trip_stays"],
    ["ride", "trip_transit"],
    ["flight", "trip_flights"],
    ["doc", "trip_docs"],
    ["note", "trip_notes"],
    ["leg", "trip_legs"],
    ["check", "trip_checklist_items"],
  ] as const;
  const found = await Promise.all(
    tables.map(([, table]) =>
      supabase.from(table).select("*").eq("id", id).eq("trip_id", tripId).maybeSingle(),
    ),
  );
  for (let i = 0; i < tables.length; i++) {
    if (found[i].data) {
      return { kind: tables[i][0], row: found[i].data as Record<string, unknown> };
    }
  }
  return null;
}

/** The checklist key a stay, ride or flight's list is stored under. */
const LIST_PREFIX: Record<string, string> = { stay: "stay", ride: "transit", flight: "flight" };

/* ------------------------------------------------------------------ */
/* The server                                                          */
/* ------------------------------------------------------------------ */

export function honeymoonServer() {
  const server = new McpServer(
    { name: "honeymoon-planner", title: "Honeymoon planner", version: "1.0.0" },
    { instructions: INSTRUCTIONS },
  );

  const read = { readOnlyHint: true, openWorldHint: false } as const;
  const write = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const;

  server.registerTool(
    "day_plan",
    {
      title: "A day's plan",
      description:
        "Everything about one or more days of the trip, exactly as the Itinerary page shows it: where they wake up and sleep, check-in/out, the agreed cards in order with times, flights, train rides, unbooked hops, cash to carry, that day's checklists and warnings, plus ideas from the drafts dated that day. Defaults to today in Japan.",
      inputSchema: {
        date: z.string().regex(DATE).optional().describe("YYYY-MM-DD. Default: today in Japan."),
        days: z.number().int().min(1).max(7).optional().describe("How many days from that date. Default 1."),
      },
      annotations: read,
    },
    async ({ date, days = 1 }) => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      const start = date ?? tokyoToday();
      const out: string[] = [];
      if (!date) out.push(`Today in Japan is ${dayName(start)} (${start}).`);
      for (let i = 0; i < days; i++) {
        const target = addDays(start, i);
        const index = plan.dates.indexOf(target);
        const day = plan.days.find((d) => d.date === target);
        if (index === -1 || !day) {
          out.push(`## ${target}: outside the trip (${plan.trip.starts_on} to ${plan.trip.ends_on}).`);
          continue;
        }
        const drafts = plan.page.items.filter((it) => it.lane !== "decided" && it.on_date === target);
        out.push(describeDay(day, index, plan.dates.length, drafts));
      }
      return text(out.join("\n\n"));
    },
  );

  server.registerTool(
    "trip_overview",
    {
      title: "Trip overview",
      description:
        "The whole trip at a glance: dates and which day it is, the agreed route (cities and dates), where they sleep each night (and nights with no bed), every flight and ride, travel documents like rail passes, and the notebooks.",
      inputSchema: {},
      annotations: read,
    },
    async () => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      const { trip, page, days, dates } = plan;
      const today = tokyoToday();
      const out: string[] = [];
      const todayIndex = dates.indexOf(today);
      out.push(
        `# ${trip.name}: ${trip.starts_on} to ${trip.ends_on} (${dates.length} days). ` +
          (todayIndex >= 0 ? `Today (${today}, Japan) is day ${todayIndex + 1}.` : `Today in Japan is ${today}.`),
      );

      const legs = page.legs.filter((l) => l.lane === "decided");
      out.push("", "## Agreed route");
      if (!legs.length) out.push("- No route agreed yet.");
      for (const leg of legs) out.push(`- ${leg.starts_on} to ${leg.ends_on}: ${leg.name}${leg.note ? ` — ${oneLine(leg.note)}` : ""}`);

      out.push("", "## Nights");
      let run: { from: string; to: string; label: string } | null = null;
      const flush = () => {
        if (!run) return;
        out.push(`- ${run.from === run.to ? run.from : `${run.from} to ${run.to}`}: ${run.label}`);
      };
      for (const day of days.slice(0, -1)) {
        const label = day.bed
          ? `${stayName(day.bed)}${STATUS_WORD[day.bed.booking_status] ? ` (${STATUS_WORD[day.bed.booking_status]})` : ""} [stay ${day.bed.id}]`
          : day.onPlane
            ? "on the plane"
            : day.needsBed
              ? "NO BED BOOKED"
              : "—";
        if (run && run.label === label) run.to = day.date;
        else {
          flush();
          run = { from: day.date, to: day.date, label };
        }
      }
      flush();

      out.push("", "## Flights");
      if (!page.flights.length) out.push("- None.");
      for (const f of page.flights) out.push(flightLine(f, true, true));

      const rides = page.transit.filter((r) => r.lane === "decided");
      out.push("", "## Rides (agreed)");
      if (!rides.length) out.push("- None.");
      for (const r of rides) out.push(`${rideLine(r, true, true)} on ${r.departs_at.slice(0, 10)}`);

      if (page.docs.length) {
        out.push("", "## Documents and passes");
        for (const d of page.docs) {
          out.push(`- ${d.title} (${d.category})${d.confirmation ? ` conf ${d.confirmation}` : ""}${d.detail ? ` — ${oneLine(d.detail)}` : ""} [doc ${d.id}]`);
        }
      }

      const planned = days.filter((d) => d.planned).length;
      const cards = page.items.length;
      const piles = page.items.filter((i) => i.on_date === null).length;
      out.push("", `## Board`, `- ${planned} of ${days.length} days have agreed cards. ${cards} cards in all, ${piles} of them in piles (no date).`);
      return text(out.join("\n"));
    },
  );

  server.registerTool(
    "find_cards",
    {
      title: "Find cards",
      description:
        "Search the board's cards (things to do and ideas) in any lane, on a day or in the piles. Matches the words against the title, Japanese title, city, address and notes. Returns one line per card with its id.",
      inputSchema: {
        query: z.string().optional().describe("Words to look for. Omit to list everything matching the filters."),
        lane: z.enum(LANES).optional().describe("decided = the agreed plan; savea / aaron = their drafts."),
        date: z.string().regex(DATE).optional().describe("Only cards on this day."),
        pile: z.boolean().optional().describe("true = only undated ideas in the piles."),
        kind: z.enum(KINDS).optional(),
        must_do: z.boolean().optional(),
        limit: z.number().int().min(1).max(100).optional().describe("Default 40."),
      },
      annotations: read,
    },
    async ({ query, lane, date, pile, kind, must_do, limit = 40 }) => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      const words = (query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      const matches = plan.page.items.filter((item) => {
        if (lane && item.lane !== lane) return false;
        if (date && item.on_date !== date) return false;
        if (pile === true && item.on_date !== null) return false;
        if (pile === false && item.on_date === null) return false;
        if (kind && item.kind !== kind) return false;
        if (must_do !== undefined && item.must_do !== must_do) return false;
        const hay = [item.title, item.title_ja, item.city, item.address, item.notes].join(" ").toLowerCase();
        return words.every((w) => hay.includes(w));
      });
      matches.sort((a, b) =>
        a.lane.localeCompare(b.lane) || (a.on_date ?? "9999").localeCompare(b.on_date ?? "9999") || a.position - b.position,
      );
      if (!matches.length) return text("No cards match.");
      const lines = matches.slice(0, limit).map(
        (item) => `${itemLine(item, false)} (${item.lane}, ${item.on_date ?? "pile"})`,
      );
      if (matches.length > limit) lines.push(`…and ${matches.length - limit} more. Narrow the search or raise the limit.`);
      return text(`${matches.length} card${matches.length === 1 ? "" : "s"}:\n${lines.join("\n")}`);
    },
  );

  server.registerTool(
    "details",
    {
      title: "Details",
      description:
        "The full record behind any id from another tool: a card, stay (address, phone, confirmation, check-in, meals, onsen hours), ride, flight, document, note, leg or checklist item. Stays, rides and flights include their checklist and any confirmation PDFs (use paper_link to open one).",
      inputSchema: { id: z.string().regex(UUID).describe("An id from another tool's output.") },
      annotations: read,
    },
    async ({ id }) => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      const found = await locate(plan.trip.id, id);
      if (!found) return failure("Nothing on this trip has that id.");

      const out: Record<string, unknown> = { type: found.kind, ...publicRow(found.row) };

      const prefix = LIST_PREFIX[found.kind];
      if (prefix) {
        const key = `${prefix}:${id}`;
        const [checks, papers] = await Promise.all([
          supabase.from("trip_checklist_items").select("id, label, done, owner").eq("list", key).order("position"),
          supabase.from("trip_papers").select("id, name, uploaded_at").eq("owner", key).order("uploaded_at"),
        ]);
        if (checks.data?.length) out.checklist = checks.data;
        if (papers.data?.length) out.papers = papers.data;
      }
      if (found.kind === "note") {
        const { data } = await supabase.from("trip_notebooks").select("name").eq("id", String(found.row.notebook_id)).maybeSingle();
        if (data) out.notebook = data.name;
      }
      return text(JSON.stringify(out, null, 2));
    },
  );

  server.registerTool(
    "notes",
    {
      title: "Notes",
      description:
        "The trip's notebooks and the notes in them (title, day, last edited, opening words, id). Filter by notebook name or by words in the title or body. Use details with a note's id for the whole text.",
      inputSchema: {
        notebook: z.string().optional().describe("Notebook name, e.g. Savea, Aaron, Together."),
        query: z.string().optional(),
      },
      annotations: read,
    },
    async ({ notebook, query }) => {
      const page = await getNotesPage();
      if (!page.trip) return failure("There's no trip in the planner.");
      const books = new Map(page.notebooks.map((b) => [b.id, b]));
      const words = (query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      const wanted = notebook?.trim().toLowerCase();
      const notes = page.notes.filter((n) => {
        const book = books.get(n.notebook_id);
        if (wanted && book?.name.toLowerCase() !== wanted) return false;
        const hay = `${n.title} ${n.body}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      });
      const out = [
        "Notebooks: " + page.notebooks.map((b) => `${b.name}${b.owner ? ` (${b.owner}'s)` : " (shared)"} [notebook ${b.id}]`).join("; "),
        "",
        notes.length ? `${notes.length} note${notes.length === 1 ? "" : "s"}:` : "No notes match.",
        ...notes.map(
          (n) =>
            `- ${n.title || "(untitled)"} — ${books.get(n.notebook_id)?.name ?? "?"}${n.on_date ? `, about ${n.on_date}` : ""}, edited ${n.updated_at.slice(0, 10)} [note ${n.id}]\n  ${oneLine(n.body, 140) ?? "(empty)"}`,
        ),
      ];
      return text(out.join("\n"));
    },
  );

  server.registerTool(
    "paper_link",
    {
      title: "Open a confirmation PDF",
      description:
        "A link to one uploaded confirmation PDF (ids come from details on a stay, ride or flight). The link works for five minutes; give it to the user to tap rather than fetching it.",
      inputSchema: { id: z.string().regex(UUID) },
      annotations: read,
    },
    async ({ id }) => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      const { data } = await supabase.from("trip_papers").select("id, name").eq("id", id).eq("trip_id", plan.trip.id).maybeSingle();
      if (!data) return failure("No confirmation PDF on this trip has that id.");
      const url = await paperUrl(id);
      if (!url) return failure("The file couldn't be signed. Try again, or open it on the site.");
      return text(`${data.name}: ${url}\n(Expires in five minutes.)`);
    },
  );

  /* ---------------------------- writes ---------------------------- */

  const cardFields = {
    title_ja: z.string().max(200).optional(),
    start_time: z.string().regex(TIME).optional().describe("HH:MM, Japan time. Omit for a loose card."),
    duration_min: z.number().int().min(5).max(24 * 60).optional(),
    kind: z.enum(KINDS).optional().describe("Default unsorted."),
    booking_status: z.enum(STATUSES).optional().describe("idea (default), to_book, booked, in_hand."),
    booking_ref: z.string().max(200).optional(),
    booking_url: httpUrl.optional(),
    city: z.string().max(120).optional(),
    address: z.string().max(300).optional(),
    map_url: httpUrl.optional(),
    url: httpUrl.optional(),
    must_do: z.boolean().optional(),
    cost_yen: z.number().int().min(0).optional().describe("Price in whole yen. 0 means free."),
  };

  server.registerTool(
    "add_card",
    {
      title: "Add a card",
      description:
        "Add a thing to do or an idea to the board. With no date it goes in that lane's pile. Put ideas in the person's own lane (savea or aaron); use decided only for something they've both agreed to.",
      inputSchema: {
        title: z.string().min(1).max(200),
        lane: z.enum(LANES),
        date: z.string().regex(DATE).optional().describe("YYYY-MM-DD inside the trip. Omit for the pile."),
        notes: z.string().max(5000).optional(),
        added_by: z.enum(PLANNERS).optional().describe("Who thought of it. Default: the lane's owner, or aaron for decided."),
        ...cardFields,
      },
      annotations: write,
    },
    async (input) => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      if (input.date && !inTrip(plan.trip, input.date)) {
        return failure(`${input.date} is outside the trip (${plan.trip.starts_on} to ${plan.trip.ends_on}).`);
      }
      const onDate = input.date ?? null;
      const addedBy: Planner = input.added_by ?? (input.lane === "decided" ? "aaron" : input.lane);
      const { data, error } = await supabase
        .from("trip_items")
        .insert({
          trip_id: plan.trip.id,
          title: input.title.trim(),
          lane: input.lane,
          on_date: onDate,
          start_time: onDate ? (input.start_time ?? null) : null,
          duration_min: input.duration_min ?? null,
          kind: input.kind ?? "unsorted",
          title_ja: blank(input.title_ja),
          booking_status: input.booking_status ?? "idea",
          booking_ref: blank(input.booking_ref),
          booking_url: input.booking_url ?? null,
          city: blank(input.city),
          address: blank(input.address),
          map_url: input.map_url ?? null,
          url: input.url ?? null,
          notes: blank(input.notes),
          must_do: input.must_do ?? false,
          cost_amount: input.cost_yen ?? null,
          cost_currency: "JPY",
          added_by: addedBy,
          // Every NOT NULL column with a default, spelled out: PostgREST sends
          // NULL for an omitted one rather than falling back (CLAUDE.md).
          pinned: false,
          closed_days: [],
          position: await nextPosition(input.lane, onDate),
        })
        .select()
        .single();
      if (error || !data) return failure(`Couldn't add it: ${error?.message ?? "no row came back"}.`);
      refresh();
      return text(`Added to ${input.lane}'s ${onDate ? `day ${onDate}` : "pile"}:\n${itemLine(data)}`);
    },
  );

  server.registerTool(
    "update_card",
    {
      title: "Change a card",
      description:
        "Change one card: move it to another day or lane (date null sends it back to the pile), set or clear its time, mark it booked, add a booking reference, or edit its notes. Only the fields given change. Prefer append_note over notes so nothing already written is lost.",
      inputSchema: {
        ...cardFields,
        id: z.string().regex(UUID),
        title: z.string().min(1).max(200).optional(),
        lane: z.enum(LANES).optional(),
        date: z.string().regex(DATE).nullable().optional().describe("A day inside the trip, or null for the pile."),
        start_time: z.string().regex(TIME).nullable().optional().describe("HH:MM, or null to make it loose."),
        notes: z.string().max(5000).nullable().optional().describe("REPLACES the notes."),
        append_note: z.string().max(5000).optional().describe("Added on a new line after the existing notes."),
      },
      annotations: write,
    },
    async ({ id, append_note, date, start_time, cost_yen, ...fields }) => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      const card = plan.page.items.find((i) => i.id === id);
      if (!card) return failure("No card on this trip has that id.");
      if (date && !inTrip(plan.trip, date)) {
        return failure(`${date} is outside the trip (${plan.trip.starts_on} to ${plan.trip.ends_on}).`);
      }

      const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
      for (const [key, value] of Object.entries(fields)) {
        if (value === undefined) continue;
        update[key] = typeof value === "string" ? blank(value) : value;
      }
      if (fields.title !== undefined) update.title = fields.title.trim();
      if (cost_yen !== undefined) {
        update.cost_amount = cost_yen;
        update.cost_currency = "JPY";
      }
      if (fields.kind !== undefined) {
        // As the form does: only a blockout of the matching sort keeps a link.
        if (fields.kind !== "rest") update.linked_stay_id = null;
        if (fields.kind !== "travel") update.linked_transit_id = null;
      }
      if (append_note?.trim()) {
        update.notes = [card.notes?.trim(), append_note.trim()].filter(Boolean).join("\n\n");
      }

      const lane = (fields.lane ?? card.lane) as Lane;
      const onDate = date === undefined ? card.on_date : date;
      if (start_time !== undefined) update.start_time = start_time;
      if (onDate === null) update.start_time = null;
      if (date !== undefined) update.on_date = date;
      if (lane !== card.lane || onDate !== card.on_date) {
        update.position = await nextPosition(lane, onDate);
      }

      const { data, error } = await supabase
        .from("trip_items")
        .update(update)
        .eq("id", id)
        .eq("trip_id", plan.trip.id)
        .select()
        .single();
      if (error || !data) return failure(`Couldn't change it: ${error?.message ?? "no row came back"}.`);
      refresh();
      return text(`Updated (${data.lane}, ${data.on_date ?? "pile"}):\n${itemLine(data)}`);
    },
  );

  server.registerTool(
    "write_note",
    {
      title: "Write a note",
      description:
        "Start a new note in a notebook (Savea, Aaron, Together, …). Markdown. Optionally tie it to a day.",
      inputSchema: {
        notebook: z.string().min(1).describe("Notebook name or id."),
        title: z.string().max(200),
        body: z.string().max(20000),
        date: z.string().regex(DATE).optional(),
      },
      annotations: write,
    },
    async ({ notebook, title, body, date }) => {
      const page = await getNotesPage();
      if (!page.trip) return failure("There's no trip in the planner.");
      const wanted = notebook.trim().toLowerCase();
      const book = page.notebooks.find((b) => b.id === notebook || b.name.toLowerCase() === wanted);
      if (!book) {
        return failure(`No notebook called "${notebook}". There are: ${page.notebooks.map((b) => b.name).join(", ")}.`);
      }
      if (date && !inTrip(page.trip, date)) return failure(`${date} is outside the trip.`);
      const { data, error } = await supabase
        .from("trip_notes")
        .insert({
          trip_id: page.trip.id,
          notebook_id: book.id,
          title: title.trim(),
          body,
          on_date: date ?? null,
          updated_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (error || !data) return failure(`Couldn't save it: ${error?.message ?? "no row came back"}.`);
      refresh();
      return text(`Saved "${title.trim() || "(untitled)"}" in ${book.name} [note ${data.id}].`);
    },
  );

  server.registerTool(
    "append_to_note",
    {
      title: "Add to a note",
      description: "Add text to the end of an existing note, keeping everything already in it.",
      inputSchema: { id: z.string().regex(UUID), text: z.string().min(1).max(20000) },
      annotations: write,
    },
    async ({ id, text: addition }) => {
      const page = await getNotesPage();
      if (!page.trip) return failure("There's no trip in the planner.");
      const { data: note } = await supabase
        .from("trip_notes")
        .select("id, title, body")
        .eq("id", id)
        .eq("trip_id", page.trip.id)
        .maybeSingle();
      if (!note) return failure("No note on this trip has that id.");
      const { error } = await supabase
        .from("trip_notes")
        .update({
          body: note.body.trim() ? `${note.body.trimEnd()}\n\n${addition}` : addition,
          // A window with this note open sees the new updated_at on its next
          // save and keeps both versions rather than overwriting (saveNote).
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) return failure(`Couldn't save it: ${error.message}.`);
      refresh();
      return text(`Added to "${note.title || "(untitled)"}".`);
    },
  );

  server.registerTool(
    "set_checklist_item",
    {
      title: "Tick a checklist item",
      description: "Tick or untick one checklist item (ids from day_plan or details).",
      inputSchema: { id: z.string().regex(UUID), done: z.boolean() },
      annotations: { ...write, idempotentHint: true },
    },
    async ({ id, done }) => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      const { data, error } = await supabase
        .from("trip_checklist_items")
        .update({ done, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("trip_id", plan.trip.id)
        .select("label")
        .maybeSingle();
      if (error) return failure(`Couldn't change it: ${error.message}.`);
      if (!data) return failure("No checklist item on this trip has that id.");
      refresh();
      return text(`${done ? "Ticked" : "Unticked"}: ${data.label}`);
    },
  );

  server.registerTool(
    "add_checklist_items",
    {
      title: "Add to a checklist",
      description: "Add items to the checklist of a stay, ride or flight (its id from day_plan or details).",
      inputSchema: {
        for_id: z.string().regex(UUID).describe("The stay, ride or flight the list belongs to."),
        labels: z.array(z.string().min(1).max(200)).min(1).max(20),
        owner: z.enum(PLANNERS).optional().describe("Who's got it. Omit for nobody yet."),
      },
      annotations: write,
    },
    async ({ for_id, labels, owner }) => {
      const plan = await loadPlan();
      if (!plan) return failure("There's no trip in the planner.");
      const found = await locate(plan.trip.id, for_id);
      const prefix = found ? LIST_PREFIX[found.kind] : undefined;
      if (!found || !prefix) return failure("That id isn't a stay, ride or flight on this trip.");
      const list = `${prefix}:${for_id}`;
      const { data: last } = await supabase
        .from("trip_checklist_items")
        .select("position")
        .eq("list", list)
        .order("position", { ascending: false })
        .limit(1);
      const start = (last?.[0]?.position ?? 0) + 1;
      const { error } = await supabase.from("trip_checklist_items").insert(
        labels.map((label, i) => ({
          trip_id: plan.trip.id,
          list,
          label: label.trim(),
          owner: owner ?? null,
          done: false,
          position: start + i,
        })),
      );
      if (error) return failure(`Couldn't add them: ${error.message}.`);
      refresh();
      return text(`Added ${labels.length} item${labels.length === 1 ? "" : "s"} to the ${found.kind}'s checklist.`);
    },
  );

  return server;
}
