"use client";
import { useActionState, useState } from "react";
import { requestPasswordReset, signIn } from "@/app/auth-actions";
import { CATEGORIES } from "@/lib/media";

const label = "font-catalog text-xs text-muted";
const field =
  "h-11 border-0 border-b border-ink bg-transparent p-0 text-base text-ink outline-none focus-visible:border-b-2";

/** Signed-out front page. Renders no collection data at all. */
export default function Welcome({ next = "/", authError = "" }) {
  return (
    <main>
      <section className="flex flex-wrap items-start gap-7 pt-8 pb-8 md:gap-16 md:pt-14 md:pb-12">
        <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-4 md:gap-7">
          <h1 className="text-[104px] leading-[0.85] font-extrabold tracking-[-0.065em] md:text-[clamp(96px,16vw,168px)]">Vault</h1>
          <p className="max-w-[520px] text-[21px] leading-[1.25] font-medium tracking-[-0.02em] md:text-[26px]">
            A private catalogue of the things worth keeping on a shelf: records, films, games and books.
          </p>
          <p className="flex max-w-[520px] flex-wrap gap-x-4 gap-y-1 border-t border-ink pt-3 font-catalog text-[11px] text-muted sm:gap-x-8 sm:text-xs">
            {CATEGORIES.map((c) => (
              <span key={c.id}>
                {c.prefix} — {c.label}
              </span>
            ))}
          </p>
        </div>
        <SignInCard next={next} authError={authError} />
      </section>

      <Shelf />
      <PhoneShelf />
    </main>
  );
}

function SignInCard({ next, authError }) {
  const [mode, setMode] = useState("sign-in");
  const [signInState, signInAction, signingIn] = useActionState(signIn, {});
  const [resetState, resetAction, resetting] = useActionState(requestPasswordReset, {});

  const linkError =
    authError === "link" ? "That link has expired or was already used. Use “Forgot password?” to get a new one." : "";

  if (mode === "reset") {
    return (
      <form
        action={resetAction}
        aria-labelledby="reset-title"
        className="flex w-full flex-[1_1_100%] flex-col gap-4 border-2 border-ink bg-[#f9f7f2] p-5 sm:flex-[0_1_380px] md:gap-[18px] md:p-7"
      >
        <div className="flex items-baseline justify-between">
          <h2 id="reset-title" className="text-[28px] font-extrabold tracking-[-0.03em]">
            Reset password
          </h2>
          <span className="font-catalog text-[11px] text-muted">Owner access</span>
        </div>
        {resetState.sent ? (
          <p role="status" className="leading-relaxed">
            If an account exists for <strong>{resetState.email}</strong>, a reset link is on its way. Open it on this
            device to choose a new password.
          </p>
        ) : (
          <>
            <label className="flex flex-col gap-1.5">
              <span className={label}>Email</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={resetState.email || signInState.email || ""}
                placeholder="you@example.com"
                className={field}
              />
            </label>
            <FormError message={resetState.error || linkError} />
            <button
              type="submit"
              disabled={resetting}
              className="mt-1.5 h-12 bg-ink font-semibold text-paper hover:bg-signal disabled:opacity-60"
            >
              {resetting ? "Sending…" : "Email me a reset link"}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setMode("sign-in")}
          className="min-h-11 self-start text-sm underline underline-offset-4 hover:text-signal"
        >
          ← Back to sign in
        </button>
      </form>
    );
  }

  return (
    <form
      action={signInAction}
      aria-labelledby="signin-title"
      className="flex w-full flex-[1_1_100%] flex-col gap-4 border-2 border-ink bg-[#f9f7f2] p-5 sm:flex-[0_1_380px] md:gap-[18px] md:p-7"
    >
      <div className="flex items-baseline justify-between">
        <h2 id="signin-title" className="text-[28px] font-extrabold tracking-[-0.03em]">
          Sign in
        </h2>
        <span className="font-catalog text-[11px] text-muted">Owner access</span>
      </div>
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1.5">
        <span className={label}>Email</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={signInState.email || ""}
          placeholder="you@example.com"
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={label}>Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          className={field}
        />
      </label>
      <FormError message={signInState.error || linkError} />
      <button
        type="submit"
        disabled={signingIn}
        className="mt-1.5 h-12 bg-ink font-semibold text-paper hover:bg-signal disabled:opacity-60"
      >
        {signingIn ? "Signing in…" : "Sign in"}
      </button>
      <button
        type="button"
        onClick={() => setMode("reset")}
        className="min-h-11 self-start text-sm underline underline-offset-4 hover:text-signal"
      >
        Forgot password?
      </button>
      <p className="border-t border-rule pt-3.5 font-catalog text-[11px] leading-relaxed text-muted">
        Nothing in this collection is visible until you sign in.
      </p>
    </form>
  );
}

function FormError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-signal">
      {message}
    </p>
  );
}

