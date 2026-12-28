"use client";
import { Fragment, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SmartSearch from "./SmartSearch";
import CoverArt from "@/components/vault/CoverArt";
import { CopyTags } from "@/components/vault/MediaCard";
import { saveItem, deleteItems } from "@/app/admin-actions";
import { emptyForm, mapIgdbPlatforms } from "@/lib/adminRecords";
import { CONDITION_PRESETS, RELEASE_TYPES, VARIANTS, isUnclassifiedSpecial, suggestFromText, variantLabel } from "@/lib/copy";
import {
  CATEGORIES,
  FORMATS,
  PRINT_FORMATS,
  TABLETOP_PLATFORMS,
  VIDEO_GAME_PLATFORMS,
  isTabletop,
  VIDEO_FORMATS,
  VIDEO_LABELS,
  formatParts,
  joinFormats,
  GRADES,
  PLATFORMS,
  PLAY_STATUSES,
  cardMeta,
  cardSubtitle,
  displayTitle,
  musicFormatGroup,
} from "@/lib/media";

const TYPES = CATEGORIES.map(({ id, label }) => ({ id, label }));
const SOURCE = { music: "MusicBrainz", video: "TMDB", game: "IGDB", print: "Open Library" };
const NOUN = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.noun]));
const FACT_FIELDS = {
  music: ["artist", "album", "year", "genre", "cover_url"],
  video: ["title", "creator", "year", "seasons", "cover_url"],
  game: ["title", "creator", "year", "cover_url"],
  print: ["title", "creator", "year", "cover_url"],
};
// Publisher / label suggestions per type (free text is fine too).
const PRINT_PUBLISHERS = ["Viz Media", "Image Comics", "Marvel", "DC", "Dark Horse", "Fantagraphics", "Drawn & Quarterly", "Kodansha", "Yen Press", "Penguin", "Folio Society"];
const TABLETOP_PUBLISHERS = ["Asmodee", "Stonemaier Games", "Fantasy Flight Games", "Wizards of the Coast", "CMON", "Days of Wonder", "Z-Man Games", "Ravensburger"];

const label = "font-catalog text-xs text-muted";
const underlineInput =
  "h-10 w-full border-0 border-b border-ink bg-transparent p-0 text-base text-ink outline-none md:text-[15px] focus-visible:border-b-2 aria-[invalid=true]:border-signal";

/**
 * Add (mode="new") and Edit (mode="edit") for every media type, per the Admin — Add board.
 * Server actions do the writes; this component only manages form state.
 */
