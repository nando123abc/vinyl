"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Catalogue", match: (p) => p === "/" || p.startsWith("/item/"), hideOnPhone: true },
  { href: "/dashboard", label: "Dashboard", match: (p) => p.startsWith("/dashboard") },
  { href: "/admin/manage", label: "Manage", match: (p) => p.startsWith("/admin") },
];

/** Primary nav; the current section is bold + underlined (aria-current="page"). */
export default function HeaderNav() {
  const pathname = usePathname() || "/";
  return (
    <nav aria-label="Site" className="flex items-center gap-5 font-medium sm:gap-[22px]">
      {LINKS.map((l) => {
        const current = l.match(pathname);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current ? "page" : undefined}
            className={`min-h-11 items-center ${l.hideOnPhone ? "hidden sm:inline-flex" : "inline-flex"} ${
              current ? "font-bold underline decoration-2 underline-offset-[6px]" : "text-muted hover:text-ink"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
