import ManageTable from "@/components/vault/admin/ManageTable";
import { requireUser } from "@/lib/auth";
import { listRecords } from "@/lib/records";
import { readManageParams } from "@/lib/manage";
import { catalogNumbers } from "@/lib/media";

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
];

export default async function ManagePage({ searchParams }) {
  await requireUser("/admin/manage");
  const sp = await searchParams;
  const { data: rows, error } = await listRecords(COLUMNS);
  const numbers = Object.fromEntries(catalogNumbers(rows));

  return (
    <main className="tabular-nums">
      {error ? (
        <div role="alert" className="mt-6 border border-signal px-4 py-3 text-sm text-signal">
          Couldn&apos;t load your collection: {error}
        </div>
      ) : null}
      <ManageTable rows={rows} numbers={numbers} initialParams={readManageParams(sp)} />
    </main>
  );
}
