"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import LookupSearch from "./LookupSearch";
import { useAdminSession } from "./useAdminSession";
import { RECORDS_TABLE } from "@/lib/db";
import {
  CATEGORIES,
  FORMATS,
  GRADES,
  PLATFORMS,
  PLAY_STATUSES,
  displayCreator,
  displayTitle,
  mediaTypeOf,
} from "@/lib/media";
import { buildPayload, emptyForm, mapIgdbPlatforms, recordToForm, validateForm } from "@/lib/adminRecords";

const NO_RECORDS = [];
const TYPE_LABEL = { music: "Music", video: "Video", game: "Game" };
const panel = "p-4 border rounded-2xl bg-spotify-gray";
const input = "w-full border rounded-xl px-3 py-2";
const button = "px-3 py-2 border rounded-xl";
const selectCls = "w-full border rounded-xl px-3 py-2 bg-white text-neutral-900";

export default function CatalogueAdmin() {
  const { supabase, session, status, message, signIn, signOut, getToken } = useAdminSession();
  const searchParams = useSearchParams();

  const [loaded, setLoaded] = useState({ records: [], error: "", done: false });
  const [refreshing, setRefreshing] = useState(false);
  // ?type=music|video|game starts a new item of that type.
  const [form, setForm] = useState(() => {
    const t = searchParams.get("type");
    return ["music", "video", "game"].includes(t) ? emptyForm(t) : null; // null = "What are you adding?"
  });
  const [ui, setUi] = useState({ type: "", text: "", href: "" });
  const [saving, setSaving] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [listType, setListType] = useState("");
  const [suggestedPlatforms, setSuggestedPlatforms] = useState([]);

  const isAdmin = status === "admin";
  const records = isAdmin ? loaded.records : NO_RECORDS;
  const loadError = isAdmin ? loaded.error : "";
  const loading = isAdmin && (!loaded.done || refreshing);

  // Only the signed-in user's own rows (separate vaults per account).
  const ownerId = session?.user?.id ?? null;
  const queryRecords = useCallback(
    () =>
      supabase
        .from(RECORDS_TABLE)
        .select("*")
        .eq("owner_id", ownerId ?? "00000000-0000-0000-0000-000000000000")
        .order("updated_at", { ascending: false }),
    [supabase, ownerId]
  );

  const applyResult = ({ data, error }) =>
    setLoaded({
      records: error ? [] : data || [],
      error: error ? error.message || "Failed to load records (check RLS/grants)." : "",
      done: true,
    });

  // First load once signed in as admin; ?edit=<id> opens that record when it arrives.
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    queryRecords().then((result) => {
      if (cancelled) return;
      applyResult(result);
      const editId = searchParams.get("edit");
      if (!editId || result.error) return;
      const r = (result.data || []).find((x) => x.id === editId);
      if (r) setForm(recordToForm(r));
      else setUi({ type: "error", text: "That record wasn't found.", href: "" });
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, queryRecords, searchParams]);

  /** Reload after a save/delete (called from event handlers, not effects). */
  async function fetchRecords() {
    setRefreshing(true);
    applyResult(await queryRecords());
    setRefreshing(false);
  }

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const startNew = (type) => {
    setForm(emptyForm(type));
    setSuggestedPlatforms([]);
    setUi({ type: "", text: "", href: "" });
  };

  const openRecord = (r) => {
    setForm(recordToForm(r));
    setSuggestedPlatforms([]);
    setUi({ type: "", text: "", href: "" });
  };

  async function onSubmit(e) {
    e.preventDefault();
    const problem = validateForm(form);
    if (problem) return setUi({ type: "error", text: problem, href: "" });
    setSaving(true);
    const payload = buildPayload(form);
    let id = form.id;
    let error;
    if (id) {
      ({ error } = await supabase.from(RECORDS_TABLE).update(payload).eq("id", id));
    } else {
      const res = await supabase.from(RECORDS_TABLE).insert(payload).select("id").single();
      error = res.error;
      id = res.data?.id;
    }
    setSaving(false);
    if (error) return setUi({ type: "error", text: error.message, href: "" });
    // Keep editing the saved row so a second "Save" updates rather than duplicates.
    if (id) set({ id });
    await fetchRecords();
    setUi({ type: "success", text: form.id ? "Saved." : "Added to the catalogue.", href: id ? `/item/${id}` : "" });
  }

  async function onDelete() {
    if (!form?.id || !window.confirm(`Delete “${displayTitle(form)}”?`)) return;
    const { error } = await supabase.from(RECORDS_TABLE).delete().eq("id", form.id);
    if (error) return setUi({ type: "error", text: error.message, href: "" });
    await fetchRecords();
    setForm(null);
    setUi({ type: "success", text: "Deleted.", href: "" });
  }

  async function onFindCover() {
    const artist = form.artist?.trim();
    const album = form.album?.trim();
    if (!artist || !album) return setUi({ type: "error", text: "Please enter Artist and Album first.", href: "" });
    try {
      const res = await fetch(`/api/cover?artist=${encodeURIComponent(artist)}&album=${encodeURIComponent(album)}`);
      const { image } = await res.json();
      if (image) set({ cover_url: image });
      else setUi({ type: "error", text: "No cover art found for that artist/album.", href: "" });
    } catch {
      setUi({ type: "error", text: "Cover lookup failed. Try again.", href: "" });
    }
  }

  function onPickVideo(r) {
    set({
      title: r.title || "",
      creator: r.creator || "",
      year: r.year ? String(r.year) : "",
      cover_url: r.cover_url || "",
      tmdb_id: r.tmdb_id ? String(r.tmdb_id) : "",
      tmdb_type: r.tmdb_type || "",
      sub_type: r.sub_type === "tv" ? "tv" : "movie",
      ...(r.seasons ? { seasons: r.seasons } : null),
    });
  }

  function onPickGame(r) {
    const platforms = mapIgdbPlatforms(r.platforms);
    setSuggestedPlatforms(platforms);
    setForm((f) => ({
      ...f,
      title: r.title || "",
      creator: r.creator || "",
      year: r.year ? String(r.year) : "",
      cover_url: r.cover_url || "",
      igdb_id: r.igdb_id ? String(r.igdb_id) : "",
      platform: f.platform || (platforms.length === 1 ? platforms[0] : ""),
    }));
  }

  const filtered = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (listType && mediaTypeOf(r) !== listType) return false;
      if (!q) return true;
      return [r.artist, r.album, r.title, r.creator, r.notes, r.platform, r.year]
        .map((v) => String(v ?? "").toLowerCase())
        .some((v) => v.includes(q));
    });
  }, [records, listQuery, listType]);

  // ---------- Signed-out / not-admin states ----------
  if (status === "loading") return <p className="pt-6 text-sm text-spotify-secondary-gray">Loading…</p>;

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-6 pb-10">
      <div>
        <h1 className="text-2xl font-semibold">Catalogue admin</h1>
        <p className="text-sm text-spotify-secondary-gray">
          New add/edit flow for music, video and games.{" "}
          <Link href="/admin" className="underline">
            Classic admin
          </Link>
        </p>
      </div>
      {session?.user?.email ? (
        <div className="flex items-center gap-3">
          <span className="max-w-[200px] truncate text-xs text-spotify-secondary-gray">{session.user.email}</span>
          <button className={button} onClick={() => signOut()}>
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );

  if (status === "signed-out") {
    return (
      <div className="space-y-6">
        {header}
        <form
          className={`${panel} space-y-3`}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!authEmail.trim()) return;
            const err = await signIn(authEmail.trim(), "/admin/catalogue");
            setUi(err ? { type: "error", text: err, href: "" } : { type: "success", text: "Check your email for the sign-in link.", href: "" });
          }}
        >
          <label htmlFor="admin-email" className="block text-sm">
            Sign in with your admin email to manage the catalogue.
          </label>
          <div className="flex max-w-lg gap-2">
            <input id="admin-email" type="email" className={input} placeholder="you@example.com" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} />
            <button className={`${button} shrink-0 whitespace-nowrap`} type="submit">
              Send magic link
            </button>
          </div>
        </form>
        <Message ui={ui} />
      </div>
    );
  }

  if (status !== "admin") {
    return (
      <div className="space-y-6">
        {header}
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {status === "error" ? message : "Signed in, but this account isn’t on the vault allow-list (app_owners)."}
        </div>
      </div>
    );
  }

  // ---------- Admin ----------
  return (
    <div className="space-y-6">
      {header}
      <Message ui={ui} />

      <div className="grid gap-6 md:grid-cols-2">
        <div className={panel}>
          {!form ? (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">What are you adding?</h2>
              <div className="grid grid-cols-3 gap-3">
                {["music", "video", "game"].map((t) => (
                  <button key={t} type="button" onClick={() => startNew(t)} className="min-h-24 rounded-2xl border text-lg font-semibold hover:bg-neutral-50 hover:text-black">
                    {TYPE_LABEL[t]}
                  </button>
                ))}
              </div>
              <p className="text-sm text-spotify-secondary-gray">Or pick an existing item on the right to edit it.</p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">
                  {form.id ? "Edit" : "New"} {TYPE_LABEL[form.media_type].toLowerCase()}
                </h2>
                <button type="button" className="text-sm underline" onClick={() => setForm(null)}>
                  {form.id ? "Close" : "Change type"}
                </button>
              </div>

              {form.media_type === "video" ? <LookupSearch kind="video" getToken={getToken} onPick={onPickVideo} /> : null}
              {form.media_type === "game" ? <LookupSearch kind="game" getToken={getToken} onPick={onPickGame} /> : null}

              {form.media_type === "music" ? (
                <MusicFields form={form} set={set} onFindCover={onFindCover} />
              ) : form.media_type === "video" ? (
                <VideoFields form={form} set={set} />
              ) : (
                <GameFields form={form} set={set} suggested={suggestedPlatforms} />
              )}

              <SharedFields form={form} set={set} />

              <div className="flex flex-wrap gap-2">
                <button type="submit" className={`${button} bg-black text-white`} disabled={saving}>
                  {saving ? "Saving…" : form.id ? "Save" : "Add to catalogue"}
                </button>
                {form.id ? (
                  <button type="button" className={`${button} border-red-300 text-red-700`} onClick={onDelete}>
                    Delete
                  </button>
                ) : null}
                <button type="button" className={button} onClick={() => startNew(form.media_type)}>
                  New {TYPE_LABEL[form.media_type].toLowerCase()}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className={`${panel} max-h-[80vh] overflow-auto`}>
          <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto]">
            <label className="sr-only" htmlFor="admin-list-search">
              Search records
            </label>
            <input id="admin-list-search" className={`${input} text-sm`} placeholder="Search records…" value={listQuery} onChange={(e) => setListQuery(e.target.value)} />
            <label className="sr-only" htmlFor="admin-list-type">
              Type
            </label>
            <select id="admin-list-type" className={`${selectCls} text-sm`} value={listType} onChange={(e) => setListType(e.target.value)}>
              <option value="">All types</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          {loading ? (
            <p className="text-sm text-neutral-500">Loading…</p>
          ) : loadError ? (
            <p className="text-sm text-red-600">Error: {loadError}</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-neutral-500">No records.</p>
          ) : (
            <ul>
              {filtered.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => openRecord(r)}
                    aria-current={form?.id === r.id ? "true" : undefined}
                    className={`mb-2 block w-full rounded-xl border p-3 text-left hover:bg-neutral-50 hover:text-black ${form?.id === r.id ? "border-neutral-200" : ""}`}
                  >
                    <span className="block font-medium">
                      {displayTitle(r)}
                      {displayCreator(r) ? ` – ${displayCreator(r)}` : ""}
                    </span>
                    <span className="block text-sm text-neutral-500">
                      {[TYPE_LABEL[mediaTypeOf(r)], r.year, mediaTypeOf(r) === "game" ? r.platform : r.format, r.is_wishlist ? "Wishlist" : null, r.is_favorite ? "Favorite" : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Message({ ui }) {
  if (!ui.text) return null;
  return (
    <div
      role={ui.type === "error" ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-sm ${
        ui.type === "error" ? "border-red-300 bg-red-50 text-red-800" : "border-emerald-300 bg-emerald-50 text-emerald-800"
      }`}
    >
      {ui.text}
      {ui.href ? (
        <>
          {" "}
          <Link href={ui.href} className="underline">
            View in catalogue
          </Link>
        </>
      ) : null}
    </div>
  );
}

// ---------- Field helpers ----------

function Field({ label, id, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      {children}
    </div>
  );
}

function Text({ label, name, form, set, className, required, type = "text", placeholder }) {
  const id = `f-${name}`;
  return (
    <Field label={label} id={id} className={className}>
      <input
        id={id}
        type={type}
        className={input}
        value={form[name] ?? ""}
        onChange={(e) => set({ [name]: e.target.value })}
        required={required}
        placeholder={placeholder}
      />
    </Field>
  );
}

function Select({ label, name, form, set, options, className }) {
  const id = `f-${name}`;
  const values = options.map((o) => (typeof o === "string" ? { value: o, label: o || "—" } : o));
  // Keep an unexpected stored value selectable instead of silently dropping it.
  if (form[name] && !values.some((o) => o.value === form[name])) values.push({ value: form[name], label: form[name] });
  return (
    <Field label={label} id={id} className={className}>
      <select id={id} className={selectCls} value={form[name] ?? ""} onChange={(e) => set({ [name]: e.target.value })}>
        {values.map((o) => (
          <option key={o.value || "none"} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Check({ label, name, form, set }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={!!form[name]} onChange={(e) => set({ [name]: e.target.checked })} /> {label}
    </label>
  );
}

function CoverField({ form, set, extra }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-end gap-2">
      <div>
        <Text label="Cover URL" name="cover_url" form={form} set={set} placeholder="Will auto-fill if found" />
        {form.cover_url ? (
          <div className={`mt-2 w-40 overflow-hidden rounded-xl bg-neutral-200 ${form.media_type === "music" ? "h-40" : "h-60"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={form.cover_url} alt="Cover preview" className="h-full w-full object-cover" />
          </div>
        ) : null}
      </div>
      {extra}
    </div>
  );
}

// Music: the same fields and order as the classic admin form.
function MusicFields({ form, set, onFindCover }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Text label="Artist" name="artist" form={form} set={set} required />
        <Text label="Album" name="album" form={form} set={set} required />
        <Text label="Year" name="year" type="number" form={form} set={set} />
        <Text label="Quantity" name="quantity" type="number" form={form} set={set} />
        <Text label="Cost (cents)" name="cost_cents" type="number" form={form} set={set} />
        <Text label="Format" name="format" form={form} set={set} />
        <Text label="Genre" name="genre" form={form} set={set} className="col-span-2" placeholder="e.g. Alternative R&B, Jazz, Hip-Hop" />
      </div>
      <Text label="Notes (signed, limited, color, etc.)" name="notes" form={form} set={set} />
      <div className="flex flex-wrap items-center gap-6 text-sm">
        <Check label="Special" name="is_special" form={form} set={set} />
        <Check label="Favorite" name="is_favorite" form={form} set={set} />
        <Check label="Wishlist" name="is_wishlist" form={form} set={set} />
      </div>
      <Text label="Spotify URL (optional)" name="spotify_url" form={form} set={set} placeholder="https://open.spotify.com/album/..." />
      <CoverField
        form={form}
        set={set}
        extra={
          <button type="button" className={button} onClick={onFindCover}>
            Find cover
          </button>
        }
      />
      <details className="rounded-xl border p-3">
        <summary className="cursor-pointer text-sm">More details (pressing, grading)</summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Text label="Pressing / edition" name="edition" form={form} set={set} className="col-span-2" />
          <Select label="Media grade" name="media_grade" form={form} set={set} options={["", ...GRADES]} />
          <Select label="Sleeve grade" name="sleeve_grade" form={form} set={set} options={["", ...GRADES]} />
        </div>
      </details>
    </div>
  );
}

function VideoFields({ form, set }) {
  const tv = form.sub_type === "tv";
  return (
    <div className="space-y-3">
      <fieldset className="flex gap-4 text-sm">
        <legend className="sr-only">Type</legend>
        {[
          ["movie", "Film"],
          ["tv", "TV series"],
        ].map(([v, l]) => (
          <label key={v} className="flex items-center gap-2">
            <input type="radio" name="sub_type" value={v} checked={form.sub_type === v} onChange={() => set({ sub_type: v })} /> {l}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Text label="Title" name="title" form={form} set={set} required className="col-span-2" />
        <Text label={tv ? "Showrunner / creator" : "Director"} name="creator" form={form} set={set} />
        <Text label="Year" name="year" type="number" form={form} set={set} />
        <Select label="Format" name="format" form={form} set={set} options={FORMATS.video} />
        <Text label="Discs" name="disc_count" type="number" form={form} set={set} />
        {tv ? <Text label="Seasons" name="seasons" form={form} set={set} placeholder="e.g. 1–5" /> : null}
        <Text label="Edition" name="edition" form={form} set={set} placeholder="Steelbook, Criterion…" />
        <Text label="HDR" name="hdr" form={form} set={set} placeholder="Dolby Vision, HDR10" />
        <Text label="Audio" name="audio" form={form} set={set} placeholder="Dolby Atmos" />
        <Text label="Region" name="region" form={form} set={set} />
        <Text label="Quantity" name="quantity" type="number" form={form} set={set} />
        <Text label="Cost (cents)" name="cost_cents" type="number" form={form} set={set} />
        <Text label="TMDB id" name="tmdb_id" form={form} set={set} />
      </div>
      <CoverField form={form} set={set} />
      <Text label="Notes" name="notes" form={form} set={set} />
      <div className="flex flex-wrap items-center gap-6 text-sm">
        <Check label="Favorite" name="is_favorite" form={form} set={set} />
        <Check label="Wishlist" name="is_wishlist" form={form} set={set} />
      </div>
    </div>
  );
}

function GameFields({ form, set, suggested }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Text label="Title" name="title" form={form} set={set} required className="col-span-2" />
        <Text label="Developer" name="creator" form={form} set={set} />
        <Text label="Year" name="year" type="number" form={form} set={set} />
        <Select label="Platform" name="platform" form={form} set={set} options={["", ...PLATFORMS]} />
        <Select
          label="Status"
          name="play_status"
          form={form}
          set={set}
          options={PLAY_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
        />
        {suggested.length > 1 ? (
          <div className="col-span-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-spotify-secondary-gray">On:</span>
            {suggested.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={form.platform === p}
                onClick={() => set({ platform: p })}
                className={`rounded-full border px-3 py-1 ${form.platform === p ? "bg-white text-black" : ""}`}
              >
                {p}
              </button>
            ))}
          </div>
        ) : null}
        <Select label="Edition" name="format" form={form} set={set} options={["", ...FORMATS.game]} />
        <Text label="Quantity" name="quantity" type="number" form={form} set={set} />
        <Text label="Cost (cents)" name="cost_cents" type="number" form={form} set={set} />
        <Text label="IGDB id" name="igdb_id" form={form} set={set} />
      </div>
      <CoverField form={form} set={set} />
      <Text label="Notes" name="notes" form={form} set={set} />
      <div className="flex flex-wrap items-center gap-6 text-sm">
        <Check label="Favorite" name="is_favorite" form={form} set={set} />
        <Check label="Wishlist" name="is_wishlist" form={form} set={set} />
      </div>
    </div>
  );
}

function SharedFields({ form, set }) {
  return (
    <details className="rounded-xl border p-3">
      <summary className="cursor-pointer text-sm">Shelf details (condition, location, lent to)</summary>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Text label="Condition" name="condition" form={form} set={set} placeholder="Sealed, Like new…" />
        <Text label="Location" name="location" form={form} set={set} placeholder="Shelf B · Row 2" />
        <Text label="Lent to" name="lent_to" form={form} set={set} className="col-span-2" />
      </div>
    </details>
  );
}
