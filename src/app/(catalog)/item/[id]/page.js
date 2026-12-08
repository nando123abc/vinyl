import Link from "next/link";
import { notFound } from "next/navigation";
import CoverArt from "@/components/vault/CoverArt";
import { gameCaseOf } from "@/lib/covers";
import { StatusChip } from "@/components/vault/MediaCard";
import { CATEGORIES, PLAY_STATUSES, catalogNumbers, displayCreator, displayTitle, formatGroup, isTabletop, mediaTypeOf } from "@/lib/media";
import { playStatusOf } from "@/lib/catalog";
import { getCatalogIndex, getRecord } from "@/lib/records";
import { requireUser } from "@/lib/auth";
import { getRelease, musicBrainzReleaseUrl, musicBrainzSearchUrl } from "@/lib/providers/musicbrainz";
import { RELEASE_TYPES, copySummary, isUnclassifiedSpecial, releaseTypeOf } from "@/lib/copy";
import { money, unitPrice } from "@/lib/spending";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { record } = await getRecord(id); // null when signed out: no title leaks
  if (!record) return { title: "Not found · Vault" };
  const creator = displayCreator(record);
  return {
    title: `${displayTitle(record)}${creator ? ` — ${creator}` : ""} · Vault`,
    description: `${CATEGORY_LABEL[mediaTypeOf(record)]} in a personal media catalogue.`,
  };
}

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

const formatDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
};

/** [label, value, alwaysShow?]: empty optional facts are dropped rather than shown as "—". */
function buildFacts(r, type, release) {
  const added = formatDate(r.created_at);
  let rows;
  if (type === "music") {
    rows = [
      ["Year", r.year, true],
      ["Label", release?.label],
      ["Format", r.format || formatGroup(r), true],
      ["Genre", r.genre],
      ["Pressing", r.edition],
      ["Media grade", r.media_grade],
      ["Sleeve grade", r.sleeve_grade],
      ["Copies", r.quantity, true],
      ["Condition", r.condition],
      ["Location", r.location],
      ["Lent to", r.lent_to],
      ["Added", added, true],
    ];
  } else if (type === "video") {
    rows = [
      ["Type", r.sub_type === "tv" ? "TV series" : "Film", true],
      ["Year", r.year],
      ["Format", r.format, true],
      ["Seasons", r.sub_type === "tv" ? r.seasons : null],
      ["Discs", r.disc_count],
      ["HDR", r.hdr],
      ["Audio", r.audio],
      ["Region", r.region],
      ["Label", r.label ? [r.label, r.spine_number ? `spine #${r.spine_number}` : null].filter(Boolean).join(" · ") : null],
      ["Edition", r.edition],
      ["Location", r.location],
      ["Condition", r.condition],
      ["Lent to", r.lent_to],
      ["Added", added, true],
    ];
  } else if (type === "print") {
    rows = [
      ["Format", r.format, true],
      ["Author", r.creator],
      ["Year", r.year],
      ["Publisher", r.label],
      ["Issue / volume", r.issue],
      ["ISBN", r.isbn],
      ["Edition", r.edition],
      ["Copies", Number(r.quantity) > 1 ? r.quantity : null],
      ["Condition", r.condition],
      ["Location", r.location],
      ["Lent to", r.lent_to],
      ["Added", added, true],
    ];
  } else {
    rows = [
      ["Platform", r.platform, true],
      ["Status", PLAY_STATUSES.find((s) => s.id === playStatusOf(r))?.label, true],
      [isTabletop(r) ? "Designer" : "Developer", r.creator],
      ["Publisher", r.label],
      ["Year", r.year],
      ["Edition", r.edition || r.format],
      ["Condition", r.condition],
      ["Location", r.location],
      ["Lent to", r.lent_to],
      ["Added", added, true],
    ];
  }
  // What makes this copy special, then what you paid (private: only the owner sees this page).
  const rt = releaseTypeOf(r);
  const price = unitPrice(r);
  rows.push(
    ["Release", rt !== "official" ? RELEASE_TYPES.find((t) => t.id === rt)?.label : null],
    ["Copy", copySummary(r) || (isUnclassifiedSpecial(r) ? "Special (not classified)" : null)],
    ["Paid", price != null ? money(price) : null],
    ["Purchased from", r.purchased_from]
  );
  return rows
    .filter(([, v, always]) => always || (v != null && v !== ""))
    .map(([k, v]) => ({ k, v: v == null || v === "" ? "—" : String(v) }));
}

