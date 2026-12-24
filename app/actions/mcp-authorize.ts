"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { HOST_COOKIE, isValidSessionToken } from "@/lib/admin-session";
import { checkLoginLimit, recordLoginFailure } from "@/lib/login-limit";
import { checkAuthorize, issueCode } from "@/lib/mcp-oauth";
import { passcodeMatches } from "@/lib/passcode";

export type ApproveState = { error: string | null };

/**
 * The "Allow" on `/oauth/authorize`: lets a Claude connector into the
 * honeymoon planner.
 *
 * Like every server action this is a public POST endpoint, so it re-checks
 * the whole authorize request from the form rather than trusting what the
 * page rendered, and it asks for the hosts' passphrase unless the browser
 * already holds a host session. The passphrase is throttled here, failing
 * closed (`login-limit.ts`): this form hands out a token that works from
 * anywhere, which the /hosts form doesn't.
 */
export async function approveConnector(
  _previous: ApproveState,
  formData: FormData,
): Promise<ApproveState> {
  const params = new URLSearchParams();
  for (const name of [
    "client_id",
    "redirect_uri",
    "response_type",
    "state",
    "code_challenge",
    "code_challenge_method",
    "resource",
  ]) {
    const value = formData.get(name);
    if (typeof value === "string" && value) params.set(name, value);
  }

  const checked = await checkAuthorize(params);
  if (!checked.ok) {
    if (checked.redirect) redirect(checked.redirect);
    return { error: checked.message };
  }

  const store = await cookies();
  const signedIn = await isValidSessionToken(store.get(HOST_COOKIE)?.value);

  if (!signedIn) {
    const expected = process.env.RSVP_ADMIN_PASSCODE;
    if (!expected) {
      return { error: "The host passphrase isn't configured on the server." };
    }
    const limit = await checkLoginLimit();
    if (!limit.ok) {
      return {
        error: `Too many tries. Wait ${limit.retryAfterMinutes} minute${limit.retryAfterMinutes === 1 ? "" : "s"} and try again.`,
      };
    }
    const passcode = String(formData.get("passcode") ?? "");
    if (!passcode || !passcodeMatches(passcode, expected)) {
      await recordLoginFailure(limit.caller);
      return { error: "That passphrase doesn't match. Try again." };
    }
  }

  const back = new URL(checked.request.redirectUri);
  back.searchParams.set("code", await issueCode(checked.request));
  if (checked.request.state) back.searchParams.set("state", checked.request.state);
  redirect(back.toString());
}
