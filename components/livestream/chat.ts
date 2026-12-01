/**
 * The comments beside the livestream: what a browser gets, the limits the
 * form and the server both hold it to, and where a comment sits in time.
 */

export const NAME_MAX = 40;
export const BODY_MAX = 280;

/**
 * How far behind the ceremony a viewer usually is, for a comment whose
 * player couldn't say what it was showing. Mux's standard latency.
 */
export const TYPICAL_DELAY_MS = 25_000;

export type ChatComment = {
  id: string;
  name: string;
  body: string;
  /** When it was sent, in milliseconds. */
  at: number;
  /** The clock time of what they were watching when they sent it. */
  seen: number;
};

export type Chat = {
  comments: ChatComment[];
  /** Hosts and the helpers' code: hide a comment, turn them all off. */
  canHide: boolean;
  /** Turned off: guests get no comments and can't post. */
  closed: boolean;
};

/** One line of plain text: trimmed, and any run of spaces or newlines made one space. */
export function tidy(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Seconds into the replay where a comment belongs, or null when it's
 * outside the video (sent after the stream ended, say).
 */
export function videoSeconds(
  comment: ChatComment,
  startedAt: number,
  duration: number | null,
) {
  const seconds = (comment.seen - startedAt) / 1000;
  if (seconds < 0 || (duration !== null && seconds > duration)) return null;
  return seconds;
}

/** "12:34", or "1:02:03" past the hour. */
export function videoTime(seconds: number) {
  const whole = Math.floor(seconds);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

const MOUNTAIN = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Denver",
});

/**
 * "4:22 PM", in the lodge's time. Built from parts rather than `format()`,
 * which puts a narrow no-break space before PM in some engines and not
 * others: the server's text has to match the browser's.
 */
export function mountainTime(ms: number) {
  const part = (type: string) =>
    MOUNTAIN.formatToParts(ms).find((p) => p.type === type)?.value ?? "";
  return `${part("hour")}:${part("minute")} ${part("dayPeriod")}`;
}
