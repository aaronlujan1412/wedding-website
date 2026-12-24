import "server-only";

import { createSigner, fromBase64Url, toBase64Url } from "./hmac";

/**
 * OAuth for the honeymoon connector (`app/api/mcp`), the way claude.ai and
 * the Claude phone app want it: dynamic client registration, an authorize
 * page, PKCE, and a token endpoint.
 *
 * Why OAuth at all: a custom connector in claude.ai is reached by Anthropic's
 * servers, not the phone, so the endpoint is on the public internet and has
 * to answer "who is this" itself. claude.ai offers OAuth or nothing; a secret
 * in the URL would sit in every log line that prints the path.
 *
 * Everything here is STATELESS, the same as the host cookie it stands in for:
 * a client id, a code, an access token and a refresh token are each a JSON
 * payload plus an HMAC, and none of them has a row anywhere. That matches the
 * honeymoon's own posture — one shared passphrase, nobody in particular to
 * revoke — and keeps a migration out of a change made mid-trip. What it costs:
 *
 * - **Revocation is all-or-nothing.** Rotating `MCP_OAUTH_SECRET` signs every
 *   connector out at once; there is no per-phone revoke.
 * - **A code can be replayed inside its five minutes.** PKCE is what makes
 *   that harmless: a code is useless without the verifier, which never leaves
 *   the client that started the flow.
 * - **An old refresh token keeps working until it expires**, since nothing
 *   records that it was swapped for a new one.
 *
 * Its own secret, not `ADMIN_SESSION_SECRET`: `lib/hmac.ts` keeps signers
 * apart because their blast radii differ, and a token that reaches the planner
 * through an API must never be confusable with the cookie that opens every
 * host page. Every payload is also signed under a `mcp:<kind>:` prefix, so a
 * client id can never be presented as a token or a code as either.
 */

const signer = createSigner("MCP_OAUTH_SECRET");

/** Seconds. */
export const CODE_TTL = 5 * 60;
export const ACCESS_TTL = 60 * 60;
/** A refresh token's own life. Each refresh issues a fresh one. */
export const REFRESH_TTL = 60 * 60 * 24 * 30;
/**
 * However often it refreshes, a connector has to see the passphrase again
 * this long after it last did. Long enough to outlast a three-week trip
 * without a sign-in from a hotel lobby; short enough that a forgotten
 * connection dies on its own.
 */
export const GRANT_MAX_AGE = 60 * 60 * 24 * 60;

export const SCOPE = "honeymoon";

type Kind = "client" | "code" | "access" | "refresh";

const encoder = new TextEncoder();

async function seal(kind: Kind, payload: object): Promise<string> {
  const bytes = encoder.encode(JSON.stringify(payload));
  // Sliced to the view: a Uint8Array's buffer is not promised to be its size.
  const body = toBase64Url(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  );
  const signature = await signer.sign(`mcp:${kind}:${body}`);
  return `${body}.${signature}`;
}

async function open<T>(kind: Kind, token: string | null | undefined): Promise<T | null> {
  if (!token) return null;
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;
  if (!(await signer.verify(`mcp:${kind}:${body}`, signature))) return null;
  try {
    return JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as T;
  } catch {
    return null;
  }
}

const now = () => Math.floor(Date.now() / 1000);

/** A short, stable fingerprint of a client id, so tokens need not carry all of it. */
async function clientTag(clientId: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(clientId));
  return toBase64Url(digest).slice(0, 22);
}

/* ------------------------------------------------------------------ */
/* Redirect URIs                                                       */
/* ------------------------------------------------------------------ */

/**
 * Where a code may be sent. This is the guard that matters most after the
 * passphrase: registration is open to anyone (that is what dynamic client
 * registration is), so without it someone could register a client pointing at
 * their own server and send Aaron a link to approve it. Limited to Claude's
 * own callback hosts, plus loopback for Claude Code and the MCP Inspector,
 * which listen on a local port.
 */
