// What makes a physical copy special: release type + copy-detail chips ("variants").
// Pure: safe on server and client.
import { labelTag } from "@/lib/media";

export const RELEASE_TYPES = [
  { id: "official", label: "Official" },
  { id: "unofficial", label: "Unofficial / bootleg", tag: "UNOFFICIAL" },
  { id: "reproduction", label: "Reproduction", tag: "REPRO" },
  { id: "promo", label: "Promo", tag: "PROMO" },
];

// id → { label, tag (short card tag) }. Shared ids keep the same meaning across types.
const V = {
  signed: { label: "Signed", tag: "SIGNED" },
  limited: { label: "Limited", tag: "LTD" },
  numbered: { label: "Numbered", tag: "NO." },
  "coloured-vinyl": { label: "Coloured vinyl", tag: "COLOUR" },
  "picture-disc": { label: "Picture disc", tag: "PIC DISC" },
  "first-pressing": { label: "First pressing", tag: "1ST PRESS" },
  reissue: { label: "Reissue", tag: "REISSUE" },
  deluxe: { label: "Deluxe", tag: "DELUXE" },
  "box-set": { label: "Box set", tag: "BOX SET" },
  "test-pressing": { label: "Test pressing", tag: "TP" },
  steelbook: { label: "Steelbook", tag: "STEELBOOK" },
  collectors: { label: "Collector's edition", tag: "CE" },
  boutique: { label: "Boutique label", tag: "BOUTIQUE" },
  slipcover: { label: "Slipcover", tag: "SLIP" },
  "limited-print": { label: "Limited print", tag: "LTD PRINT" },
  "variant-cover": { label: "Variant cover", tag: "VARIANT" },
  sealed: { label: "Sealed", tag: "SEALED" },
  graded: { label: "Graded", tag: "GRADED" },
  "day-one": { label: "Day one", tag: "DAY 1" },
  "first-edition": { label: "First edition", tag: "1ST ED" },
  slipcase: { label: "Slipcase / deluxe", tag: "SLIPCASE" },
  kickstarter: { label: "Kickstarter / backer", tag: "KS" },
};

export const VARIANTS = {
  music: ["signed", "limited", "numbered", "coloured-vinyl", "picture-disc", "first-pressing", "reissue", "deluxe", "box-set", "test-pressing"],
  video: ["steelbook", "limited", "collectors", "boutique", "slipcover", "box-set", "signed", "numbered"],
  game: ["collectors", "limited-print", "steelbook", "signed", "variant-cover", "sealed", "graded", "day-one", "kickstarter"],
  print: ["signed", "first-edition", "limited", "numbered", "variant-cover", "slipcase", "graded", "sealed", "box-set"],
};

export const CONDITION_PRESETS = ["Sealed", "Mint", "Like new", "Good", "Fair"];

/** Label for a variant id; custom chips are stored as their own text. */
export const variantLabel = (id) => V[id]?.label || id;
const variantTag = (id) => V[id]?.tag || String(id).toUpperCase();

export const variantsOf = (r) => (Array.isArray(r?.variants) ? r.variants.filter(Boolean) : []);
export const releaseTypeOf = (r) => (RELEASE_TYPES.some((t) => t.id === r?.release_type) ? r.release_type : "official");

/** Has anything that makes it a special copy (or the classic "Special" flag). */
export const isSpecial = (r) => variantsOf(r).length > 0 || releaseTypeOf(r) !== "official" || !!r?.is_special;

/** Marked Special in the classic admin but never classified. */
export const isUnclassifiedSpecial = (r) => !!r?.is_special && variantsOf(r).length === 0 && releaseTypeOf(r) === "official";

/**
 * Short mono tags for cards / tables, most telling first, e.g.
 * [{ text: "UNOFFICIAL", warn: true }, { text: "SIGNED" }, { text: "LTD 142/500" }]
 */
