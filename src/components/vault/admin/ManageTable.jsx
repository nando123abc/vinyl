"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import ExportMenu from "./ExportMenu";
import { deleteItems, duplicateItem, updateItems } from "@/app/admin-actions";
import { displayCreator, displayTitle, mediaTypeOf } from "@/lib/media";
import { normalizeCoverUrl } from "@/lib/covers";
import { TODO_FILTERS } from "@/lib/catalog";
import { copyTags } from "@/lib/copy";
import { money, unitPrice } from "@/lib/spending";
import {
  NOT_SET,
  PAGE_SIZE,
  PAGE_SIZES,
  SORTS,
  VIEWS,
  distinctValues,
  filterManage,
  formatOf,
  formatsOf,
  manageParamsToSearch,
  viewCounts,
} from "@/lib/manage";

const THUMB_W = { music: 44, video: 30, game: 35, print: 30 };
const TYPE_VIEW_IDS = ["music", "video", "game", "print"];
const shortDate = (v) =>
  v ? new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "—";

export default function ManageTable({ rows, numbers, initialParams, enabledTypes = ["music", "video", "game", "print"] }) {
  const router = useRouter();
  const [params, setParams] = useState(initialParams);
  const [selected, setSelected] = useState(() => new Set());
  const [status, setStatus] = useState(null); // { type, text }
  const [pending, startTransition] = useTransition();
  const [locationDraft, setLocationDraft] = useState(null); // null = closed
  const [sheetOpen, setSheetOpen] = useState(false); // phones: Filter · Sort sheet
  const [phoneCount, setPhoneCount] = useState(params.per || PAGE_SIZE); // phones: "Load more" instead of pages
  const numberMap = useMemo(() => new Map(Object.entries(numbers)), [numbers]);

  const update = (patch) => {
    setParams((p) => ({ ...p, page: 1, ...patch }));
    setPhoneCount(params.per || PAGE_SIZE);
  };

  // Keep the URL in sync (shareable, and the dashboard links in with ?view=attention&todo=…).
  useEffect(() => {
    const qs = manageParamsToSearch(params);
    const next = `${location.pathname}${qs ? `?${qs}` : ""}`;
    if (next !== `${location.pathname}${location.search}`) window.history.replaceState(null, "", next);
  }, [params]);

  const counts = useMemo(() => viewCounts(rows), [rows]);
  const inViewOnly = useMemo(
    () => filterManage(rows, { ...params, q: "", format: "", location: "", label: "", condition: "" }, numberMap),
    [rows, params, numberMap]
  );
  const filtered = useMemo(() => filterManage(rows, params, numberMap), [rows, params, numberMap]);
  const per = params.per || PAGE_SIZE;
  const pages = Math.max(1, Math.ceil(filtered.length / per));
  const page = Math.min(params.page, pages);
  const pageRows = filtered.slice((page - 1) * per, page * per);
  // Rows per page (desktop) / per "Load more" (phones). Back to page 1 so you don't land past the end.
  const setPer = (n) => {
    setParams((p) => ({ ...p, per: n, page: 1 }));
    setPhoneCount(n);
  };
  const perPicker = <PerPagePicker value={per} onChange={setPer} />;
  const phoneRows = filtered.slice(0, phoneCount);

  const formats = distinctValues(inViewOnly, formatsOf);
  const labels = distinctValues(inViewOnly, (r) => r.label);
  const locations = distinctValues(inViewOnly, (r) => r.location);
  const conditions = distinctValues(inViewOnly, (r) => r.condition);

  const visibleIds = pageRows.map((r) => r.id);
  const allOnPage = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAll = () =>
    setSelected((s) => {
      const n = new Set(s);
      if (allOnPage) visibleIds.forEach((id) => n.delete(id));
      else visibleIds.forEach((id) => n.add(id));
      return n;
    });

  function run(action, { success, clear = true } = {}) {
    startTransition(async () => {
      const res = await action();
      if (res?.ok) {
        setStatus({ type: "ok", text: success(res) });
        if (clear) setSelected(new Set());
        setLocationDraft(null);
        router.refresh();
      } else {
        setStatus({ type: "error", text: res?.error || "Something went wrong." });
      }
    });
  }

  const ids = [...selected];
  const plural = (n) => `${n} item${n === 1 ? "" : "s"}`;

  const bulk = {
    setLocation: () =>
      run(() => updateItems(ids, { location: locationDraft || "" }), {
        success: (r) => (locationDraft ? `Moved ${plural(r.count)} to “${locationDraft}”.` : `Cleared location on ${plural(r.count)}.`),
      }),
    favourite: () => run(() => updateItems(ids, { is_favorite: true }), { success: (r) => `Marked ${plural(r.count)} as favourite.` }),
    wishlist: () => run(() => updateItems(ids, { is_wishlist: true }), { success: (r) => `Moved ${plural(r.count)} to the wishlist.` }),
    remove: () => {
      if (!window.confirm(`Delete ${plural(ids.length)}? This can't be undone.`)) return;
      run(() => deleteItems(ids), { success: (r) => `Deleted ${plural(r.count)}.` });
    },
  };

  const viewQuery = manageParamsToSearch({ ...params, page: 1, sort: "updated" });

  const dropdowns = (
    <>
        {params.view === "attention" ? (
        <MonoSelect
          label="Issue"
          value={params.todo}
          onChange={(todo) => update({ todo })}
          options={[{ value: "", label: "Any" }, ...Object.entries(TODO_FILTERS).map(([id, t]) => ({ value: id, label: t.label }))]}
        />
      ) : null}
      <MonoSelect label="Format" value={params.format} onChange={(format) => update({ format })} options={[{ value: "", label: "Any" }, ...formats.map((f) => ({ value: f, label: f }))]} />
      <MonoSelect
        label="Location"
        value={params.location}
        onChange={(loc) => update({ location: loc })}
        options={[{ value: "", label: "Any" }, { value: NOT_SET, label: "Not set" }, ...locations.map((l) => ({ value: l, label: l }))]}
      />
      {labels.length || params.label ? (
        <MonoSelect
          label="Label"
          value={params.label}
          onChange={(l) => update({ label: l })}
          options={[{ value: "", label: "Any" }, { value: NOT_SET, label: "Not set" }, ...labels.map((l) => ({ value: l, label: l }))]}
        />
      ) : null}
      <MonoSelect
        label="Condition"
        value={params.condition}
        onChange={(condition) => update({ condition })}
        options={[{ value: "", label: "Any" }, { value: NOT_SET, label: "Not set" }, ...conditions.map((c) => ({ value: c, label: c }))]}
      />
      <MonoSelect label="Sort" value={params.sort} onChange={(sort) => update({ sort })} options={SORTS.map((s) => ({ value: s.id, label: s.label }))} />
    </>
  );

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-4 md:gap-5 md:pt-10 md:pb-6">
        <div className="flex flex-col gap-2">
          <span className="font-catalog text-xs text-muted">Admin</span>
          <h1 className="text-[clamp(52px,9vw,80px)] leading-[0.9] font-extrabold tracking-[-0.055em]">Manage</h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <ExportMenu totalAll={rows.length} totalView={filtered.length} viewQuery={viewQuery} />
          {/* Phones add from the top-bar "+". */}
          <Link
            href="/admin/new"
            className="hidden h-11 items-center bg-ink px-[18px] text-sm font-semibold text-paper hover:bg-signal hover:text-paper md:inline-flex"
          >
            + Add to catalogue
          </Link>
        </div>
      </section>

      {/* Views + search */}
      <div className="flex flex-col gap-y-1 border-t border-b border-t-ink border-b-rule py-1.5 lg:flex-row lg:items-center lg:gap-x-5">
        <div className="-mx-4 flex items-center gap-5 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          {orderedViews(enabledTypes).map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={params.view === v.id}
              onClick={() => update({ view: v.id, todo: "" })}
              className="liner-filter shrink-0"
            >
              {v.label}
              <sup className={`ml-[3px] inline-block font-catalog text-[10px] font-normal ${v.warn && counts[v.id] ? "text-signal" : ""}`}>
                {counts[v.id]}
              </sup>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 lg:ml-auto">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 border-b border-ink lg:h-9 lg:w-[260px] lg:flex-none">
          <span className="sr-only">Search</span>
          <input
            type="search"
            value={params.q}
            onChange={(e) => update({ q: e.target.value })}
            placeholder="Search title, creator, catalogue no."
            className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none md:text-sm"
          />
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
        </label>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          className="h-11 shrink-0 border border-ink px-3 font-catalog text-xs md:hidden"
        >
          Filter · Sort
        </button>
        </div>
      </div>

      {/* Dropdowns: a row from md up; on phones they live in the Filter · Sort sheet. */}
      <div className="hidden flex-wrap items-center gap-x-[18px] gap-y-1 py-1.5 font-catalog text-xs text-[#3a3731] md:flex">
        {dropdowns}
      </div>
      {sheetOpen ? (
        <FilterSheet onClose={() => setSheetOpen(false)} count={filtered.length}>
          {dropdowns}
        </FilterSheet>
      ) : null}

      {status ? (
        <p role={status.type === "error" ? "alert" : "status"} className={`py-2 text-sm ${status.type === "error" ? "text-signal" : ""}`}>
          {status.text}
        </p>
      ) : null}

      {/* Bulk bar */}
      {selected.size > 0 ? (
        <div role="region" aria-label="Bulk actions" className="hidden flex-wrap items-center gap-x-[18px] gap-y-1 bg-ink px-4 py-2 text-paper md:flex">
          <span className="font-bold">{selected.size} selected</span>
          <span aria-hidden="true" className="h-[18px] w-px bg-muted" />
          {locationDraft === null ? (
            <>
              <BulkButton onClick={() => setLocationDraft("")} disabled={pending}>
                Set location
              </BulkButton>
              <BulkButton onClick={bulk.favourite} disabled={pending}>
                Mark favourite
              </BulkButton>
              <BulkButton onClick={bulk.wishlist} disabled={pending}>
                Move to wishlist
              </BulkButton>
              <BulkButton onClick={bulk.remove} disabled={pending} className="text-[#ff8a80]">
                Delete
              </BulkButton>
            </>
          ) : (
            <form
              className="flex flex-wrap items-center gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                bulk.setLocation();
              }}
            >
              <label className="flex items-center gap-2">
                <span className="font-catalog text-xs text-rule">Location</span>
                <input
                  autoFocus
                  value={locationDraft}
                  onChange={(e) => setLocationDraft(e.target.value)}
                  list="manage-locations"
                  placeholder="Shelf A · Row 2 (empty clears)"
                  className="h-9 w-56 border-0 border-b border-paper bg-transparent text-paper outline-none placeholder:text-rule"
                />
                <datalist id="manage-locations">
                  {distinctValues(rows, (r) => r.location).map((l) => (
                    <option key={l} value={l} />
                  ))}
                </datalist>
              </label>
              <BulkButton type="submit" disabled={pending}>
                Apply
              </BulkButton>
              <BulkButton onClick={() => setLocationDraft(null)}>Cancel</BulkButton>
            </form>
          )}
          <button
            type="button"
            onClick={() => {
              setSelected(new Set());
              setLocationDraft(null);
            }}
            className="ml-auto min-h-11 font-catalog text-[13px] text-rule hover:text-paper md:min-h-8"
          >
            Clear
          </button>
        </div>
      ) : null}

      {/* Phones: a list instead of the table, with "Load more" instead of page numbers. */}
      <ul className="md:hidden" aria-label="Collection">
        {phoneRows.length === 0 ? (
          <li className="py-12 text-center text-muted">
            Nothing matches. {rows.length === 0 ? <Link href="/admin/new" className="underline">Add your first item</Link> : null}
          </li>
        ) : (
          phoneRows.map((r) => (
            <PhoneRow key={r.id} r={r} number={numberMap.get(r.id)} checked={selected.has(r.id)} onToggle={() => toggle(r.id)} />
          ))
        )}
      </ul>
      {filtered.length > 0 ? (
        <div className="flex flex-col items-center gap-2 py-4 font-catalog text-xs text-muted md:hidden">
          <span className="flex w-full items-center justify-between">
            <span>
              Showing {phoneRows.length} of {filtered.length}
            </span>
            {perPicker}
          </span>
          {phoneRows.length < filtered.length ? (
            <button
              type="button"
              onClick={() => setPhoneCount((n) => n + per)}
              className="h-11 w-full border border-ink font-liner text-sm font-semibold text-ink"
            >
              Load more
            </button>
          ) : null}
        </div>
      ) : null}
      {selected.size > 0 ? (
        <>
          {/* Room so the last rows can scroll clear of the bulk bar. */}
          <div aria-hidden="true" className="h-28 md:hidden" />
          <PhoneBulkBar
            count={selected.size}
            pending={pending}
            locationDraft={locationDraft}
            setLocationDraft={setLocationDraft}
            locations={distinctValues(rows, (r) => r.location)}
            onApplyLocation={bulk.setLocation}
            onFavourite={bulk.favourite}
            onWishlist={bulk.wishlist}
            onDelete={bulk.remove}
            onClear={() => {
              setSelected(new Set());
              setLocationDraft(null);
            }}
          />
        </>
      ) : null}

      {/* Table (md and up) */}
      <div className="hidden overflow-x-auto md:block" role="region" aria-label="Collection" tabIndex={0}>
        <table className="w-full min-w-[1060px] border-collapse">
          <thead>
            <tr className="border-b border-ink text-left font-catalog text-[11px] text-muted">
              <th scope="col" className="w-7 py-3 pr-2 pl-1 font-normal">
                <input
                  type="checkbox"
                  aria-label="Select all on this page"
                  checked={allOnPage}
                  onChange={toggleAll}
                  className="h-4 w-4 accent-[#111]"
                />
              </th>
              {["No.", "Title", "Format", "Location", "Condition", "Paid", "Flags", "Updated"].map((h) => (
                <th key={h} scope="col" className="px-2 py-3 font-normal">
                  {h}
                </th>
              ))}
              <th scope="col" className="py-3 pr-1 pl-2 text-right font-normal">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-muted">
                  Nothing matches. {rows.length === 0 ? <Link href="/admin/new" className="underline">Add your first item</Link> : null}
                </td>
              </tr>
            ) : (
              pageRows.map((r) => (
                <Row
                  key={r.id}
                  r={r}
                  number={numberMap.get(r.id)}
                  checked={selected.has(r.id)}
                  onToggle={() => toggle(r.id)}
                  onDuplicate={() => run(() => duplicateItem(r.id), { success: () => `Duplicated “${displayTitle(r)}”.`, clear: false })}
                  onWishlist={() =>
                    run(() => updateItems([r.id], { is_wishlist: !r.is_wishlist }), {
                      success: () => (r.is_wishlist ? `Moved “${displayTitle(r)}” to the collection.` : `Moved “${displayTitle(r)}” to the wishlist.`),
                      clear: false,
                    })
                  }
                  onDelete={() => {
                    if (!window.confirm(`Delete “${displayTitle(r)}”? This can't be undone.`)) return;
                    run(() => deleteItems([r.id]), { success: () => `Deleted “${displayTitle(r)}”.`, clear: false });
                  }}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <nav aria-label="Pages" className="hidden flex-wrap items-center justify-between gap-3 py-4 font-catalog text-xs text-muted md:flex">
        <span className="flex items-center gap-5">
          <span>
            {filtered.length === 0
              ? "No items"
              : `Showing ${(page - 1) * per + 1}–${Math.min(page * per, filtered.length)} of ${filtered.length}`}
          </span>
          {filtered.length > 0 ? perPicker : null}
        </span>
        <span className="flex items-center gap-1">
          <PageButton disabled={page <= 1} onClick={() => setParams((p) => ({ ...p, page: page - 1 }))}>
            ← Prev
          </PageButton>
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1)
            .map((n, i, arr) => (
              <span key={n} className="flex items-center">
                {i > 0 && n - arr[i - 1] > 1 ? <span className="px-1">…</span> : null}
                <PageButton current={n === page} onClick={() => setParams((p) => ({ ...p, page: n }))}>
                  {n}
                </PageButton>
              </span>
            ))}
          <PageButton disabled={page >= pages} onClick={() => setParams((p) => ({ ...p, page: page + 1 }))}>
            Next →
          </PageButton>
        </span>
      </nav>

      <p className="mt-6 font-catalog text-[11px] text-muted">
        Prefer the old form?{" "}
        <Link href="/admin/classic" className="underline underline-offset-4">
          Classic admin
        </Link>
      </p>
    </>
  );
}

