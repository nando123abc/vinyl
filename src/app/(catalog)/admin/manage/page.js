import ManageTable from "@/components/vault/admin/ManageTable";
import { requireUser } from "@/lib/auth";
import { listRecords } from "@/lib/records";
import { readManageParams } from "@/lib/manage";
import { catalogNumbers, mediaTypeOf, orderTypesByCount } from "@/lib/media";
import { requireSetup } from "@/lib/profile";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manage · Vault" };

const COLUMNS = [
  "id",
  "media_type",
  "sub_type",
  "is_wishlist",
  "artist",
  "album",
  "title",
  "creator",
  "year",
  "format",
  "platform",
  "edition",
  "location",
  "condition",
  "media_grade",
  "sleeve_grade",
  "is_favorite",
  "lent_to",
  "cover_url",
  "created_at",
  "updated_at",
  "quantity",
  "is_special",
  "release_type",
  "variants",
  "edition_number",
  "price_paid",
  "cost_cents",
  "purchased_from",
  "label",
  "spine_number",
  "isbn",
  "issue",
];

export default async function ManagePage({ searchParams }) {
  await requireUser("/admin/manage");
  const sp = await searchParams;
  const { enabled_types: chosen } = await requireSetup("/admin/manage");
  const { data: allRows, error } = await listRecords(COLUMNS);
  // Biggest collection first, matching the catalogue tabs.
  const enabled = orderTypesByCount(chosen, allRows);
  // Catalogue numbers come from the whole vault so they match the catalogue.
  const numbers = Object.fromEntries(catalogNumbers(allRows));
  const rows = allRows.filter((r) => enabled.includes(mediaTypeOf(r)));

  return (
    <main className="tabular-nums">
      {error ? (
        <div role="alert" className="mt-6 border border-signal px-4 py-3 text-sm text-signal">
          Couldn&apos;t load your collection: {error}
        </div>
      ) : null}
      <ManageTable rows={rows} numbers={numbers} initialParams={readManageParams(sp)} enabledTypes={enabled} />
    </main>
  );
}
