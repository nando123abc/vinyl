// src/lib/export.js
// Turns the owner's rows into a downloadable CSV or JSON file. Pure functions, no I/O.
// Used by src/app/api/export/route.js (which must check the session first).

import { catalogNumbers, mediaTypeOf, displayTitle, displayCreator } from "@/lib/media";

// Friendly columns first (what a person reads in Excel), then every stored column.
const FRIENDLY = [
  ["catalogue_no", (r, ctx) => ctx.numbers.get(r.id) || ""],
  ["type", (r) => mediaTypeOf(r)],
  ["display_title", (r) => displayTitle(r)],
  ["display_creator", (r) => displayCreator(r)],
];

const PREFERRED_ORDER = [
  "id", "media_type", "sub_type", "artist", "album", "title", "creator", "year", "format", "platform",
  "quantity", "edition", "condition", "media_grade", "sleeve_grade", "location", "lent_to",
  "play_status", "is_favorite", "is_special", "is_wishlist", "acquired_on", "price_paid",
  "hdr", "audio", "region", "disc_count", "seasons", "notes",
  "cover_url", "spotify_url", "musicbrainz_release_id", "tmdb_id", "tmdb_type", "igdb_id",
  "created_at", "updated_at",
];

/** Every column present in the data, in a stable, readable order (unknown columns go last, A–Z). */
export function columnsOf(rows) {
  const seen = new Set();
  for (const r of rows) for (const k of Object.keys(r)) seen.add(k);
  const known = PREFERRED_ORDER.filter((k) => seen.has(k));
  const extra = [...seen].filter((k) => !PREFERRED_ORDER.includes(k)).sort();
  return [...known, ...extra];
}

/** RFC 4180 cell: quote if needed, double inner quotes. Guards against spreadsheet formula injection. */
export function csvCell(v) {
  if (v === null || v === undefined) return "";
  let s = typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop Excel from executing "=HYPERLINK(...)" etc.
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Build the CSV text. `allRows` is the whole collection (for stable catalogue numbers);
 * `rows` is what to export (all, or the filtered view). Starts with a BOM so Excel reads UTF-8.
 */
export function toCSV(rows, allRows = rows) {
  const ctx = { numbers: catalogNumbers(allRows) };
  const stored = columnsOf(rows);
  const header = [...FRIENDLY.map(([k]) => k), ...stored];
  const lines = [header.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push([...FRIENDLY.map(([, fn]) => fn(r, ctx)), ...stored.map((k) => r[k])].map(csvCell).join(","));
  }
  return "﻿" + lines.join("\r\n") + "\r\n";
}

/** Full-fidelity backup: raw rows plus metadata, for restoring later. */
export function toJSON(rows, { table = "records", now = new Date() } = {}) {
  return JSON.stringify({ app: "vault", version: 1, exported_at: now.toISOString(), table, count: rows.length, rows }, null, 2);
}

/** e.g. vault-export-2026-11-29.csv, or vault-video-export-2026-11-29.csv */
export function exportFilename(ext, { scope = "", now = new Date() } = {}) {
  const d = now.toISOString().slice(0, 10);
  return `vault-${scope ? scope + "-" : ""}export-${d}.${ext}`;
}
