import {
  CORS,
  MCP_PATH,
  SCOPE,
  originOf,
} from "@/lib/mcp-oauth";

/**
 * RFC 9728 protected resource metadata for the connector, served at both
 * /.well-known/oauth-protected-resource and its path-suffixed form
 * (…/api/mcp) by rewrites in `next.config.ts`. Clients try the suffixed one
 * first; the 401 from `/api/mcp` names it outright.
 */
export function GET(request: Request) {
  const origin = originOf(request);
  return Response.json(
    {
      resource: `${origin}${MCP_PATH}`,
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      scopes_supported: [SCOPE],
      resource_name: "Honeymoon planner",
    },
    { headers: CORS },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
