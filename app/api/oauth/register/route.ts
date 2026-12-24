import { CORS, allowedRedirect, registerClient } from "@/lib/mcp-oauth";

/**
 * RFC 7591 dynamic client registration. Open by design — Claude registers
 * itself the first time a connector is added — so it guards the one thing
 * that matters here: a client may only register redirect URIs that lead back
 * to Claude (or loopback). The client id it hands back is the registration,
 * signed; nothing is stored.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return error("invalid_client_metadata", "The body must be JSON.");
  }

  const uris = body.redirect_uris;
  if (
    !Array.isArray(uris) ||
    uris.length === 0 ||
    uris.length > 5 ||
    !uris.every((u) => typeof u === "string")
  ) {
    return error("invalid_redirect_uri", "redirect_uris must list one to five URIs.");
  }
  const refused = uris.find((u) => !allowedRedirect(u));
  if (refused) {
    return error(
      "invalid_redirect_uri",
      `${refused} isn't somewhere this server will send a code. Only Claude's own callbacks and loopback are accepted.`,
    );
  }

  const method =
    typeof body.token_endpoint_auth_method === "string"
      ? body.token_endpoint_auth_method
      : "none";
  if (!["none", "client_secret_post", "client_secret_basic"].includes(method)) {
    return error("invalid_client_metadata", `token_endpoint_auth_method ${method} isn't supported.`);
  }
  const name =
    typeof body.client_name === "string" && body.client_name.trim()
      ? body.client_name.trim()
      : "An unnamed app";

  const client = await registerClient({
    redirectUris: uris as string[],
    name,
    wantsSecret: method !== "none",
  });

  return Response.json(
    {
      client_id: client.clientId,
      client_id_issued_at: client.issuedAt,
      ...(client.clientSecret
        ? { client_secret: client.clientSecret, client_secret_expires_at: 0 }
        : {}),
      client_name: name,
      redirect_uris: uris,
      token_endpoint_auth_method: method,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    },
    { status: 201, headers: { ...CORS, "Cache-Control": "no-store" } },
  );
}

function error(code: string, description: string) {
  return Response.json(
    { error: code, error_description: description },
    { status: 400, headers: CORS },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
