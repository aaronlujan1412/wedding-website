import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { honeymoonServer } from "@/lib/honeymoon-mcp";
import {
  CORS,
  bearerIsValid,
  originOf,
  resourceMetadataUrl,
  SCOPE,
} from "@/lib/mcp-oauth";

/**
 * The honeymoon planner as an MCP server, for a Claude custom connector
 * (claude.ai, and through it the phone app). Tools: `lib/honeymoon-mcp.ts`.
 * Sign-in: `lib/mcp-oauth.ts` and `/oauth/authorize`.
 *
 * Stateless Streamable HTTP with plain JSON answers: a fresh server and
 * transport per request and no session id, so it runs on any function
 * instance and nothing has to survive between calls. No tool streams, so
 * there is nothing for a GET (server-to-client SSE) to carry.
 */

const MCP_CORS = {
  ...CORS,
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};

/**
 * The 401 that starts sign-in: it points at the resource metadata, which
 * points at the authorization server. RFC 9728 §5.1.
 */
function challenge(request: Request, invalid: boolean) {
  const parts = [
    `resource_metadata="${resourceMetadataUrl(originOf(request))}"`,
    `scope="${SCOPE}"`,
  ];
  if (invalid) parts.unshift(`error="invalid_token"`);
  return new Response(
    JSON.stringify({
      error: invalid ? "invalid_token" : "unauthorized",
      error_description: "Connect through Claude to sign in.",
    }),
    {
      status: 401,
      headers: {
        ...MCP_CORS,
        "Content-Type": "application/json",
        "WWW-Authenticate": `Bearer ${parts.join(", ")}`,
      },
    },
  );
}

export async function POST(request: Request) {
  const auth = await bearerIsValid(request);
  if (auth !== "ok") return challenge(request, auth === "invalid");

  const server = honeymoonServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);

  const response = await transport.handleRequest(request);
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(MCP_CORS)) headers.set(k, v);
  return new Response(response.body, { status: response.status, headers });
}

async function notHere(request: Request) {
  const auth = await bearerIsValid(request);
  if (auth !== "ok") return challenge(request, auth === "invalid");
  return new Response(null, {
    status: 405,
    headers: { ...MCP_CORS, Allow: "POST" },
  });
}

export const GET = notHere;
export const DELETE = notHere;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: MCP_CORS });
}
