/**
 * The comments beside the livestream: what a browser gets, and the limits
 * the form and the server both hold it to.
 */

export const NAME_MAX = 40;
export const BODY_MAX = 280;

export type ChatComment = { id: string; name: string; body: string };

/** `canHide` is for hosts and the helpers' code: the link is public. */
export type Chat = { comments: ChatComment[]; canHide: boolean };

/** One line of plain text: trimmed, and any run of spaces or newlines made one space. */
export function tidy(text: string) {
  return text.replace(/\s+/g, " ").trim();
}
