#!/usr/bin/env node
/**
 * The ceremony's Mux live stream: makes it, once, and says how it's doing.
 *
 *   node --env-file=.env.local scripts/mux-setup.mjs            # how it's doing
 *   node --env-file=.env.local scripts/mux-setup.mjs --create   # make it (once)
 *   node --env-file=.env.local scripts/mux-setup.mjs --key      # OBS's server and stream key
 *   node --env-file=.env.local scripts/mux-setup.mjs --youtube  # set or replace the YouTube copy
 *
 * Needs MUX_TOKEN_ID and MUX_TOKEN_SECRET (an access token with Mux Video
 * read and write). Everything but --create also needs MUX_LIVE_STREAM_ID,
 * which --create prints.
 *
 * The stream key and YouTube's key are each a password to broadcast as the
 * wedding. Keys are typed at a prompt rather than passed as arguments, which
 * shell history would keep, and the stream key is printed only by --create
 * and --key.
 */

import { createInterface } from "node:readline/promises";

const API = "https://api.mux.com/video/v1";

/** Where the camera sends. Mux listens on 5222, not RTMP's usual 1935. */
const INGEST = "rtmp://global-live.mux.com:5222/app";
const INGEST_TLS = "rtmps://global-live.mux.com:443/app";

const YOUTUBE_INGEST = "rtmp://a.rtmp.youtube.com/live2";

/**
 * Set at creation and only then: Mux adds a copy only while the stream is
 * idle, so the YouTube copy goes on now, not once someone notices it's
 * missing mid-ceremony.
 */
const SETTINGS = {
  playback_policies: ["public"],
  // The recording gets a public playback ID of its own: the replay. Live
  // needs plus or premium quality, and a new account defaults to basic.
  new_asset_settings: { playback_policies: ["public"], video_quality: "plus" },
  latency_mode: "standard",
  // Venue Wi-Fi drops. For ten minutes Mux holds the stream open, shows a
  // "be right back" slate, and lets the camera carry on where it left off:
  // same stream, same recording. The default is a minute, after which the
  // stream ends and a reconnect starts a new one.
  reconnect_window: 600,
  use_slate_for_standard_latency: true,
  // Mux's own default, said out loud: twelve hours, then it cuts off.
  max_continuous_duration: 43200,
  passthrough: "wedding-ceremony",
  meta: { title: "Savea and Aaron’s ceremony" },
};

const { MUX_TOKEN_ID, MUX_TOKEN_SECRET, MUX_LIVE_STREAM_ID } = process.env;

if (!MUX_TOKEN_ID || !MUX_TOKEN_SECRET) {
  console.error(
    "MUX_TOKEN_ID and MUX_TOKEN_SECRET aren't set. Add them to the env file " +
      "and pass it: node --env-file=.env.local scripts/mux-setup.mjs",
  );
  process.exit(1);
}

const auth = Buffer.from(`${MUX_TOKEN_ID}:${MUX_TOKEN_SECRET}`).toString("base64");

async function mux(path, init = {}) {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Mux answered ${response.status} to ${init.method ?? "GET"} ${path}: ${body}`);
  }
  return body ? JSON.parse(body).data : null;
}

async function ask(question) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await prompt.question(question)).trim();
  } finally {
    prompt.close();
  }
}

function streamId() {
  if (!MUX_LIVE_STREAM_ID) {
    console.error("MUX_LIVE_STREAM_ID isn't set. Make the stream with --create first.");
    process.exit(1);
  }
  return MUX_LIVE_STREAM_ID;
}

const youtubeCopy = (streamKey) => ({
  url: YOUTUBE_INGEST,
  stream_key: streamKey,
  // The name the coordinator's page shows it under.
  passthrough: "YouTube",
});

function printIngest(stream) {
  console.log(`For OBS (Settings > Stream > Custom). The key is a password to
broadcast as the wedding, so it goes nowhere else:

  Server:     ${INGEST_TLS}
  Stream Key: ${stream.stream_key}

If the encrypted server won't connect, the plain one is ${INGEST}
`);
}

async function create() {
  if (MUX_LIVE_STREAM_ID) {
    console.error(
      `MUX_LIVE_STREAM_ID is already set (${MUX_LIVE_STREAM_ID}). One ceremony, one ` +
        "stream: delete that one in the Mux dashboard and unset it before making another.",
    );
    process.exit(1);
  }

  const youtubeKey = await ask(
    "YouTube stream key (YouTube Studio > Create > Go live > Stream), or Enter to skip: ",
  );
  const stream = await mux("/live-streams", {
    method: "POST",
    body: JSON.stringify({
      ...SETTINGS,
      simulcast_targets: youtubeKey ? [youtubeCopy(youtubeKey)] : [],
    }),
  });

  console.log(`
Made it. Add this to .env.local, .env.remote and the Vercel project:

  MUX_LIVE_STREAM_ID=${stream.id}
`);
  printIngest(stream);
  if (!youtubeKey) console.log("No YouTube copy yet: add one with --youtube.");
}

async function youtube() {
  const id = streamId();
  const stream = await mux(`/live-streams/${id}`);
  if (stream.status !== "idle") {
    console.error(
      `The stream is ${stream.status}. Mux only changes copies while it's idle, ` +
        "so stop the camera first.",
    );
    process.exit(1);
  }

  const key = await ask("YouTube stream key: ");
  if (!key) return console.log("Nothing changed.");

  for (const target of stream.simulcast_targets ?? []) {
    if (target.passthrough === "YouTube") {
      await mux(`/live-streams/${id}/simulcast-targets/${target.id}`, { method: "DELETE" });
    }
  }
  await mux(`/live-streams/${id}/simulcast-targets`, {
    method: "POST",
    body: JSON.stringify(youtubeCopy(key)),
  });
  console.log("YouTube copy set. It starts with the next broadcast.");
}

async function status() {
  const stream = await mux(`/live-streams/${streamId()}`);
  const playbackId = stream.playback_ids?.find((p) => p.policy === "public")?.id;
  const copies = stream.simulcast_targets ?? [];

  console.log(`Stream ${stream.id}: ${stream.status}
  Public playback ID: ${playbackId ?? "none (the site can't play it!)"}
  Reconnect window: ${stream.reconnect_window}s, latency: ${stream.latency_mode}
  Recordings: ${stream.recent_asset_ids?.length ?? 0}`);
  if (copies.length === 0) console.log("  No YouTube copy: add one with --youtube.");
  for (const copy of copies) {
    console.log(`  Copy to ${copy.passthrough ?? copy.url}: ${copy.status}`);
  }
}

const commands = {
  "--status": status,
  "--create": create,
  "--key": async () => printIngest(await mux(`/live-streams/${streamId()}`)),
  "--youtube": youtube,
};

const command = commands[process.argv[2] ?? "--status"];
if (!command) {
  console.error(`Usage: scripts/mux-setup.mjs [${Object.keys(commands).join(" | ")}]`);
  process.exit(1);
}

try {
  await command();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