export function copyTags(r, max = 3) {
  const tags = [];
  const lt = labelTag(r); // "CC #1234", "GKIDS"
  if (lt) tags.push({ text: lt });
  const rt = RELEASE_TYPES.find((t) => t.id === releaseTypeOf(r));
  if (rt?.tag) tags.push({ text: rt.tag, warn: rt.id === "unofficial" || rt.id === "reproduction" });
  const vs = variantsOf(r);
  const num = (r?.edition_number || "").replace(/\s+/g, "");
  for (const v of vs) {
    if (v === "numbered" && vs.includes("limited")) continue; // folded into "LTD n/N"
    if (v === "limited" && num) tags.push({ text: `LTD ${num}` });
    else if (v === "numbered" && num) tags.push({ text: `NO. ${num}` });
    else tags.push({ text: variantTag(v) });
  }
  if (tags.length === (lt ? 1 : 0) && r?.is_special) tags.push({ text: "SPECIAL" });
  return tags.slice(0, max);
}

/** Readable summary for the detail page, e.g. "Signed · Limited (142 / 500) · Coloured vinyl". */
export function copySummary(r) {
  const vs = variantsOf(r);
  const parts = vs.map((v) => (v === "limited" || (v === "numbered" && !vs.includes("limited"))) && r.edition_number ? `${variantLabel(v)} (${r.edition_number})` : variantLabel(v));
  return parts.join(" · ");
}

// Words in notes / Discogs format descriptions → chips (and release type).
const KEYWORDS = [
  [/\bsigned|autograph/i, "signed"],
  [/\blimited|ltd\b/i, "limited"],
  [/\bnumbered|#\s?\d+\s?\/\s?\d+|\b\d+\s?\/\s?\d+\b/i, "numbered"],
  [/\b(colou?red|translucent|marbled?|splatter|clear|red|blue|green|yellow|orange|pink|purple|white|gold|silver|ruby|smoke)\b.*vinyl|\bvinyl\b.*\b(colou?red|translucent|marbled?|splatter)/i, "coloured-vinyl"],
  [/picture disc/i, "picture-disc"],
  [/first press|1st press|original press/i, "first-pressing"],
  [/\bre-?issue|repress/i, "reissue"],
  [/\bdeluxe/i, "deluxe"],
  [/box ?set/i, "box-set"],
  [/test press/i, "test-pressing"],
  [/steelbook/i, "steelbook"],
  [/collector'?s/i, "collectors"],
  [/criterion|arrow|eureka|shout|kino|vinegar syndrome|second sight|88 films/i, "boutique"],
  [/slip ?cover/i, "slipcover"],
  [/limited run|strictly limited|super rare games|special reserve/i, "limited-print"],
  [/variant cover|reversible cover/i, "variant-cover"],
  [/\bsealed/i, "sealed"],
  [/\bgraded|\bwata\b|\bvga\b|\bcgc\b|\bcbcs\b/i, "graded"],
  [/day one|day 1/i, "day-one"],
  [/first edition|1st edition|first printing|1st printing/i, "first-edition"],
  [/slip ?case|deluxe edition/i, "slipcase"],
  [/kickstarter|backer|gamefound/i, "kickstarter"],
];
const RELEASE_KEYWORDS = [
  [/bootleg|unofficial/i, "unofficial"],
  [/\brepro(duction)?\b/i, "reproduction"],
  [/\bpromo\b/i, "promo"],
];

/** Suggest chips / release type from free text (only chips valid for this type). */
export function suggestFromText(textValue, type) {
  const s = String(textValue || "");
  if (!s.trim()) return { variants: [], release_type: null, edition_number: null };
  const allowed = new Set(VARIANTS[type] || []);
  const variants = KEYWORDS.filter(([re, id]) => allowed.has(id) && re.test(s)).map(([, id]) => id);
  const release = RELEASE_KEYWORDS.find(([re]) => re.test(s))?.[1] || null;
  const m = s.match(/#?\s?(\d{1,5})\s?\/\s?(\d{1,6})/);
  return { variants: [...new Set(variants)], release_type: release, edition_number: m ? `${m[1]} / ${m[2]}` : null };
}

/** Breakdown for the dashboard's "Special copies" panel. */
export function specialBreakdown(rows) {
  const counts = new Map();
  let unofficial = 0;
  let unclassified = 0;
  let total = 0;
  for (const r of rows) {
    if (!isSpecial(r)) continue;
    total += 1;
    if (releaseTypeOf(r) === "unofficial") unofficial += 1;
    if (isUnclassifiedSpecial(r)) unclassified += 1;
    for (const v of variantsOf(r)) counts.set(v, (counts.get(v) || 0) + 1);
  }
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => ({ id, label: variantLabel(id), n }));
  return { total, unofficial, unclassified, top };
}

