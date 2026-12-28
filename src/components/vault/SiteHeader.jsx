import Link from "next/link";
import { signOut } from "@/app/auth-actions";
import HeaderNav from "./HeaderNav";
import SearchButton from "./SearchButton";

// Phones: a 60px bar (logo, search, +). Text nav, Add, Settings and Sign out from md up.
// Pages with their own phone top bar (detail, Add/Edit) hide this one below md via
// [data-mobile-topbar] (see globals.css).
const HEADER = "site-header flex min-h-[60px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b-2 border-ink pb-2 md:min-h-0 md:pb-3.5";

export default function SiteHeader({ signedIn = false }) {
  const logo = (
    <Link href="/" className="flex min-h-11 items-center gap-2.5 hover:text-ink" aria-label="Vault, home">
      <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full bg-signal" />
      <span className="text-lg font-extrabold tracking-[-0.02em]">Vault</span>
      {!signedIn ? <span className="hidden font-catalog text-xs text-muted sm:inline">Personal media catalogue</span> : null}
    </Link>
  );

  if (!signedIn) {
    return (
      <header className={HEADER}>
        {logo}
        <span className="flex items-center gap-2 font-catalog text-xs text-muted">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <rect x="4" y="11" width="16" height="10" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          Private collection
        </span>
      </header>
    );
  }

  return (
    <header className={HEADER}>
      <div className="flex items-center gap-7">
        {logo}
        <div className="hidden md:block">
          <HeaderNav />
        </div>
      </div>
      {/* Phones */}
      <div className="flex items-center gap-1.5 md:hidden">
        <SearchButton />
        <Link
          href="/admin/new"
          aria-label="Add to catalogue"
          className="flex h-11 w-11 items-center justify-center bg-ink text-paper hover:bg-signal hover:text-paper"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      </div>
      {/* md and up: unchanged desktop header */}
      <div className="hidden items-center gap-[18px] md:flex">
        <Link
          href="/admin/new"
          className="inline-flex h-10 items-center bg-ink px-4 text-sm font-semibold text-paper hover:bg-signal hover:text-paper"
        >
          Add to catalogue
        </Link>
        <Link href="/settings" className="inline-flex min-h-11 items-center font-medium">
          Settings
        </Link>
        <form action={signOut}>
          <button type="submit" className="inline-flex min-h-11 items-center font-medium hover:text-signal">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
