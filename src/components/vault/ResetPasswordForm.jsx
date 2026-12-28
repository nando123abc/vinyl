"use client";
import { useActionState } from "react";
import { updatePassword } from "@/app/auth-actions";

const field =
  "h-11 border-0 border-b border-ink bg-transparent p-0 text-base text-ink outline-none focus-visible:border-b-2";

export default function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return (
    <form action={action} className="flex max-w-[380px] flex-col gap-[18px]">
      <label className="flex flex-col gap-1.5">
        <span className="font-catalog text-xs text-muted">New password</span>
        <input name="password" type="password" autoComplete="new-password" minLength={8} required className={field} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-catalog text-xs text-muted">Repeat password</span>
        <input name="confirm" type="password" autoComplete="new-password" minLength={8} required className={field} />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm text-signal">
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="h-12 bg-ink font-semibold text-paper hover:bg-signal disabled:opacity-60">
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
