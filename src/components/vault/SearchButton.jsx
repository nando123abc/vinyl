"use client";
import { usePathname, useRouter } from "next/navigation";

export const OPEN_SEARCH_EVENT = "vault:open-search";

/**
 * Phone top-bar search icon. On the catalogue it opens the full-width search row;
 * anywhere else it goes to the catalogue with search open (?search=1).
 */
export default function SearchButton() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const onClick = () => {
    if (pathname === "/") window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
    else router.push("/?search=1");
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Search the catalogue"
      className="flex h-11 w-11 items-center justify-center text-ink hover:text-signal"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
    </button>
  );
}
