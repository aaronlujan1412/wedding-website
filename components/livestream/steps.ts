import type { Line } from "@/components/schedule/schedule";

/** How the coordinator runs the stream, under the desk on her helper page. */
export const streamSteps: Line[] = [
  "Before 3:15: the Pocket 3 on its tripod, framed on the aisle and the tree, and plugged into the laptop by USB (pick Webcam on its screen if it asks). The laptop stays on its charger with the lid open: a closed lid puts it to sleep and ends the stream",
  "Open OBS. The picture should show the aisle, and the audio meter should move when someone talks. Click Start Streaming and leave it running: guests see whatever it sends from that moment, so start it once. Within a minute this page says Live and the preview shows the aisle",
  "If the preview says the stream will be right back, the laptop has lost the internet. OBS keeps trying on its own, and Mux waits ten minutes for it, carrying on as the same stream",
  "The comments are at the bottom of this page. Tap Hide beside one that shouldn’t be there. If strangers start spamming, tap Turn off under Guest comments: every comment leaves guests’ screens at once, and nothing is deleted. Turn back on whenever you like",
  "After the ceremony: click Stop Streaming in OBS first, then tap End broadcast here, so guests get the replay straight away",
];
