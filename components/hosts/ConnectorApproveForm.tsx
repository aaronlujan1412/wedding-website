"use client";

import { useActionState } from "react";
import {
  approveConnector,
  type ApproveState,
} from "@/app/actions/mcp-authorize";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: ApproveState = { error: null };

/** The consent form on `/oauth/authorize`. See `app/actions/mcp-authorize.ts`. */
export function ConnectorApproveForm({
  params,
  needsPassphrase,
}: {
  /** The authorize request, carried through as hidden fields. */
  params: Record<string, string>;
  needsPassphrase: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    approveConnector,
    initialState,
  );

  return (
    <form action={formAction} className="mt-10 space-y-4">
      {Object.entries(params).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}

      {needsPassphrase && (
        <div className="space-y-2">
          <Label
            htmlFor="passcode"
            className="font-raleway text-xs uppercase tracking-[0.2em] text-muted-foreground"
          >
            Hosts&apos; passphrase
          </Label>
          <Input
            id="passcode"
            name="passcode"
            type="password"
            autoComplete="current-password"
            required
            aria-describedby={state.error ? "approve-error" : undefined}
            className="bg-card font-mono"
          />
        </div>
      )}

      {state.error && (
        <p
          id="approve-error"
          role="alert"
          className="font-garamond text-base text-pop2"
        >
          {state.error}
        </p>
      )}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Checking…" : "Allow"}
      </Button>
    </form>
  );
}
