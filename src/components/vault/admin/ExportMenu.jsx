"use client";
import { useEffect, useRef, useState } from "react";

/** "Export" button with a small menu of download links (per the Admin — Manage board). */
export default function ExportMenu({ totalAll, totalView, viewQuery }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const items = [
    {
      href: "/api/export?format=csv&scope=all",
      title: "Everything, as CSV",
      note: `All ${totalAll} items incl. wishlist · opens in Excel / Numbers`,
    },
    {
      href: `/api/export?format=csv&scope=view${viewQuery ? `&${viewQuery}` : ""}`,
      title: "Current view, as CSV",
      note: `Only what's filtered right now · ${totalView} item${totalView === 1 ? "" : "s"}`,
    },
    { href: "/api/export?format=json", title: "Full backup, as JSON", note: "Every field, exactly as stored · for restoring" },
  ];

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-11 items-center gap-2 border border-ink px-4 text-sm font-semibold ${open ? "bg-[#ebe6da]" : "hover:bg-ink/5"}`}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M12 3v12M7 10l5 5 5-5M4 21h16" />
        </svg>
        Export
      </button>
      {open ? (
        <div className="absolute top-[52px] right-0 z-20 flex w-[min(330px,calc(100vw-2rem))] flex-col border-2 border-ink bg-[#f9f7f2] shadow-[6px_6px_0_rgba(17,17,17,0.12)]">
          <span className="px-4 pt-3 pb-2 font-catalog text-[11px] text-muted">Download your data</span>
          <ul>
            {items.map((i) => (
              <li key={i.title}>
                <a href={i.href} onClick={() => setOpen(false)} className="flex flex-col gap-0.5 border-t border-rule px-4 py-3 hover:bg-[#ebe6da]">
                  <span className="font-bold">{i.title}</span>
                  <span className="font-catalog text-[11px] text-muted">{i.note}</span>
                </a>
              </li>
            ))}
          </ul>
          <span className="border-t border-rule px-4 py-2.5 font-catalog text-[11px] text-muted">vault-export-{today}.csv</span>
        </div>
      ) : null}
    </div>
  );
}