/** All, then your collections biggest first (only when you have more than one), then the rest. */
function orderedViews(enabledTypes) {
  const isType = (v) => TYPE_VIEW_IDS.includes(v.id);
  const types = enabledTypes.length > 1 ? enabledTypes.map((id) => VIEWS.find((v) => v.id === id)).filter(Boolean) : [];
  return [VIEWS.find((v) => v.id === "all"), ...types, ...VIEWS.filter((v) => !isType(v) && v.id !== "all")];
}

function Row({ r, number, checked, onToggle, onDuplicate, onWishlist, onDelete }) {
  const type = mediaTypeOf(r);
  const cover = normalizeCoverUrl(r.cover_url);
  const title = displayTitle(r);
  const cond = type === "music" ? [r.media_grade, r.sleeve_grade].filter(Boolean).join(" / ") : r.condition;
  const flags = [r.is_favorite ? "♥" : null, r.lent_to ? "LENT" : null, r.is_wishlist ? "WISH" : null].filter(Boolean).join(" ");
  const tags = copyTags(r, 2);
  const price = unitPrice(r);
  const sub = type === "music" ? displayCreator(r) : [displayCreator(r), r.year].filter(Boolean).join(", ");

  return (
    <tr className={`border-b border-rule ${checked ? "bg-[#ebe6da]" : ""}`}>
      <td className="py-2 pr-2 pl-1">
        <input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Select ${title}`} className="h-4 w-4 accent-[#111]" />
      </td>
      <td className="p-2 font-catalog text-xs whitespace-nowrap text-muted">{number || "—"}</td>
      <td className="p-2">
        <div className="flex items-center gap-3">
          <span
            className={`relative block h-11 shrink-0 overflow-hidden ${cover ? "bg-[#3a3a32]" : "border border-dashed border-signal"}`}
            style={{ width: THUMB_W[type] }}
            title={cover ? undefined : "Missing cover"}
          >
            {cover ? <Image src={cover} alt="" fill sizes="44px" className="object-cover" /> : null}
          </span>
          <span className="flex min-w-0 flex-col">
            <Link href={`/item/${r.id}`} className="font-bold">
              {title}
            </Link>
            <span className="text-[13px] text-[#4a463f]">{sub}</span>
          </span>
        </div>
      </td>
      <td className="p-2 text-sm">
        {[formatOf(r), r.edition].filter(Boolean).join(" · ") || "—"}
        {r.label ? <span className="block text-[13px] text-[#4a463f]">{[r.label, r.spine_number ? `#${r.spine_number}` : null].filter(Boolean).join(" ")}</span> : null}
      </td>
      <td className={`p-2 text-sm ${r.location ? "" : "text-signal"}`}>{r.location || "Not set"}</td>
      <td className="p-2 text-sm">{cond || "—"}</td>
      <td className={`p-2 text-right font-catalog text-xs whitespace-nowrap ${price == null && !r.is_wishlist ? "text-muted" : ""}`}>
        {price == null ? "—" : money(price)}
      </td>
      <td className="p-2 font-catalog text-[11px] whitespace-nowrap">
        <span className="text-signal">{flags}</span>
        {tags.length ? (
          <span className="block">
            {tags.map((t, i) => (
              <span key={t.text} className={t.warn ? "text-signal" : "text-ink"}>
                {i ? " · " : ""}
                {t.text}
              </span>
            ))}
          </span>
        ) : null}
      </td>
      <td className="p-2 font-catalog text-xs whitespace-nowrap text-muted">{shortDate(r.updated_at || r.created_at)}</td>
      <td className="py-2 pr-1 pl-2 text-right whitespace-nowrap">
        <Link href={`/admin/${r.id}/edit`} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
          Edit
        </Link>
        <RowMenu title={title} wish={!!r.is_wishlist} onDuplicate={onDuplicate} onWishlist={onWishlist} onDelete={onDelete} />
      </td>
    </tr>
  );
}

