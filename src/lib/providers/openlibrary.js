// src/lib/providers/openlibrary.js — SERVER-ONLY.
// Open Library (Internet Archive): free, no key. Books, manga, graphic novels; thin on
// single comic issues and magazines, so the Add form keeps a manual fallback.
// Covers come from covers.openlibrary.org. Attribution: "Book data from Open Library".
import "server-only";

const API = "https://openlibrary.org";
const USER_AGENT = "VaultCatalogue/1.0";
const FIELDS = "key,title,subtitle,author_name,first_publish_year,isbn,cover_i,publisher,subject";

export class OpenLibraryBusyError extends Error {}

const coverUrl = (id, size = "L") => (id ? `https://covers.openlibrary.org/b/id/${id}-${size}.jpg` : null);
const isIsbn = (q) => /^(97[89])?\d{9}[\dXx]$/.test(q.replace(/[\s-]/g, ""));

/** Best guess at a Print format from Open Library subjects and title. */
function guessFormat(doc) {
  const subjects = (doc.subject || []).join(" | ").toLowerCase();
  const title = String(doc.title || "").toLowerCase();
  if (/^the art of\b/.test(title)) return "Art book";
  if (/\bmanga\b/.test(subjects)) return "Manga";
  if (/graphic novel/.test(subjects)) return "Graphic novel";
  if (/comic books|comics/.test(subjects)) return /\bvol(\.|ume)\b/.test(title) ? "Graphic novel" : "Comic";
  if (/periodicals|magazines/.test(subjects)) return "Magazine";
  return null;
}

/** Free-text (or ISBN) search. Returns up to 10 normalised results. */
export async function searchBooks(query) {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const url = new URL(`${API}/search.json`);
  if (isIsbn(q)) url.searchParams.set("isbn", q.replace(/[\s-]/g, ""));
  else url.searchParams.set("q", q);
  url.searchParams.set("fields", FIELDS);
  url.searchParams.set("limit", "10");
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, next: { revalidate: 86400 } });
  if (res.status === 429 || res.status === 503) throw new OpenLibraryBusyError("Open Library is busy");
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const data = await res.json();
  const wanted = isIsbn(q) ? q.replace(/[\s-]/g, "").toUpperCase() : null;
  return (data.docs || []).map((d) => {
    const isbns = Array.isArray(d.isbn) ? d.isbn : [];
    return {
      source: "openlibrary",
      openlibrary_id: String(d.key || "").replace("/works/", ""),
      title: [d.title, d.subtitle].filter(Boolean).join(": "),
      creator: (d.author_name || []).slice(0, 2).join(", "),
      year: d.first_publish_year || null,
      publisher: (d.publisher || [])[0] || null,
      // The searched ISBN if it was one; otherwise the first 13-digit ISBN listed.
      isbn: wanted || isbns.find((i) => i.length === 13) || isbns[0] || null,
      format: guessFormat(d),
      thumb_url: coverUrl(d.cover_i, "S"),
      cover_url: coverUrl(d.cover_i, "L"),
    };
  });
}