export function allowedRedirect(uri: string): boolean {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.username || url.password || url.hash) return false;
  if (url.protocol === "https:") {
    return url.hostname === "claude.ai" || url.hostname === "claude.com";
  }
  if (url.protocol === "http:") {
    return url.hostname === "localhost" || url.hostname === "127.0.0.1";
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Clients                                                             */
/* ------------------------------------------------------------------ */

export type Client = {
  /** Redirect URIs, exactly as registered. */
  r: string[];
  /** Display name, shown on the consent page. */
  n: string;
  /** Whether it registered for a client secret. */
  s: boolean;
  t: number;
};

export async function registerClient(input: {
  redirectUris: string[];
  name: string;
  wantsSecret: boolean;
}) {
  const client: Client = {
    r: input.redirectUris,
    n: input.name.slice(0, 80),
    s: input.wantsSecret,
    t: now(),
  };
  const clientId = await seal("client", client);
  return {
    clientId,
    issuedAt: client.t,
    // Derived, never stored: the same id always yields the same secret.
    clientSecret: client.s ? await signer.sign(`mcp:secret:${clientId}`) : null,
  };
}

export async function readClient(clientId: string | null | undefined) {
  return open<Client>("client", clientId);
}

/**
 * A secret is optional — every client is public and proves itself with PKCE —
 * but one that IS presented has to be the right one.
 */
export async function secretMatches(clientId: string, secret: string | null) {
  if (!secret) return true;
  return signer.verify(`mcp:secret:${clientId}`, secret);
}

/* ------------------------------------------------------------------ */
/* The authorize request                                               */
/* ------------------------------------------------------------------ */

export type AuthorizeRequest = {
  clientId: string;
  client: Client;
  redirectUri: string;
  state: string | null;
  codeChallenge: string;
  resource: string | null;
};

/**
 * Checks an authorize request, for the page that shows it and again for the
 * action that approves it — the action never trusts what the page rendered.
 *
 * `redirect: false` means the request is too broken to send anyone back with:
 * an unknown client or a redirect URI it didn't register. Those are shown on
 * the page and never redirected, or the authorize endpoint becomes an open
 * redirect.
 */
export async function checkAuthorize(params: {
  get(name: string): string | null;
}): Promise<
  | { ok: true; request: AuthorizeRequest }
  | { ok: false; redirect: false; message: string }
  | { ok: false; redirect: string; message: string }
> {
  const clientId = params.get("client_id");
  const client = await readClient(clientId);
  if (!clientId || !client) {
    return {
      ok: false,
      redirect: false,
      message: "This connection request names an app this site doesn't know. Start again from Claude.",
    };
  }

  const redirectUri = params.get("redirect_uri") ?? (client.r.length === 1 ? client.r[0] : null);
  if (!redirectUri || !client.r.includes(redirectUri) || !allowedRedirect(redirectUri)) {
    return {
      ok: false,
      redirect: false,
      message: "This connection request would send you somewhere it didn't register. Start again from Claude.",
    };
  }

  const state = params.get("state");
  const back = (error: string, description: string) => {
    const url = new URL(redirectUri);
    url.searchParams.set("error", error);
    url.searchParams.set("error_description", description);
    if (state) url.searchParams.set("state", state);
    return { ok: false as const, redirect: url.toString(), message: description };
  };

  if (params.get("response_type") !== "code") {
    return back("unsupported_response_type", "Only response_type=code is supported.");
  }
  const codeChallenge = params.get("code_challenge");
  if (!codeChallenge || params.get("code_challenge_method") !== "S256") {
    return back("invalid_request", "PKCE with S256 is required.");
  }

  return {
    ok: true,
    request: {
      clientId,
      client,
      redirectUri,
      state,
      codeChallenge,
      resource: params.get("resource"),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Codes and tokens                                                    */
/* ------------------------------------------------------------------ */

type Code = {
  c: string;
  r: string;
  ch: string;
  e: number;
  /** When the passphrase (or host cookie) was last seen: the grant's age. */
  a: number;
};

type Token = { c: string; e: number; a: number };

export async function issueCode(request: AuthorizeRequest) {
  const code: Code = {
    c: await clientTag(request.clientId),
    r: request.redirectUri,
    ch: request.codeChallenge,
    e: now() + CODE_TTL,
    a: now(),
  };
  return seal("code", code);
}

async function issueTokens(clientId: string, authorisedAt: number) {
  const c = await clientTag(clientId);
  const t = now();
  return {
    access_token: await seal("access", { c, e: t + ACCESS_TTL, a: authorisedAt } satisfies Token),
    token_type: "Bearer",
    expires_in: ACCESS_TTL,
    refresh_token: await seal("refresh", {
      c,
      e: Math.min(t + REFRESH_TTL, authorisedAt + GRANT_MAX_AGE),
      a: authorisedAt,
    } satisfies Token),
    scope: SCOPE,
  };
}

async function challengeOf(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(verifier));
  return toBase64Url(digest);
}

export type Grant =
  | { ok: true; tokens: Awaited<ReturnType<typeof issueTokens>> }
  | { ok: false; error: string; description: string };

export async function exchangeCode(input: {
  code: string | null;
  clientId: string | null;
  redirectUri: string | null;
  verifier: string | null;
}): Promise<Grant> {
  const fail = (description: string): Grant => ({ ok: false, error: "invalid_grant", description });

  const code = await open<Code>("code", input.code);
  if (!code || code.e < now()) return fail("That code is unknown or has expired.");
  if (!input.clientId || code.c !== (await clientTag(input.clientId))) {
    return fail("That code was issued to a different client.");
  }
  if (input.redirectUri && input.redirectUri !== code.r) {
    return fail("redirect_uri doesn't match the one the code was issued for.");
  }
  if (!input.verifier || (await challengeOf(input.verifier)) !== code.ch) {
    return fail("code_verifier doesn't match.");
  }
  return { ok: true, tokens: await issueTokens(input.clientId, code.a) };
}

export async function refreshGrant(input: {
  refreshToken: string | null;
  clientId: string | null;
}): Promise<Grant> {
  const token = await open<Token>("refresh", input.refreshToken);
  if (!token || token.e < now() || token.a + GRANT_MAX_AGE < now()) {
    return { ok: false, error: "invalid_grant", description: "Sign in again." };
  }
  // A public client must name itself on refresh; RFC 6749 §6.
  if (!input.clientId || token.c !== (await clientTag(input.clientId))) {
    return { ok: false, error: "invalid_grant", description: "That refresh token belongs to a different client." };
  }
  return { ok: true, tokens: await issueTokens(input.clientId, token.a) };
}

/** Whether a request carries a live access token. */
export async function bearerIsValid(request: Request): Promise<"ok" | "missing" | "invalid"> {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return "missing";
  const token = await open<Token>("access", header.slice(7).trim());
  if (!token || token.e < now() || token.a + GRANT_MAX_AGE < now()) return "invalid";
  return "ok";
}

/* ------------------------------------------------------------------ */
/* Metadata                                                            */
/* ------------------------------------------------------------------ */

/**
 * The public origin, from the request. Behind Vercel `request.url` is the
 * host the client actually used, which is what has to match: an issuer of
 * https://www.hallelujan.com handed to a client that started at
 * https://hallelujan.com fails the metadata check.
 */
export function originOf(request: Request): string {
  return new URL(request.url).origin;
}

export const MCP_PATH = "/api/mcp";

export function resourceMetadataUrl(origin: string) {
  return `${origin}/.well-known/oauth-protected-resource${MCP_PATH}`;
}

/** For the metadata, register and token routes: no cookies, so `*` is safe. */
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version",
};
