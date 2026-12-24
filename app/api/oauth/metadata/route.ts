import { CORS, SCOPE, originOf } from "@/lib/mcp-oauth";

/**
 * RFC 8414 authorization server metadata, served at
 * /.well-known/oauth-authorization-server by a rewrite in `next.config.ts`.
 * This is how a connector finds the authorize, token and register endpoints;
 * `issuer` must be exactly the origin it was fetched from.
 */
export function GET(request: Request) {
  const origin = originOf(request);
  return Response.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: [
        "none",
        "client_secret_post",
        "client_secret_basic",
      ],
      scopes_supported: [SCOPE],
    },
    { headers: CORS },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