/** Phone list row: checkbox, thumb, title, "No. · format", location / flags, chevron to Edit. */
function PhoneRow({ r, number, checked, onToggle }) {
  const type = mediaTypeOf(r);
  const cover = normalizeCoverUrl(r.cover_url);
  const title = displayTitle(r);
  const flags = [r.is_favorite ? "♥" : null, r.lent_to ? "LENT" : null, r.is_wishlist ? "WISH" : null].filter(Boolean).join(" ");
  return (
    <li className={`flex items-center gap-3 border-b border-rule py-2.5 ${checked ? "-mx-4 bg-[#ebe6da] px-4" : ""}`}>
      <label className="-ml-2 flex h-11 w-9 shrink-0 items-center justify-center">
        <input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Select ${title}`} className="h-[18px] w-[18px] accent-[#111]" />
      </label>
      <span
        className={`relative block h-11 shrink-0 overflow-hidden ${cover ? "bg-[#3a3a32]" : "border border-dashed border-signal"}`}
        style={{ width: THUMB_W[type] }}
      >
        {cover ? <Image src={cover} alt="" fill sizes="44px" className="object-cover" /> : null}
      </span>
      <Link href={`/admin/${r.id}/edit`} className="flex min-w-0 flex-1 items-center gap-2" aria-label={`Edit ${title}`}>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-bold">{title}</span>
          <span className="truncate font-catalog text-[11px] text-muted">
            {[number, [formatOf(r), r.edition].filter(Boolean).join(" · ")].filter(Boolean).join(" · ")}
          </span>
          <span className="truncate text-[13px]">
            <span className={r.location ? "" : "text-signal"}>{r.location || "Not set"}</span>
            {flags ? <span className="ml-2 font-catalog text-[11px] text-signal">{flags}</span> : null}
          </span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="shrink-0 text-muted">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
    </li>
  );
}

/** Phones: black bulk bar fixed right above the tab bar. */
function PhoneBulkBar({ count, pending, locationDraft, setLocationDraft, locations, onApplyLocation, onFavourite, onWishlist, onDelete, onClear }) {
  const btn = "h-11 border border-paper/30 text-sm font-medium disabled:opacity-60";
  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 bg-ink px-4 py-3 text-paper md:hidden"
    >
      <div className="flex items-center justify-between">
        <span className="font-bold">{count} selected</span>
        <button type="button" onClick={onClear} className="min-h-11 px-2 font-catalog text-[13px] text-rule">
          Clear
        </button>
      </div>
      {locationDraft === null ? (
        <div className="grid grid-cols-4 gap-1.5">
          <button type="button" className={btn} disabled={pending} onClick={() => setLocationDraft("")}>
            Location
          </button>
          <button type="button" className={btn} disabled={pending} onClick={onFavourite}>
            Favourite
          </button>
          <button type="button" className={btn} disabled={pending} onClick={onWishlist}>
            Wishlist
          </button>
          <button type="button" className={`${btn} text-[#ff8a80]`} disabled={pending} onClick={onDelete}>
            Delete
          </button>
        </div>
      ) : (
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onApplyLocation();
          }}
        >
          <input
            autoFocus
            value={locationDraft}
            onChange={(e) => setLocationDraft(e.target.value)}
            list="manage-locations-phone"
            aria-label="Location"
            placeholder="Shelf A · Row 2 (empty clears)"
            className="h-11 min-w-0 flex-1 border-0 border-b border-paper bg-transparent text-base text-paper outline-none placeholder:text-rule"
          />
          <datalist id="manage-locations-phone">
            {locations.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
          <button type="submit" className={`${btn} px-3`} disabled={pending}>
            Apply
          </button>
          <button type="button" className="h-11 px-2 text-sm" onClick={() => setLocationDraft(null)}>
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}

/** Phones: Filter · Sort as a bottom sheet. */
function FilterSheet({ children, onClose, count }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Filter and sort">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <div className="absolute inset-x-0 bottom-0 flex max-h-[80dvh] flex-col border-t-2 border-ink bg-paper pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between border-b border-rule px-4 py-2">
          <span className="text-lg font-extrabold tracking-[-0.02em]">Filter · Sort</span>
          <button type="button" onClick={onClose} className="min-h-11 px-2 font-semibold underline underline-offset-4">
            Done
          </button>
        </div>
        {/* 16px text so iOS doesn't zoom when a select opens. */}
        <div className="flex flex-col overflow-y-auto px-4 py-2 font-catalog text-base text-[#3a3731] [&>label]:min-h-12 [&>label]:justify-between [&>label]:border-b [&>label]:border-rule">
          {children}
        </div>
        <div className="px-4 pt-2 pb-4">
          <button type="button" onClick={onClose} className="h-12 w-full bg-ink font-liner font-semibold text-paper">
            Show {count} item{count === 1 ? "" : "s"}
          </button>
        </div>
      </div>
    </div>
  );
}

