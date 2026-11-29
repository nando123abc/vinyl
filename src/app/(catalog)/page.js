// src/app/(catalog)/page.js
import Catalog from "@/components/vault/Catalog";
import { readControls } from "@/lib/catalog";
import { LIST_COLUMNS, selectWithFallback } from "@/lib/recordsRest";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }) {
  const sp = await searchParams;
  const { data, error } = await selectWithFallback(LIST_COLUMNS, "order=artist.asc");

  if (error) console.error("[home] Supabase REST request failed:", error);
  const warningMessage = error ? `Catalogue is temporarily unavailable: ${error}` : "";
  const records = Array.isArray(data) ? data : [];

  return (
    <main>
      {warningMessage ? (
        <div role="alert" className="mt-6 border border-signal px-4 py-3 text-sm text-signal">
          {warningMessage}
        </div>
      ) : null}
      <Catalog initialRecords={records} initialControls={readControls(sp)} />
    </main>
  );
}