export default function ItemForm({
  mode = "new",
  initialForm,
  initialType = "music",
  nextNumbers = {},
  itemNumber = "",
  locations = [],
  enabledTypes = ["music", "video", "game", "print"],
  musicSources = ["musicbrainz"],
}) {
  const router = useRouter();
  const editing = mode === "edit";
  const [form, setForm] = useState(() => initialForm || emptyForm(initialType));
  const [picked, setPicked] = useState(null); // { key, source facts } from a lookup
  const [manual, setManual] = useState(() => editing && !hasExternalId(initialForm));
  const [label_, setLabel] = useState(""); // record label from MusicBrainz (display only)
  const [suggested, setSuggested] = useState([]);
  const [coverStatus, setCoverStatus] = useState("");
  const [errors, setErrors] = useState({});
  const [duplicate, setDuplicate] = useState(null);
  const [notice, setNotice] = useState(null);
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const [searchKey, setSearchKey] = useState(0); // remounts the search box on reset
  const topRef = useRef(null);

  const type = form.media_type;
  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setDuplicate(null);
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[k];
      return next;
    });
  };

  const hasFacts =
    manual || !!picked || (editing && FACT_FIELDS[type].some((k) => form[k])) || Object.keys(errors).some((k) => FACT_FIELDS[type].includes(k));
  const factsEditable = manual || Object.keys(errors).some((k) => FACT_FIELDS[type].includes(k));

  function switchType(next) {
    if (editing || next === type) return;
    setForm(emptyForm(next));
    setPicked(null);
    setManual(false);
    setSuggested([]);
    setErrors({});
    setDuplicate(null);
    setLabel("");
    setCoverStatus("");
  }

  // ── Picking a lookup result ────────────────────────────────────────────────────────
  async function onPick(r) {
    setDuplicate(null);
    setManual(false);
    setErrors({});
    if (type === "music" && r.source === "discogs") {
      setPicked({ key: `d-${r.discogs_id}` });
      setLabel([r.label, r.catno].filter(Boolean).join(" · "));
      setForm((f) => ({
        ...f,
        artist: r.artist || "",
        album: r.album || "",
        year: r.year ? String(r.year) : "",
        genre: f.genre || r.genre || "",
        discogs_id: r.discogs_id ? String(r.discogs_id) : "",
        musicbrainz_release_id: "",
        format: f.format || r.format_group || "",
        cover_url: r.cover_url || "",
        // Pressing: label, catalogue number and country, unless you've typed one.
        edition: f.edition || [r.label, r.catno, r.country].filter(Boolean).join(" · "),
        // Discogs format notes ("Limited Edition, Numbered, Red…") pre-tick the copy details.
        variants: [...new Set([...(f.variants || []), ...(r.variants || [])])],
        release_type: r.release_type || f.release_type,
      }));
      setCoverStatus(r.cover_url ? "found" : "missing");
      return;
    }

    if (type === "music") {
      setPicked({ key: r.musicbrainz_release_id });
      setLabel(r.label || "");
      setForm((f) => ({
        ...f,
        artist: r.artist || "",
        album: r.album || "",
        year: r.year ? String(r.year) : "",
        musicbrainz_release_id: r.musicbrainz_release_id,
        // Keep a format already chosen; otherwise use the release's.
        format: f.format || r.format_group || "",
        cover_url: "",
      }));
      setCoverStatus("loading");
      const p = new URLSearchParams({ id: r.musicbrainz_release_id, artist: r.artist || "", album: r.album || "" });
      if (r.release_group_id) p.set("rg", r.release_group_id);
      try {
        const res = await fetch(`/api/lookup/music?${p}`);
        const body = await res.json().catch(() => ({}));
        const url = body?.result?.cover_url || "";
        setForm((f) => (f.musicbrainz_release_id === r.musicbrainz_release_id ? { ...f, cover_url: url } : f));
        setCoverStatus(url ? "found" : "missing");
      } catch {
        setCoverStatus("missing");
      }
      return;
    }

    if (type === "video") {
      setPicked({ key: `${r.tmdb_type}-${r.tmdb_id}` });
      const apply = (v) =>
        setForm((f) => ({
          ...f,
          title: v.title || "",
          creator: v.creator || f.creator || "",
          year: v.year ? String(v.year) : "",
          cover_url: v.cover_url || "",
          tmdb_id: v.tmdb_id ? String(v.tmdb_id) : "",
          tmdb_type: v.tmdb_type || "",
          sub_type: v.sub_type === "tv" ? "tv" : "movie",
          seasons: v.seasons || f.seasons || "",
        }));
      apply(r);
      setCoverStatus(r.cover_url ? "found" : "missing");
      // Search results don't include the director / showrunner or seasons.
      try {
        const res = await fetch(`/api/lookup/video?id=${r.tmdb_id}&type=${r.tmdb_type}`);
        const body = await res.json().catch(() => ({}));
        if (res.ok && body.result) apply({ ...r, ...body.result });
      } catch {
        // Keep the basic details.
      }
      return;
    }

    if (type === "print") {
      setPicked({ key: r.openlibrary_id || r.isbn });
      setForm((f) => ({
        ...f,
        title: r.title || "",
        creator: r.creator || "",
        year: r.year ? String(r.year) : "",
        cover_url: r.cover_url || "",
        openlibrary_id: r.openlibrary_id || "",
        isbn: r.isbn || f.isbn || "",
        label: f.label || r.publisher || "",
        format: f.format || r.format || "",
      }));
      setCoverStatus(r.cover_url ? "found" : "missing");
      return;
    }

    setPicked({ key: String(r.igdb_id) });
    const platforms = mapIgdbPlatforms(r.platforms);
    setSuggested(platforms);
    setForm((f) => ({
      ...f,
      title: r.title || "",
      creator: r.creator || "",
      year: r.year ? String(r.year) : "",
      cover_url: r.cover_url || "",
      igdb_id: r.igdb_id ? String(r.igdb_id) : "",
      platform: f.platform || (platforms.length === 1 ? platforms[0] : ""),
    }));
    setCoverStatus(r.cover_url ? "found" : "missing");
  }

  async function findCover() {
    if (!form.artist || !form.album) {
      setErrors((e) => ({ ...e, cover_url: "Enter the artist and album first." }));
      return;
    }
    setCoverStatus("loading");
    try {
      const res = await fetch(`/api/cover?artist=${encodeURIComponent(form.artist)}&album=${encodeURIComponent(form.album)}`);
      const { image } = await res.json();
      if (image) set({ cover_url: image });
      setCoverStatus(image ? "found" : "missing");
    } catch {
      setCoverStatus("missing");
    }
  }

  // ── Saving ─────────────────────────────────────────────────────────────────────────
  async function save(next, { allowDuplicate = false } = {}) {
    setSaving(true);
    setFailure("");
    setNotice(null);
    const res = await saveItem(form, { allowDuplicate });
    setSaving(false);
    if (res.ok) {
      if (next === "another") {
        setNotice({ text: `Saved “${displayTitle(form)}”. Add the next one.`, href: `/item/${res.id}` });
        // Keep what's usually the same across a batch: shelf, format/platform, date, shop, label.
        setForm({
          ...emptyForm(type),
          location: form.location,
          format: form.format,
          platform: form.platform,
          acquired_on: form.acquired_on,
          purchased_from: form.purchased_from,
          label: form.label, // a run of Criterions / GKIDS releases
        });
        setPicked(null);
        setManual(false);
        setSuggested([]);
        setLabel("");
        setCoverStatus("");
        setDuplicate(null);
        setSearchKey((k) => k + 1);
        topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        router.refresh(); // next catalogue number
      } else {
        router.push(`/item/${res.id}`);
        router.refresh();
      }
      return;
    }
    if (res.errors) {
      setErrors(res.errors);
      if (Object.keys(res.errors).some((k) => FACT_FIELDS[type].includes(k))) setManual(true);
      const first = Object.keys(res.errors)[0];
      requestAnimationFrame(() => document.getElementById(`f-${first}`)?.focus());
      return;
    }
    if (res.duplicate) {
      setDuplicate({ ...res.duplicate, next });
      return;
    }
    setFailure(res.error || "Couldn't save. Try again.");
  }

  async function onDelete() {
    if (!window.confirm(`Delete “${displayTitle(form)}” from your vault? This can't be undone.`)) return;
    const res = await deleteItems([form.id]);
    if (res.ok) {
      router.push("/admin/manage");
      router.refresh();
    } else setFailure(res.error || "Couldn't delete.");
  }

  // ── Preview card data ──────────────────────────────────────────────────────────────
  const previewItem = { ...form, id: form.id || "preview" };
  const previewNo = form.is_wishlist ? "Wishlist" : editing ? itemNumber : nextNumbers[type] || "";

  const cancelHref = editing ? `/item/${form.id}` : "/admin/manage";

  return (
    <div ref={topRef} className="scroll-mt-6">
      {/* Phones: full-screen editor with its own top bar (the site header and tab bar hide). */}
      <div
        data-mobile-topbar
        className="-mx-4 flex min-h-[56px] items-center justify-between border-b-2 border-ink px-1 md:hidden"
      >
        <Link href={cancelHref} className="inline-flex min-h-11 w-20 items-center px-3 font-medium">
          Cancel
        </Link>
        <span className="font-bold">{editing ? "Edit" : "Add to catalogue"}</span>
        <span className="w-20" aria-hidden="true" />
      </div>
      {notice ? (
        <div role="status" className="mt-6 flex flex-wrap items-center gap-3 border border-ink px-4 py-3 text-sm">
          <span>{notice.text}</span>
          <Link href={notice.href} className="underline underline-offset-4">
            View it
          </Link>
        </div>
      ) : null}

      {/* 01 — What is it? */}
      {!editing ? (
        <section className="flex flex-wrap items-baseline gap-x-9 gap-y-3 border-t-2 border-ink pt-4 pb-6">
          <span className={`${label} w-[150px]`}>01 — What is it?</span>
          <div role="tablist" aria-label="Media type" className="flex flex-wrap gap-5 md:gap-7">
            {[...enabledTypes, ...(enabledTypes.includes(type) ? [] : [type])]
              .map((id) => TYPES.find((t) => t.id === id))
              .filter(Boolean)
              .map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={type === t.id}
                onClick={() => switchType(t.id)}
                className={`text-[clamp(36px,6vw,52px)] leading-[0.95] font-extrabold tracking-[-0.05em] ${
                  type === t.id ? "text-ink" : "text-faint hover:text-muted"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section
        className={`grid grid-cols-1 gap-9 pt-4 lg:grid-cols-[300px_minmax(0,1fr)_232px] ${
          editing ? "border-t-2 border-ink" : "border-t border-ink"
        }`}
      >
        {/* 02 — Find it */}
        <SmartSearch
          key={`${type}-${searchKey}`}
          type={type}
          pickedKey={picked?.key}
          sources={type === "music" ? musicSources : null}
          onPick={onPick}
          onManual={() => {
            setManual(true);
            setPicked(null);
            requestAnimationFrame(() => document.getElementById(`f-${FACT_FIELDS[type][0]}`)?.focus());
          }}
        />

        <div className="flex min-w-0 flex-col gap-[22px]">
          {/* 03 — About it */}
          <div className="flex flex-col">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2">
              <span className={label}>03 — About the {NOUN[type]}</span>
              {hasFacts && !factsEditable ? (
                <span className="font-catalog text-[11px] text-muted">
                  {picked || hasExternalId(form) ? `from ${SOURCE[type]}` : "entered manually"} ·{" "}
                  <button type="button" onClick={() => setManual(true)} className="underline hover:text-signal">
                    edit
                  </button>
                </span>
              ) : null}
            </div>

            {!hasFacts ? (
              <p className="border-t border-rule pt-3 text-sm text-muted">
                Search {SOURCE[type]} on the left and pick a match, or enter the details manually.
              </p>
            ) : factsEditable ? (
              <FactInputs type={type} form={form} set={set} errors={errors} onFindCover={findCover} coverStatus={coverStatus} />
            ) : (
              // Phones: a small cover beside the facts (the preview card is desktop-only).
              <div className="flex gap-3">
                {form.cover_url ? (
                  <div className="w-[72px] shrink-0 pt-2.5 lg:hidden">
                    <CoverArt key={form.cover_url} item={previewItem} sizes="72px" />
                  </div>
                ) : null}
                <div className="min-w-0 flex-1">
                  <FactRows type={type} form={form} label={label_} coverStatus={coverStatus} />
                </div>
              </div>
            )}
          </div>

          {/* 04 — Your copy */}
          <YourCopy type={type} form={form} set={set} errors={errors} suggested={suggested} locations={locations} />
          <CopyDetails type={type} form={form} set={set} />
        </div>

        {/* Preview */}
        <aside className="hidden flex-col gap-3 lg:flex" aria-label="Preview">
          <span className={label}>Preview</span>
          <div className="flex flex-col gap-2.5 border border-rule bg-[#f9f7f2] p-4">
            <CoverArt key={form.cover_url || "none"} item={previewItem} sizes="200px" />
            <div className="flex justify-between gap-2 border-t border-rule pt-2 font-catalog text-[11px] text-muted">
              <span>{previewNo}</span>
              <span className={`truncate ${type === "video" && /\b4K UHD\b/.test(form.format || "") ? "text-signal" : ""}`}>
                {cardMeta(previewItem)}
              </span>
            </div>
            <div className="-mt-1 flex flex-col gap-0.5">
              <span className="font-bold">{displayTitle(previewItem)}</span>
              <span className="text-sm text-[#4a463f]">{cardSubtitle(previewItem)}</span>
              <CopyTags item={previewItem} />
            </div>
          </div>
          {!editing && !form.is_wishlist && previewNo ? (
            <span className="font-catalog text-[11px] leading-normal text-muted">{previewNo} will be the next catalogue number.</span>
          ) : null}
        </aside>
      </section>

      {/* Phones: room so the last fields scroll clear of the sticky save bar. */}
      <div aria-hidden="true" className="h-40 md:hidden" />

      {/* Footer. Phones: a sticky save bar (with any warning above the buttons). */}
      <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t-2 max-md:border-ink max-md:bg-paper max-md:px-[max(1rem,env(safe-area-inset-left))] max-md:pt-2.5 max-md:pb-[calc(10px+env(safe-area-inset-bottom))]">
      {duplicate ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-5 gap-y-1 border-2 border-signal px-3 py-2 md:mt-8 md:gap-y-2 md:px-4 md:py-3">
          <span className="font-semibold">{duplicate.message}</span>
          <button
            type="button"
            onClick={() => save(duplicate.next, { allowDuplicate: true })}
            className="min-h-11 font-semibold underline underline-offset-4 hover:text-signal"
          >
            Add another copy
          </button>
          <Link href={`/item/${duplicate.id}`} className="min-h-11 content-center underline underline-offset-4">
            View the one you own
          </Link>
        </div>
      ) : null}
      {failure ? (
        <p role="alert" className="pb-1 text-sm text-signal md:mt-6 md:pb-0">
          {failure}
        </p>
      ) : null}
      {Object.keys(errors).length ? (
        <p role="alert" className="pb-1 text-sm text-signal md:mt-6 md:pb-0">
          Check the highlighted fields.
        </p>
      ) : null}

      {/* Phones: what this will save as. */}
      <div className="flex justify-between gap-3 pb-2 font-catalog text-[11px] text-muted md:hidden">
        <span>{previewNo ? (editing ? previewNo : `Saves as ${previewNo}`) : ""}</span>
        <span className="truncate">{cardMeta(previewItem)}</span>
      </div>

      <div className="flex items-center gap-2 md:mt-8 md:flex-wrap md:justify-end md:gap-3.5 md:border-t-2 md:border-ink md:pt-4">
        <Link
          href={cancelHref}
          className="mr-auto hidden min-h-11 items-center font-medium underline underline-offset-4 md:inline-flex"
        >
          Cancel
        </Link>
        {editing ? (
          <button type="button" onClick={onDelete} className="min-h-11 px-2 font-medium text-signal underline underline-offset-4">
            Delete
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => save("another")}
            className="h-12 flex-1 border border-ink px-3 font-semibold hover:bg-ink/5 disabled:opacity-60 md:flex-none md:px-[18px]"
          >
            <span className="md:hidden">Save + another</span>
            <span className="hidden md:inline">Save and add another</span>
          </button>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={() => save("view")}
          className="h-12 flex-1 bg-ink px-3 font-semibold text-paper hover:bg-signal disabled:opacity-60 md:flex-none md:px-[22px]"
        >
          {saving ? "Saving…" : editing ? "Save changes" : "Save to catalogue"}
        </button>
      </div>
      </div>
    </div>
  );
}

function hasExternalId(f) {
  return !!(f && (f.musicbrainz_release_id || f.discogs_id || f.tmdb_id || f.igdb_id || f.openlibrary_id));
}

// ── Step 03 pieces ───────────────────────────────────────────────────────────────────

function FactRows({ type, form, label: recordLabel, coverStatus }) {
  const coverText =
    coverStatus === "loading"
      ? "Finding cover…"
      : form.cover_url
        ? `${type === "music" ? "Cover Art Archive" : SOURCE[type]} ✓`
        : "No cover found";
  const rows =
    type === "music"
      ? [
          ["Artist", form.artist],
          ["Album", form.album],
          ["Year", form.year],
          ["Label", recordLabel],
          ["Genre", form.genre],
          ["Cover", coverText],
        ]
      : type === "video"
        ? [
            ["Title", form.title],
            ["Type", form.sub_type === "tv" ? "TV series" : "Film"],
            [form.sub_type === "tv" ? "Showrunner" : "Director", form.creator],
            ["Year", form.year],
            ["Seasons", form.sub_type === "tv" ? form.seasons : ""],
            ["Poster", coverText],
          ]
        : type === "print"
          ? [
              ["Title", form.title],
              ["Author", form.creator],
              ["Year", form.year],
              ["Publisher", form.label],
              ["ISBN", form.isbn],
              ["Cover", coverText],
            ]
          : [
              ["Title", form.title],
              ["Developer", form.creator],
              ["Year", form.year],
              ["Cover", coverText],
            ];
  return (
    <dl>
      {rows
        .filter(([k, v]) => v || ["Cover", "Poster"].includes(k))
        .map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-t border-rule py-2.5">
            <dt className="font-catalog text-xs text-muted">{k}</dt>
            <dd className={`text-right font-semibold ${v === "No cover found" ? "text-signal" : ""}`}>{v}</dd>
          </div>
        ))}
    </dl>
  );
}

function FactInputs({ type, form, set, errors, onFindCover, coverStatus }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 border-t border-rule pt-3 md:gap-x-6">
      {type === "music" ? (
        <>
          <Field name="artist" label="Artist *" form={form} set={set} errors={errors} />
          <Field name="album" label="Album *" form={form} set={set} errors={errors} />
          <Field name="year" label="Year" form={form} set={set} errors={errors} inputMode="numeric" />
          <Field name="genre" label="Genre" form={form} set={set} errors={errors} placeholder="e.g. Jazz, Hip-Hop" />
        </>
      ) : (
        <>
          <Field name="title" label="Title *" form={form} set={set} errors={errors} className="col-span-2" />
          {type === "video" ? (
            <fieldset className="col-span-2 flex flex-col gap-1">
              <legend className={label}>Type</legend>
              <div className="flex gap-6">
                {[
                  ["movie", "Film"],
                  ["tv", "TV series"],
                ].map(([v, l]) => (
                  <label key={v} className="flex min-h-11 items-center gap-2 font-medium">
                    <input
                      type="radio"
                      name="sub_type"
                      checked={form.sub_type === v}
                      onChange={() => set({ sub_type: v })}
                      className="h-[18px] w-[18px] accent-[#111]"
                    />
                    {l}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <Field
            name="creator"
            label={
              type === "print"
                ? "Author / artist"
                : type === "game"
                  ? isTabletop(form) ? "Designer" : "Developer / designer"
                  : form.sub_type === "tv" ? "Showrunner" : "Director"
            }
            form={form}
            set={set}
            errors={errors}
          />
          <Field name="year" label="Year" form={form} set={set} errors={errors} inputMode="numeric" />
          {type === "video" && form.sub_type === "tv" ? (
            <Field name="seasons" label="Seasons" form={form} set={set} errors={errors} placeholder="e.g. 1–5" />
          ) : null}
        </>
      )}
      <div className="col-span-2 flex items-end gap-3">
        <Field
          name="cover_url"
          label={type === "video" ? "Poster image link" : "Cover image link"}
          form={form}
          set={set}
          errors={errors}
          className="flex-1"
          placeholder="https://…"
        />
        {type === "music" ? (
          <button
            type="button"
            onClick={onFindCover}
            className="mb-0.5 h-10 shrink-0 border border-ink px-3 text-sm font-semibold hover:bg-ink/5"
          >
            {coverStatus === "loading" ? "Finding…" : "Find cover"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

// ── Step 04 ──────────────────────────────────────────────────────────────────────────

function YourCopy({ type, form, set, errors, suggested, locations }) {
  const isGame = type === "game";
  // Video is multi-select: a combo pack is stored as "4K UHD + Blu-ray + Digital".
  const multi = type === "video";
  const parts = multi ? formatParts(form.format) : [];
  const options = isGame
    ? PLATFORMS
    : multi
      ? [...VIDEO_FORMATS, ...parts.filter((p) => !VIDEO_FORMATS.includes(p))]
      : type === "print"
        ? [...PRINT_FORMATS, ...(form.format && !PRINT_FORMATS.includes(form.format) ? [form.format] : [])]
        : FORMATS[type];
  // Music formats are stored granularly ("LP", "7-inch single"); the control shows the group
  // and only overwrites the stored value when you pick a different group.
  const selected = isGame ? form.platform : type === "music" ? (form.format ? musicFormatGroup(form.format) : "") : form.format;
  const isOn = (o) => (multi ? parts.includes(o) : selected === o);
  const choose = (o) => {
    if (isGame) set({ platform: o });
    else if (multi) set({ format: joinFormats(parts.includes(o) ? parts.filter((p) => p !== o) : [...parts, o]) });
    else if (type === "music" && form.format && musicFormatGroup(form.format) === o) return;
    else set({ format: o });
  };
  const errKey = isGame ? "platform" : "format";

  return (
    <div className="flex flex-col gap-3.5">
      <span className={`${label} border-b border-ink pb-2`}>04 — Your copy</span>

      <div className="flex flex-col gap-2">
        <span id="fmt-label" className={label}>
          {isGame ? "Platform *" : multi ? "Format * · pick every disc in the case" : "Format *"}
          {type === "music" && form.format && !FORMATS.music.includes(form.format) ? ` · stored as “${form.format}”` : ""}
        </span>
        <div
          role={multi ? "group" : "radiogroup"}
          aria-labelledby="fmt-label"
          aria-invalid={!!errors[errKey]}
          id={`f-${errKey}`}
          tabIndex={-1}
          className={`flex flex-wrap self-start pt-px pl-px max-md:grid max-md:grid-cols-3 max-md:self-stretch ${errors[errKey] ? "outline outline-1 outline-signal" : ""}`}
        >
          {options.map((o) => {
            const on = isOn(o);
            return (
              <Fragment key={o}>
              {/* Consoles on one row, tabletop on the next. */}
              {isGame && o === TABLETOP_PLATFORMS[0] ? <span aria-hidden="true" className="basis-full max-md:col-span-3" /> : null}
              <button
                key={o}
                type="button"
                role={multi ? undefined : "radio"}
                aria-checked={multi ? undefined : on}
                aria-pressed={multi ? on : undefined}
                onClick={() => choose(o)}
                className={`-mt-px -ml-px h-11 border border-ink px-4 text-sm font-semibold md:h-10 ${
                  on ? "bg-ink text-paper" : "hover:bg-ink/5"
                } ${isGame && suggested.length && !suggested.includes(o) ? "text-muted" : ""}`}
              >
                {o}
              </button>
              </Fragment>
            );
          })}
        </div>
        {multi && parts.length > 1 ? (
          <span className="font-catalog text-[11px] text-muted">Saved as “{form.format}”</span>
        ) : null}
        {isGame && suggested.length > 1 ? (
          <span className="font-catalog text-[11px] text-muted">Released on: {suggested.join(", ")}</span>
        ) : null}
        <FieldError name={errKey} errors={errors} />
      </div>

      {/* Two columns on phones too; dates, editions, shops and links span both. */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 md:gap-x-6">
        {type === "music" ? (
          <>
            <Field name="edition" className="max-sm:col-span-2" label="Pressing" form={form} set={set} errors={errors} placeholder="e.g. Mono reissue" />
            <Field name="quantity" label="Copies" form={form} set={set} errors={errors} inputMode="numeric" />
            <SelectField name="media_grade" label="Media grade" form={form} set={set} options={["", ...GRADES]} />
            <SelectField name="sleeve_grade" label="Sleeve grade" form={form} set={set} options={["", ...GRADES]} />
            <LocationField form={form} set={set} errors={errors} locations={locations} />
            <Field name="acquired_on" className="max-sm:col-span-2" label="Acquired on" type="date" form={form} set={set} errors={errors} />
            <Field name="price_paid" label="Price paid" form={form} set={set} errors={errors} inputMode="decimal" placeholder="$" />
            <Field name="purchased_from" className="max-sm:col-span-2" label="Purchased from" form={form} set={set} errors={errors} placeholder="Shop, website, seller" />
            <Field name="spotify_url" className="max-sm:col-span-2" label="Spotify link" type="url" form={form} set={set} errors={errors} placeholder="https://open.spotify.com/…" />
          </>
        ) : type === "video" ? (
          <>
            <LabelField form={form} set={set} errors={errors} label="Label / distributor" placeholder="Criterion Collection, GKIDS, Arrow…" options={VIDEO_LABELS} />
            <Field name="spine_number" label="Spine no." form={form} set={set} errors={errors} inputMode="numeric" placeholder={/criterion/i.test(form.label) ? "e.g. 1234" : "If the label numbers its releases"} />
            <Field name="edition" className="max-sm:col-span-2" label="Edition" form={form} set={set} errors={errors} placeholder="Steelbook, 4K restoration…" />
            <Field name="disc_count" label="Discs" form={form} set={set} errors={errors} inputMode="numeric" />
            <Field name="hdr" label="HDR" form={form} set={set} errors={errors} placeholder="Dolby Vision, HDR10" />
            <Field name="audio" label="Audio" form={form} set={set} errors={errors} placeholder="Dolby Atmos" />
            <Field name="region" label="Region" form={form} set={set} errors={errors} placeholder="Free / A / B" />
            <ConditionField form={form} set={set} errors={errors} placeholder="Sealed, Like new…" />
            <LocationField form={form} set={set} errors={errors} locations={locations} />
            <Field name="acquired_on" className="max-sm:col-span-2" label="Acquired on" type="date" form={form} set={set} errors={errors} />
            <Field name="price_paid" label="Price paid" form={form} set={set} errors={errors} inputMode="decimal" placeholder="$" />
            <Field name="purchased_from" className="max-sm:col-span-2" label="Purchased from" form={form} set={set} errors={errors} placeholder="Shop, website, seller" />
          </>
        ) : type === "print" ? (
          <>
            <LabelField form={form} set={set} errors={errors} label="Publisher" placeholder="Viz Media, Penguin, Image…" options={PRINT_PUBLISHERS} />
            <Field name="issue" label="Issue / volume" form={form} set={set} errors={errors} placeholder="#12, Vol. 3" />
            <Field name="isbn" label="ISBN" form={form} set={set} errors={errors} inputMode="numeric" placeholder="978…" />
            <Field name="edition" className="max-sm:col-span-2" label="Edition" form={form} set={set} errors={errors} placeholder="First edition, 2nd printing…" />
            <Field name="quantity" label="Copies" form={form} set={set} errors={errors} inputMode="numeric" />
            <ConditionField form={form} set={set} errors={errors} placeholder="Like new, Good, CGC 9.8…" />
            <LocationField form={form} set={set} errors={errors} locations={locations} />
            <Field name="acquired_on" className="max-sm:col-span-2" label="Acquired on" type="date" form={form} set={set} errors={errors} />
            <Field name="price_paid" label="Price paid" form={form} set={set} errors={errors} inputMode="decimal" placeholder="$" />
            <Field name="purchased_from" className="max-sm:col-span-2" label="Purchased from" form={form} set={set} errors={errors} placeholder="Shop, website, seller" />
          </>
        ) : (
          <>
            {isTabletop(form) ? (
              <LabelField form={form} set={set} errors={errors} label="Publisher" placeholder="Stonemaier, Asmodee…" options={TABLETOP_PUBLISHERS} />
            ) : null}
            <Field name="edition" className="max-sm:col-span-2" label="Edition" form={form} set={set} errors={errors} placeholder={isTabletop(form) ? "Kickstarter, Deluxe, 2nd edition…" : "Standard, Collector's…"} />
            <SelectField
              name="play_status"
              label="Status"
              form={form}
              set={set}
              options={PLAY_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
            />
            <ConditionField form={form} set={set} errors={errors} placeholder="Sealed, Good…" />
            <LocationField form={form} set={set} errors={errors} locations={locations} />
            <Field name="acquired_on" className="max-sm:col-span-2" label="Acquired on" type="date" form={form} set={set} errors={errors} />
            <Field name="price_paid" label="Price paid" form={form} set={set} errors={errors} inputMode="decimal" placeholder="$" />
            <Field name="purchased_from" className="max-sm:col-span-2" label="Purchased from" form={form} set={set} errors={errors} placeholder="Shop, website, seller" />
          </>
        )}
        <Field name="lent_to" label="Lent to" form={form} set={set} errors={errors} placeholder="Name, if it's out" />
      </div>

      <label className="flex flex-col gap-1">
        <span className={label}>Notes</span>
        <textarea
          rows={2}
          value={form.notes}
          onChange={(e) => set({ notes: e.target.value })}
          placeholder={
            type === "music"
              ? "Signed, colour vinyl, where you found it…"
              : type === "print"
                ? "Signed, dust jacket, where you found it…"
                : isTabletop(form)
                  ? "Sleeved, expansions included, missing pieces…"
                  : "Where you found it, what's in the case…"
          }
          className="resize-y border-0 border-b border-ink bg-transparent py-1.5 text-base text-ink outline-none md:text-[15px] focus-visible:border-b-2"
        />
      </label>

      <div className="flex flex-wrap gap-x-7">
        <Check name="is_favorite" label="Favourite" form={form} set={set} accent="#c0271b" />
        <Check name="is_wishlist" label="Wishlist (don't own yet)" form={form} set={set} />
      </div>
    </div>
  );
}

// ── What makes this copy special ─────────────────────────────────────────────────────

function CopyDetails({ type, form, set }) {
  const [custom, setCustom] = useState("");
  const chips = VARIANTS[type] || [];
  const selected = form.variants || [];
  const extra = selected.filter((v) => !chips.includes(v)); // custom chips
  const toggle = (id) => set({ variants: selected.includes(id) ? selected.filter((v) => v !== id) : [...selected, id] });
  const addCustom = () => {
    const v = custom.trim();
    if (v && !selected.includes(v)) set({ variants: [...selected, v] });
    setCustom("");
  };
  const showNumber = selected.includes("limited") || selected.includes("numbered") || !!form.edition_number;

  // Suggestions from the notes (e.g. "Bootleg pressing", "Signed", "Ruby vinyl").
  const hint = suggestFromText(form.notes, type);
  const newVariants = hint.variants.filter((v) => !selected.includes(v));
  const newRelease = hint.release_type && hint.release_type !== form.release_type ? hint.release_type : null;
  const newNumber = hint.edition_number && !form.edition_number ? hint.edition_number : null;
  const hasHint = newVariants.length || newRelease || newNumber;

  return (
    <div className="flex flex-col gap-3.5">
      <span className={`${label} border-b border-ink pb-2`}>05 — What makes this copy special</span>

      {isUnclassifiedSpecial(form) ? (
        <p className="flex flex-wrap items-center gap-x-3 border border-rule px-3 py-2 text-sm">
          <span>Marked “Special” in the classic admin. Choose what makes it special below.</span>
          <button type="button" onClick={() => set({ is_special: false })} className="min-h-11 underline underline-offset-4 hover:text-signal">
            It&apos;s not special
          </button>
        </p>
      ) : null}

      {hasHint ? (
        <p role="status" className="flex flex-wrap items-center gap-x-3 border border-ink px-3 py-2 text-sm">
          <span>
            Your notes mention:{" "}
            <strong>
              {[
                ...(newRelease ? [RELEASE_TYPES.find((t) => t.id === newRelease)?.label] : []),
                ...newVariants.map(variantLabel),
                ...(newNumber ? [`No. ${newNumber}`] : []),
              ].join(", ")}
            </strong>
          </span>
          <button
            type="button"
            onClick={() =>
              set({
                variants: [...selected, ...newVariants],
                ...(newRelease ? { release_type: newRelease } : null),
                ...(newNumber ? { edition_number: newNumber } : null),
              })
            }
            className="min-h-11 font-semibold underline underline-offset-4 hover:text-signal"
          >
            Apply
          </button>
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <span id="release-label" className={label}>
          Release
        </span>
        <div role="radiogroup" aria-labelledby="release-label" className="flex flex-wrap self-start pt-px pl-px">
          {RELEASE_TYPES.map((t) => {
            const on = (form.release_type || "official") === t.id;
            const warn = t.id === "unofficial" || t.id === "reproduction";
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ release_type: t.id })}
                className={`-mt-px -ml-px h-11 border border-ink px-3.5 text-sm font-semibold md:h-10 ${
                  on ? (warn ? "bg-signal text-paper" : "bg-ink text-paper") : "hover:bg-ink/5"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span id="variants-label" className={label}>
          Copy details · tap all that apply
        </span>
        <div role="group" aria-labelledby="variants-label" className="flex flex-wrap gap-2">
          {[...chips, ...extra].map((id) => {
            const on = selected.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(id)}
                className={`min-h-11 border px-3 text-sm font-medium md:min-h-9 ${
                  on ? "border-ink bg-ink text-paper" : "border-rule hover:border-ink"
                }`}
              >
                {on ? "✓ " : ""}
                {variantLabel(id)}
              </button>
            );
          })}
        </div>
        <div className="flex items-end gap-2">
          <label className="flex flex-1 flex-col gap-1" htmlFor="f-custom-variant">
            <span className="sr-only">Add your own detail</span>
            <input
              id="f-custom-variant"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom();
                }
              }}
              placeholder="+ Add your own (e.g. Obi strip, Japanese press)"
              className={underlineInput}
            />
          </label>
          <button type="button" onClick={addCustom} className="mb-0.5 h-10 shrink-0 border border-ink px-3 text-sm font-semibold hover:bg-ink/5">
            Add
          </button>
        </div>
      </div>

      {showNumber ? (
        <Field
          name="edition_number"
          label="Number (e.g. 142 / 500)"
          form={form}
          set={set}
          errors={{}}
          placeholder="142 / 500"
          className="sm:max-w-[50%]"
        />
      ) : null}
    </div>
  );
}

