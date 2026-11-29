// src/lib/providers/igdb.js
// SERVER-ONLY. Import only from route handlers / server actions, never from a "use client" file.
import "server-only";
// IGDB blocks browser (CORS) requests, so it must be called from the server anyway.
// Env: TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET (from dev.twitch.tv → Applications). No NEXT_PUBLIC_ prefix.
// Limits: about 4 requests/second per client ID. One search = 1 request.

const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const API = "https://api.igdb.com/v4";

// Module-level cache. Serverless instances may each fetch their own token; that's fine.
let cached = { token: null, expiresAt: 0 };

function creds() {
  const id = process.env.TWITCH_CLIENT_ID;
  const secret = process.env.TWITCH_CLIENT_SECRET;
  if (!id || !secret) throw new Error("TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET are not set");
  return { id, secret };
}

async function appToken() {
  if (cached.token && Date.now() < cached.expiresAt - 60_000) return cached.token;
  const { id, secret } = creds();
  const url = new URL(TOKEN_URL);
  url.searchParams.set("client_id", id);
  url.searchParams.set("client_secret", secret);
  url.searchParams.set("grant_type", "client_credentials");
  const res = await fetch(url, { method: "POST", cache: "no-store" });
  if (!res.ok) throw new Error(`Twitch token ${res.status}`);
  const json = await res.json();
  cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return cached.token;
}

async function igdb(endpoint, body, retry = true) {
  const { id } = creds();
  const res = await fetch(`${API}/${endpoint}`, {
    method: "POST",
    headers: { "Client-ID": id, Authorization: `Bearer ${await appToken()}`, Accept: "application/json" },
    body,
    cache: "no-store",
  });
  if (res.status === 401 && retry) {
    cached = { token: null, expiresAt: 0 }; // token revoked/expired early, so refresh once
    return igdb(endpoint, body, false);
  }
  if (!res.ok) throw new Error(`IGDB ${res.status} for ${endpoint}`);
  return res.json();
}

export const coverUrl = (imageId, size = "t_cover_big") =>
  imageId ? `https://images.igdb.com/igdb/image/upload/${size}/${imageId}.jpg` : null;

// Escape user text for an Apicalypse string literal.
const q = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').trim();

const FIELDS =
  "fields name, slug, first_release_date, cover.image_id, platforms.abbreviation, platforms.name, " +
  "involved_companies.developer, involved_companies.company.name, url;";

function normalise(g) {
  const devs = (g.involved_companies || []).filter((c) => c.developer).map((c) => c.company?.name).filter(Boolean);
  return {
    source: "igdb",
    igdb_id: g.id,
    title: g.name,
    creator: devs.join(", ") || null,
    year: g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
    cover_url: coverUrl(g.cover?.image_id),
    platforms: (g.platforms || []).map((p) => p.abbreviation || p.name),
    igdb_url: g.url || (g.slug ? `https://www.igdb.com/games/${g.slug}` : null),
  };
}

/** Search games by name. Returns up to 12 normalised results. */
export async function searchGames(query) {
  const text = q(query);
  if (!text) return [];
  const rows = await igdb("games", `search "${text}"; ${FIELDS} limit 12;`);
  return rows.map(normalise);
}

/** Single game by IGDB id, for prefilling the add form. */
export async function getGame(igdbId) {
  const idNum = Number(igdbId);
  if (!Number.isInteger(idNum)) throw new Error("Invalid IGDB id");
  const rows = await igdb("games", `${FIELDS} where id = ${idNum};`);
  return rows[0] ? normalise(rows[0]) : null;
}
