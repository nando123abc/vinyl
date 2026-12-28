"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Phone-only bottom navigation (below md). Signed-in pages only; hidden on Add / Edit,
// which have their own sticky save bar.
const TABS = [
  {
    href: "/",
    label: "Catalogue",
    match: (p) => p === "/" || p.startsWith("/item/"),
    icon: (
      <>
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
      </>
    ),
  },
  {
    href: "/dashboard",
    label: "Dashboard",
    match: (p) => p.startsWith("/dashboard"),
    icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  },
  {
    href: "/admin/manage",
    label: "Manage",
    match: (p) => p.startsWith("/admin"),
    icon: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  },
  {
    href: "/settings",
    label: "Account",
    match: (p) => p.startsWith("/settings") || p.startsWith("/setup"),
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
      </>
    ),
  },
];

/** Full-screen editors draw their own bottom bar. */
export const isEditorPath = (p) => p === "/admin/new" || /^\/admin\/[^/]+\/edit$/.test(p);

export default function MobileTabBar() {
  const pathname = usePathname() || "/";
  if (isEditorPath(pathname)) return null;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-paper pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] md:hidden"
    >
      <ul className="grid h-[72px] grid-cols-4">
        {TABS.map((t) => {
          const on = t.match(pathname);
          return (
            <li key={t.href} className="flex">
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`-mt-[2px] flex flex-1 flex-col items-center justify-center gap-1 border-t-[3px] pb-2 ${
                  on ? "border-signal text-ink" : "border-transparent text-muted"
                }`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.8} aria-hidden="true">
                  {t.icon}
                </svg>
                <span className={`font-catalog text-[10px] ${on ? "font-medium" : ""}`}>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
