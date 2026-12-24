import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ConnectorApproveForm } from "@/components/hosts/ConnectorApproveForm";
import { HOST_COOKIE, isValidSessionToken } from "@/lib/admin-session";
import { checkAuthorize } from "@/lib/mcp-oauth";

export const metadata: Metadata = {
  title: "Connect Claude",
  robots: { index: false, follow: false },
};

/**
 * Where Claude sends you to add the honeymoon connector (`app/api/mcp`).
 *
 * Outside `proxy.ts` on purpose, like /hosts: a redirect to the login page
 * would drop the authorize request. It asks for the passphrase itself — or
 * just an Allow when this browser is already signed in as a host — and the
 * action re-checks everything.
 */
export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(name, value);
  }

  const checked = await checkAuthorize(params);
  if (!checked.ok && checked.redirect) redirect(checked.redirect);

  const store = await cookies();
  const signedIn = await isValidSessionToken(store.get(HOST_COOKIE)?.value);

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-24">
      <p className="font-raleway text-xs uppercase tracking-[0.3em] text-muted-foreground">
        Honeymoon planner
      </p>
      <h1 className="mt-2 font-corinthia text-6xl text-pop">Connect Claude</h1>

      {checked.ok ? (
        <>
          <p className="mt-3 font-garamond text-lg leading-relaxed text-foreground/90">
            <strong>{checked.request.client.n}</strong> is asking to read the
            trip — the plan, beds, rides, flights and notes — and to add cards,
            notes and checklist ticks. It can&apos;t delete anything.
          </p>
          <p className="mt-3 font-garamond text-base text-muted-foreground">
            It goes back to{" "}
            <span className="font-mono text-sm">
              {new URL(checked.request.redirectUri).host}
            </span>
            . If you didn&apos;t just add a connector in Claude, close this page.
          </p>
          <ConnectorApproveForm
            params={Object.fromEntries(params)}
            needsPassphrase={!signedIn}
          />
        </>
      ) : (
        <p role="alert" className="mt-3 font-garamond text-lg text-pop2">
          {checked.message}
        </p>
      )}
    </main>
  );
}
