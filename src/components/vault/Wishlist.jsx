import Link from "next/link";
import { displayTitle, mediaTypeOf } from "@/lib/media";

/** Wishlist rows: title on the left, platform (games) or format on the right. */
export default function Wishlist({ items }) {
  return (
    <section aria-labelledby="wishlist-heading" className="mt-14 flex flex-col gap-5 border-t-2 border-ink pt-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="wishlist-heading" className="text-[28px] font-extrabold tracking-[-0.03em]">
          Wishlist
        </h2>
        <Link href="/admin/new?type=game" className="inline-flex min-h-11 items-center font-medium underline underline-offset-[5px]">
          Add to wishlist
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="text-muted">Nothing on the wishlist yet.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-7 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 border-b border-rule py-3">
              <Link href={`/item/${r.id}`} className="font-semibold">
                {displayTitle(r)}
              </Link>
              <span className="shrink-0 font-catalog text-xs text-muted">
                {mediaTypeOf(r) === "game" ? r.platform : r.format}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
