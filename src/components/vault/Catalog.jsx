"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CategoryTabs from "./CategoryTabs";
import FilterBar from "./FilterBar";
import AlphaBar from "./AlphaBar";
import MediaGrid from "./MediaGrid";
import Wishlist from "./Wishlist";
import { OPEN_SEARCH_EVENT } from "./SearchButton";
import { CATEGORIES, catalogNumbers } from "@/lib/media";
import {
  DEFAULT_SORT,
  categoryStats,
  controlsToSearch,
  filterItems,
  itemsInCategory,
  sortForCategory,
  sortItems,
} from "@/lib/catalog";

// The A–Z bar appears once a category is big enough to need it.
const ALPHA_BAR_MIN = 24;

const EMPTY_COPY = {
  music: "No records, CDs or tapes catalogued yet.",
  video: "No films or TV series catalogued yet.",
  game: "No games catalogued yet.",
  print: "No books, comics or magazines catalogued yet.",
};

export default function Catalog({ initialRecords = [], initialControls = {}, initialSearchOpen = false, enabledTypes = ["music", "video", "game", "print"] }) {
  const [controls, setControls] = useState(() => ({
    c: enabledTypes[0] || "music",
    q: "",
    favs: false,
    special: false,
    format: "",
    genre: "",
    year: "",
    sort: DEFAULT_SORT,
    type: "",
    platform: "",
    status: "",
    view: "grid",
    todo: "",
    ...initialControls,
  }));

  const update = (patch) => setControls((prev) => ({ ...prev, ...patch }));

  // Phones: search lives behind the top-bar icon (or ?search=1 from another page).
  const [searchOpen, setSearchOpen] = useState(initialSearchOpen);
  useEffect(() => {
    const focus = () => requestAnimationFrame(() => document.getElementById("catalog-search")?.focus());
    const open = () => {
      setSearchOpen((v) => !v);
      focus();
    };
    if (initialSearchOpen) focus();
    window.addEventListener(OPEN_SEARCH_EVENT, open);
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, open);
  }, [initialSearchOpen]);

  // Category-specific filters don't carry across tabs; search, sort and view do.
  const selectCategory = (c) =>
    setControls((prev) =>
      prev.c === c
        ? prev
        : { ...prev, c, sort: sortForCategory(prev.sort, c), format: "", genre: "", year: "", favs: false, special: false, type: "", platform: "", status: "" }
    );

  // Keep the URL in sync without a navigation (same approach as before).
  useEffect(() => {
    const qs = controlsToSearch(controls, enabledTypes[0]);
    const next = `${location.pathname}${qs ? `?${qs}` : ""}`;
    if (next !== `${location.pathname}${location.search}`) {
      window.history.replaceState(null, "", next);
    }
  }, [controls, enabledTypes]);

  const owned = useMemo(() => initialRecords.filter((r) => !r.is_wishlist), [initialRecords]);
  const wishlistAll = useMemo(() => initialRecords.filter((r) => r.is_wishlist), [initialRecords]);
  const catNumbers = useMemo(() => catalogNumbers(initialRecords), [initialRecords]);

  const counts = useMemo(
    () => Object.fromEntries(CATEGORIES.map(({ id }) => [id, itemsInCategory(owned, id).length])),
    [owned]
  );

  const category = controls.c;
  const inCategory = useMemo(() => itemsInCategory(owned, category), [owned, category]);
  const wishlist = useMemo(() => itemsInCategory(wishlistAll, category), [wishlistAll, category]);
  const stats = useMemo(() => categoryStats(category, inCategory, wishlist), [category, inCategory, wishlist]);

  const visible = useMemo(
    () => sortItems(filterItems(inCategory, controls, catNumbers), controls.sort),
    [inCategory, controls, catNumbers]
  );

  // Music can also be A–Z by title; the jump bar then follows titles.
  const byTitle = controls.sort === "title-asc" && category === "music";
  const showAlphaBar = (controls.sort === "artist-asc" || byTitle) && inCategory.length >= ALPHA_BAR_MIN;
  const isFiltered =
    !!controls.q ||
    controls.favs ||
    controls.special ||
    !!controls.format ||
    !!controls.genre ||
    !!controls.year ||
    !!controls.type ||
    !!controls.platform ||
    !!controls.status ||
    !!controls.todo;

  const clearFilters = () =>
    update({ q: "", favs: false, special: false, format: "", genre: "", year: "", type: "", platform: "", status: "", todo: "" });

  const panelId = `catalog-panel-${category}`;

  return (
    <>
      <CategoryTabs
        category={category}
        counts={counts}
        stats={stats}
        onSelect={selectCategory}
        panelId={panelId}
        enabledTypes={enabledTypes}
      />

      <div id={panelId} role="tabpanel" aria-labelledby={`catalog-tab-${category}`}>
        <FilterBar category={category} controls={controls} items={inCategory} onChange={update} searchOpen={searchOpen} />

        {showAlphaBar ? <AlphaBar items={visible} byTitle={byTitle} /> : null}

        {inCategory.length === 0 ? (
          <EmptyState>
            <p>{EMPTY_COPY[category]}</p>
            <Link href={`/admin/new?type=${category}`} className="font-medium underline underline-offset-[5px]">
              Add to catalogue
            </Link>
          </EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState>
            <p>No matches{controls.q ? ` for “${controls.q}”` : ""}.</p>
            {isFiltered ? (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-11 font-medium underline underline-offset-[5px] hover:text-signal"
              >
                Clear filters
              </button>
            ) : null}
          </EmptyState>
        ) : (
          <MediaGrid
            category={category}
            items={visible}
            catNumbers={catNumbers}
            view={controls.view}
            anchorLetters={showAlphaBar}
            byTitle={byTitle}
          />
        )}

        {category === "game" || wishlist.length > 0 ? <Wishlist items={wishlist} /> : null}
      </div>
    </>
  );
}

function EmptyState({ children }) {
  return (
    <div className="flex flex-col items-start gap-2 border-b border-rule py-16 text-muted">{children}</div>
  );
}