function RowMenu({ title, wish, onDuplicate, onWishlist, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const item = (labelText, fn, cls = "") => (
    <li>
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          fn();
        }}
        className={`block w-full px-4 py-2.5 text-left text-sm hover:bg-[#ebe6da] ${cls}`}
      >
        {labelText}
      </button>
    </li>
  );
  return (
    <span ref={ref} className="relative ml-2 inline-block">
      <button
        type="button"
        aria-label={`More actions for ${title}`}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="h-11 w-11 text-base font-bold hover:text-signal"
      >
        ···
      </button>
      {open ? (
        <ul className="absolute top-11 right-0 z-20 w-48 border-2 border-ink bg-[#f9f7f2] text-left shadow-[6px_6px_0_rgba(17,17,17,0.12)]">
          {item("Duplicate", onDuplicate)}
          {item(wish ? "Move to collection" : "Move to wishlist", onWishlist)}
          {item("Delete", onDelete, "text-signal border-t border-rule")}
        </ul>
      ) : null}
    </span>
  );
}

function BulkButton({ children, className = "", type = "button", ...props }) {
  return (
    <button type={type} {...props} className={`min-h-11 text-sm font-medium hover:underline disabled:opacity-60 md:min-h-8 ${className}`}>
      {children}
    </button>
  );
}