/** Decorative line drawings of a sleeve, a disc case, two game cases and a book stack (no data). */
function Shelf() {
  return (
    <section
      aria-hidden="true"
      className="hidden items-end gap-7 border-t-2 border-ink pt-7 pb-10 sm:grid sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="flex flex-col gap-2.5">
        <div className="relative h-[200px]">
          <div
            className="absolute top-[10px] left-[70px] h-[180px] w-[180px] rounded-full border border-ink"
            style={{ background: "radial-gradient(circle, #f4f1ea 0 3%, #c0271b 3.5% 17%, #f4f1ea 17.5% 100%)" }}
          />
          <div className="absolute top-0 left-0 h-[200px] w-[200px] border border-ink bg-paper" />
        </div>
        <ShelfMeta left="AU–0000" right="12″ · 33⅓" />
      </div>
      <div className="flex flex-col gap-2.5">
        <div className="flex h-[200px] items-end">
          <div className="h-[200px] w-[134px] border border-l-8 border-ink" />
        </div>
        <ShelfMeta left="VI–0000" right="4K · BD · VHS" />
      </div>
      <div className="flex flex-col gap-2.5">
        <div className="flex h-[200px] items-end gap-[18px]">
          <div className="h-[172px] w-[136px] border border-t-[10px] border-ink" />
          <div className="h-[172px] w-[106px] border border-ink border-t-[10px] border-t-signal" />
        </div>
        <ShelfMeta left="GA–0000" right="Console · PC · Board" />
      </div>
      <div className="flex flex-col gap-2.5">
        <div className="flex h-[200px] items-end gap-1.5">
          <div className="h-[190px] w-[34px] border border-ink" />
          <div className="h-[160px] w-[26px] border border-ink border-t-[6px] border-t-signal" />
          <div className="h-[176px] w-[42px] border border-ink" />
          <div className="h-[150px] w-[120px] border border-ink" />
        </div>
        <ShelfMeta left="PR–0000" right="Book · Comic · Mag" />
      </div>
    </section>
  );
}

/** Phones: the same outline drawings, smaller, on one row. */
function PhoneShelf() {
  return (
    <section aria-hidden="true" className="flex items-end justify-between border-t-2 border-ink pt-[18px] pb-8 sm:hidden">
      <div className="relative h-[84px] w-[110px]">
        <div
          className="absolute top-[4px] left-[28px] h-[76px] w-[76px] rounded-full border border-ink"
          style={{ background: "radial-gradient(circle, #f4f1ea 0 3%, #c0271b 3.5% 17%, #f4f1ea 17.5% 100%)" }}
        />
        <div className="absolute top-0 left-0 h-[84px] w-[84px] border border-ink bg-paper" />
      </div>
      <div className="h-[84px] w-[56px] border border-l-[5px] border-ink" />
      <div className="flex items-end gap-1.5">
        <div className="h-[72px] w-[56px] border border-t-[6px] border-ink" />
        <div className="h-[72px] w-[44px] border border-ink border-t-[6px] border-t-signal" />
      </div>
      <div className="flex items-end gap-1">
        <div className="h-[80px] w-[14px] border border-ink" />
        <div className="h-[68px] w-[11px] border border-ink border-t-[4px] border-t-signal" />
        <div className="h-[74px] w-[18px] border border-ink" />
      </div>
    </section>
  );
}

function ShelfMeta({ left, right }) {
  return (
    <div className="flex justify-between border-t border-rule pt-2 font-catalog text-[11px] text-muted">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}
