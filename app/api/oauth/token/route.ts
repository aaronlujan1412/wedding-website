import {
  CORS,
  exchangeCode,
  readClient,
  refreshGrant,
  secretMatches,
} from "@/lib/mcp-oauth";

/**
 * The token endpoint: a code (with its PKCE verifier) or a refresh token in,
 * an access token and a new refresh token out. Form-encoded per RFC 6749;
 * JSON is accepted too, since some clients send it.
 */
export async function POST(request: Request) {
  const params = await readParams(request);
  if (!params) return error("invalid_request", "Send the parameters form-encoded.", 400);

  // client_secret_basic puts the client in an Authorization header.
  const basic = request.headers.get("authorization");
  if (basic?.startsWith("Basic ")) {
    try {
      const [id, secret] = atob(basic.slice(6)).split(":");
      if (!params.get("client_id")) params.set("client_id", decodeURIComponent(id));
      params.set("client_secret", decodeURIComponent(secret ?? ""));
    } catch {
      return error("invalid_client", "Malformed Basic credentials.", 401);
    }
  }

  const clientId = params.get("client_id");
  if (!(await readClient(clientId))) {
    return error("invalid_client", "Unknown client. Register again.", 401);
  }
  if (!(await secretMatches(clientId!, params.get("client_secret")))) {
    return error("invalid_client", "Wrong client secret.", 401);
  }

  const grantType = params.get("grant_type");
  const grant =
    grantType === "authorization_code"
      ? await exchangeCode({
          code: params.get("code"),
          clientId,
          redirectUri: params.get("redirect_uri"),
          verifier: params.get("code_verifier"),
        })
      : grantType === "refresh_token"
        ? await refreshGrant({
            refreshToken: params.get("refresh_token"),
            clientId,
          })
        : null;

  if (!grant) {
    return error("unsupported_grant_type", `grant_type ${grantType} isn't supported.`, 400);
  }
  if (!grant.ok) return error(grant.error, grant.description, 400);

  return Response.json(grant.tokens, {
    headers: { ...CORS, "Cache-Control": "no-store", Pragma: "no-cache" },
  });
}

async function readParams(request: Request): Promise<URLSearchParams | null> {
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      return new URLSearchParams(
        Object.entries(body)
          .filter(([, v]) => typeof v === "string")
          .map(([k, v]) => [k, v as string]),
      );
    }
    return new URLSearchParams(await request.text());
  } catch {
    return null;
  }
}

function error(code: string, description: string, status: number) {
  return Response.json(
    { error: code, error_description: description },
    { status, headers: { ...CORS, "Cache-Control": "no-store" } },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
