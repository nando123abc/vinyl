import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b-2 border-ink pb-3.5">
      <Link href="/" className="flex items-center gap-2.5 min-h-11 hover:text-ink" aria-label="Vault, home">
        <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full bg-signal" />
        <span className="text-lg font-extrabold tracking-[-0.02em]">Vault</span>
        <span className="hidden sm:inline font-catalog text-xs text-muted">Personal media catalogue</span>
      </Link>
      <nav aria-label="Site" className="flex items-center gap-4 font-medium sm:gap-5">
        <Link href="/dashboard" className="inline-flex min-h-11 items-center">
          Dashboard
        </Link>
        <Link href="/admin" className="inline-flex min-h-11 items-center">
          Sign in
        </Link>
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
    </header>
  );
}