function buildLinks(r, type) {
  const links = [];
  if (type === "music") {
    const q = [r.artist, r.album].filter(Boolean).join(" ");
    if (r.spotify_url) links.push({ label: "Open in Spotify", href: r.spotify_url });
    else if (q) links.push({ label: "Search on Spotify", href: `https://open.spotify.com/search/${encodeURIComponent(q)}` });
    if (r.discogs_id) links.push({ label: "View on Discogs", href: `https://www.discogs.com/release/${r.discogs_id}` });
    links.push(
      r.musicbrainz_release_id
        ? { label: "View on MusicBrainz", href: musicBrainzReleaseUrl(r.musicbrainz_release_id) }
        : { label: "Find on MusicBrainz", href: musicBrainzSearchUrl(r.artist, r.album) }
    );
  } else if (type === "video" && r.tmdb_id) {
    const kind = r.tmdb_type || (r.sub_type === "tv" ? "tv" : "movie");
    links.push({ label: "View on TMDB", href: `https://www.themoviedb.org/${kind}/${r.tmdb_id}` });
  } else if (type === "print") {
    if (r.openlibrary_id) links.push({ label: "View on Open Library", href: `https://openlibrary.org/works/${encodeURIComponent(r.openlibrary_id)}` });
    else if (r.isbn) links.push({ label: "Find on Open Library", href: `https://openlibrary.org/isbn/${encodeURIComponent(r.isbn)}` });
  } else if (type === "game" && r.igdb_id) {
    // IGDB game pages are addressed by slug, which isn't stored; search by title instead.
    links.push({ label: "Find on IGDB", href: `https://www.igdb.com/search?type=1&q=${encodeURIComponent(displayTitle(r))}` });
  }
  return links;
}

function breadcrumbMiddle(r, type) {
  if (type === "music") return formatGroup(r);
  if (type === "video") return r.sub_type === "tv" ? "TV" : "Film";
  if (type === "print") return r.format || "Print";
  return r.platform || "Game";
}