function PageButton({ children, current, disabled, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-current={current ? "page" : undefined}
      onClick={onClick}
      className={`min-h-11 min-w-8 px-2 md:min-h-8 ${current ? "text-ink underline underline-offset-4" : "hover:text-ink"} disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

function MonoSelect({ label, value, onChange, options }) {
  return (
    <label className="inline-flex min-h-11 items-center gap-1 md:min-h-8">
      <span>{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field-sizing-content max-w-[14rem] cursor-pointer appearance-none truncate bg-transparent text-ink outline-none"
      >
        {options.map((o) => (
          <option key={o.value || "any"} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span aria-hidden="true">▾</span>
    </label>
  );
}

/** "Show 25 · 50 · 100": rows per page. */
function PerPagePicker({ value, onChange }) {
  return (
    <span role="group" aria-label="Rows per page" className="flex items-center gap-1 font-catalog text-xs text-muted">
      <span aria-hidden="true">Show</span>
      {PAGE_SIZES.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={n === value}
          aria-label={`${n} per page`}
          onClick={() => onChange(n)}
          className={`min-h-11 min-w-9 px-1 md:min-h-8 ${n === value ? "font-bold text-ink underline underline-offset-4" : "hover:text-ink"}`}
        >
          {n}
        </button>
      ))}
    </span>
  );
}