function ConditionField({ form, set, errors, placeholder }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Field name="condition" label="Condition" form={form} set={set} errors={errors} placeholder={placeholder} />
      <div className="flex flex-wrap gap-1.5" aria-label="Condition presets" role="group">
        {CONDITION_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={form.condition === c}
            onClick={() => set({ condition: c })}
            className={`min-h-9 border px-2 font-catalog text-[11px] ${form.condition === c ? "border-ink bg-ink text-paper" : "border-rule hover:border-ink"}`}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Field helpers ────────────────────────────────────────────────────────────────────

function Field({ name, label: text, form, set, errors, type = "text", className = "", placeholder, inputMode, list }) {
  const id = `f-${name}`;
  const err = errors?.[name];
  return (
    <label className={`flex flex-col gap-1 ${className}`} htmlFor={id}>
      <span className={label}>{text}</span>
      <input
        id={id}
        type={type}
        value={form[name] ?? ""}
        onChange={(e) => set({ [name]: e.target.value })}
        placeholder={placeholder}
        inputMode={inputMode}
        list={list}
        aria-invalid={!!err}
        aria-describedby={err ? `${id}-err` : undefined}
        className={underlineInput}
      />
      <FieldError name={name} errors={errors} />
    </label>
  );
}

function FieldError({ name, errors }) {
  const err = errors?.[name];
  if (!err) return null;
  return (
    <span id={`f-${name}-err`} className="text-[13px] text-signal">
      {err}
    </span>
  );
}

function LabelField({ form, set, errors, label: text, placeholder, options }) {
  return (
    <div className="flex flex-col">
      <Field name="label" label={text} form={form} set={set} errors={errors} placeholder={placeholder} list="f-label-list" />
      <datalist id="f-label-list">
        {options.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
    </div>
  );
}

function LocationField({ form, set, errors, locations }) {
  return (
    <div className="flex flex-col">
      <Field
        name="location"
        label="Location"
        form={form}
        set={set}
        errors={errors}
        placeholder="Shelf A · Row 2"
        list="f-location-list"
      />
      {/* Suggest locations already used in the vault. */}
      <datalist id="f-location-list">
        {locations.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
    </div>
  );
}

function SelectField({ name, label: text, form, set, options }) {
  const id = `f-${name}`;
  const values = options.map((o) => (typeof o === "string" ? { value: o, label: o || "—" } : o));
  if (form[name] && !values.some((o) => o.value === form[name])) values.push({ value: form[name], label: form[name] });
  return (
    <label className="flex flex-col gap-1" htmlFor={id}>
      <span className={label}>{text}</span>
      <select
        id={id}
        value={form[name] ?? ""}
        onChange={(e) => set({ [name]: e.target.value })}
        className="h-10 w-full cursor-pointer border-0 border-b border-ink bg-transparent p-0 text-base text-ink outline-none md:text-[15px]"
      >
        {values.map((o) => (
          <option key={o.value || "none"} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Check({ name, label: text, form, set, accent = "#111" }) {
  return (
    <label className="flex min-h-11 items-center gap-2 font-medium">
      <input
        type="checkbox"
        checked={!!form[name]}
        onChange={(e) => set({ [name]: e.target.checked })}
        className="h-[18px] w-[18px]"
        style={{ accentColor: accent }}
      />
      {text}
    </label>
  );
}
