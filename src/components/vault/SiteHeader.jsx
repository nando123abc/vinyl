import Link from "next/link";
import { signOut } from "@/app/auth-actions";

export default function SiteHeader({ signedIn = false }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b-2 border-ink pb-3.5">
      <Link href="/" className="flex min-h-11 items-center gap-2.5 hover:text-ink" aria-label="Vault, home">
        <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full bg-signal" />
        <span className="text-lg font-extrabold tracking-[-0.02em]">Vault</span>
        <span className="hidden font-catalog text-xs text-muted sm:inline">Personal media catalogue</span>
      </Link>

      {signedIn ? (
        <nav aria-label="Site" className="flex items-center gap-4 font-medium sm:gap-5">
          <Link href="/dashboard" className="inline-flex min-h-11 items-center">
            Dashboard
          </Link>
          <form action={signOut}>
            <button type="submit" className="inline-flex min-h-11 items-center font-medium hover:text-signal">
              Sign out
            </button>
          </form>
          <Link
            href="/admin"
            aria-label="Add to catalogue"
            className="inline-flex h-10 items-center bg-ink px-3.5 text-sm font-semibold text-paper hover:bg-signal sm:px-4"
          >
            {/* Short label on phones keeps the header on one line. */}
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add to catalogue</span>
          </Link>
        </nav>
      ) : (
        <span className="flex items-center gap-2 font-catalog text-xs text-muted">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <rect x="4" y="11" width="16" height="10" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          Private collection
        </span>
      )}
    </header>
  );
}