export default async function ItemPage({ params }) {
  const { id } = await params;
  await requireUser(`/item/${id}`);
  const [{ record: r, error }, index] = await Promise.all([getRecord(id), getCatalogIndex()]);

  if (!r && error) {
    return (
      <main>
        <div role="alert" className="mt-6 border border-signal px-4 py-3 text-sm text-signal">
          This item is temporarily unavailable: {error}
        </div>
      </main>
    );
  }
  if (!r) notFound();

  const type = mediaTypeOf(r);
  const release = type === "music" ? await getRelease(r.musicbrainz_release_id) : null;
  const catNo = catalogNumbers(index).get(r.id) || (r.is_wishlist ? "Wishlist" : "");
  const title = displayTitle(r);
  const creator = displayCreator(r);
  const facts = buildFacts(r, type, release);
  const links = buildLinks(r, type);
  const backHref = type === "music" ? "/" : `/?c=${type}`;
  const sides = release?.sides || [];

  return (
    <main>
      {/* Phones: this replaces the site header (see [data-mobile-topbar] in globals.css). */}
      <div
        data-mobile-topbar
        className="-mx-4 flex min-h-[60px] items-center justify-between border-b-2 border-ink px-1 md:hidden"
      >
        <Link href={backHref} className="inline-flex min-h-11 items-center px-3 font-semibold">
          ← {CATEGORY_LABEL[type]}
        </Link>
        <span className="font-catalog text-xs text-muted">{catNo}</span>
        <Link href={`/admin/${r.id}/edit`} className="inline-flex min-h-11 items-center px-3 font-semibold underline underline-offset-4">
          Edit
        </Link>
      </div>

      <nav
        aria-label="Breadcrumb"
        className="hidden flex-wrap items-center justify-between gap-x-4 border-b border-rule py-1 font-catalog text-xs text-muted md:flex"
      >
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href={backHref} className="inline-flex min-h-11 items-center">
              {CATEGORY_LABEL[type]}
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li>{breadcrumbMiddle(r, type)}</li>
          {catNo ? (
            <>
              <li aria-hidden="true">›</li>
              <li aria-current="page">{catNo}</li>
            </>
          ) : null}
        </ol>
        <Link href={backHref} className="inline-flex min-h-11 items-center font-liner text-[15px] font-medium text-ink">
          ← Back to {CATEGORY_LABEL[type]}
        </Link>
      </nav>

      <section className="flex flex-col gap-[18px] pt-5 md:flex-row md:flex-wrap md:gap-14 md:pt-11">
        <HeroCover item={r} type={type} />

        <div className="flex min-w-0 flex-1 basis-[420px] flex-col gap-5 md:gap-[22px]">
          <div className="hidden justify-between gap-4 border-b border-rule pb-2.5 font-catalog text-xs text-muted md:flex">
            <span>{catNo}</span>
            <span className="flex gap-3 text-signal">
              {r.is_wishlist ? <span className="text-muted">On wishlist</span> : null}
              {r.is_special ? <span>Special</span> : null}
              {r.is_favorite ? <span>♥ Favourite</span> : null}
            </span>
          </div>

          <div className="flex flex-col gap-1 md:gap-1.5">
            {/* Phones: flags sit above the title (the catalogue number is in the top bar). */}
            {r.is_favorite || r.is_special || r.is_wishlist ? (
              <span className="flex gap-3 font-catalog text-xs text-signal md:hidden">
                {r.is_wishlist ? <span className="text-muted">On wishlist</span> : null}
                {r.is_special ? <span>Special</span> : null}
                {r.is_favorite ? <span>♥ Favourite</span> : null}
              </span>
            ) : null}
            <h1 className="text-[52px] leading-[0.92] font-extrabold tracking-[-0.05em] break-words md:text-[clamp(40px,7vw,76px)]">
              {title}
            </h1>
            {creator || r.year ? (
              <p className="text-xl font-medium tracking-[-0.02em] md:text-2xl">
                {type === "music" ? creator : [creator, r.year].filter(Boolean).join(", ")}
              </p>
            ) : null}
            {type === "game" ? <StatusChip status={playStatusOf(r)} className="mt-2" /> : null}
          </div>

          {/* Phones: 2 columns, label over value. md+: label and value on one line. */}
          <dl className="grid grid-cols-2 gap-x-4 text-sm md:gap-x-8">
            {facts.map((f) => (
              <div key={f.k} className="flex min-w-0 flex-col gap-0.5 border-b border-rule py-[9px] md:flex-row md:justify-between md:gap-3 md:py-2.5">
                <dt className="font-catalog text-[11px] text-muted md:text-xs">{f.k}</dt>
                <dd
                  className={`font-semibold break-words md:text-right ${
                    (f.k === "Format" && /\b4K UHD\b/.test(f.v)) || (f.k === "Release" && /unofficial|reproduction/i.test(f.v)) ? "text-signal" : ""
                  }`}
                >
                  {f.v}
                </dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:gap-2.5">
            {links.map((l, i) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noreferrer"
                className={
                  i === 0
                    ? "inline-flex h-12 items-center justify-center bg-ink px-[18px] font-semibold text-paper hover:bg-signal hover:text-paper md:h-11"
                    : "inline-flex h-12 items-center justify-center border border-ink px-[18px] font-semibold md:h-11"
                }
              >
                {l.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
            <Link href={`/admin/${r.id}/edit`} className="hidden h-11 items-center px-[18px] font-semibold underline underline-offset-[5px] md:inline-flex">
              Edit
            </Link>
          </div>
        </div>
      </section>

      {sides.length > 0 || r.notes ? (
        <section className="mt-6 grid grid-cols-1 gap-6 border-t-2 border-ink pt-3 md:mt-14 md:grid-cols-3 md:gap-10 md:pt-6">
          {sides.map((s) => (
            <div key={s.label} className="flex flex-col">
              <h2 className="pb-2.5 font-catalog text-xs font-normal text-muted">{s.label}</h2>
              <ol>
                {s.tracks.map((t) => (
                  <li key={`${s.label}-${t.n}`} className="flex items-baseline gap-3.5 border-t border-rule py-[11px]">
                    <span className="w-[22px] shrink-0 font-catalog text-xs text-muted">{t.n}</span>
                    <span className="flex-1 font-semibold">{t.title}</span>
                    <span className="font-catalog text-xs text-muted">{t.len}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <div className={`flex flex-col gap-2.5 ${sides.length === 0 ? "md:col-span-2" : ""}`}>
            <h2 className="font-catalog text-xs font-normal text-muted">Notes</h2>
            <p className="border-t border-rule pt-[11px] leading-[1.55] whitespace-pre-wrap text-[#3a3731]">
              {r.notes || "No notes yet."}
            </p>
          </div>
        </section>
      ) : null}
    </main>
  );
}

const HERO_SIZES = "(min-width: 768px) 440px, 100vw";

function HeroCover({ item, type }) {
  if (type === "music") {
    // Square sleeve with the record sliding out to the right (440px sleeve, 400px disc, 520×440 box).
    return (
      // Phones: a ~300px sleeve with the record peeking out.
      <div className="relative aspect-[520/440] w-full max-w-[355px] shrink-0 md:max-w-[520px]">
        <div
          aria-hidden="true"
          className="absolute top-[4.55%] left-[21.15%] aspect-square w-[76.9%] rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
          style={{ background: "radial-gradient(circle, #f4f1ea 0 2%, #c0271b 2.2% 16%, #161616 16.5% 100%)" }}
        />
        <div
          aria-hidden="true"
          className="absolute top-[4.55%] left-[21.15%] aspect-square w-[76.9%] rounded-full"
          style={{ background: "repeating-radial-gradient(circle, rgba(255,255,255,0.04) 0 1px, transparent 1px 4px)" }}
        />
        <div className="absolute top-0 left-0 w-[84.6%] shadow-[4px_6px_18px_rgba(0,0,0,0.25)]">
          <CoverArt item={item} sizes={HERO_SIZES} eager large />
        </div>
      </div>
    );
  }

  if (type === "video" || type === "print") {
    return (
      <div className="w-full max-w-[260px] shrink-0 shadow-[4px_6px_18px_rgba(0,0,0,0.25)] md:max-w-[320px]">
        <CoverArt item={item} sizes="(min-width: 768px) 320px, 100vw" eager large />
      </div>
    );
  }

  // Games: real case proportions; Switch-style cases are narrower.
  const c = gameCaseOf(item);
  const maxW = c.width === "100%" ? 340 : 272;
  return (
    <div className="w-full shrink-0 shadow-[4px_6px_18px_rgba(0,0,0,0.25)]" style={{ maxWidth: maxW }}>
      <CoverArt item={item} sizes={`(min-width: 768px) ${maxW}px, 100vw`} eager large fillCase />
    </div>
  );
}
