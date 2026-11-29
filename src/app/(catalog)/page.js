// src/app/(catalog)/page.js
import Catalog from "@/components/vault/Catalog";
import Welcome from "@/components/vault/Welcome";
import { readControls } from "@/lib/catalog";
import { getUser, safeNext } from "@/lib/auth";
import { listRecords } from "@/lib/records";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }) {
  const sp = await searchParams;
  const user = await getUser();

  // Signed out: the front page only. The collection is never queried.
  if (!user) {
    return (
      <Welcome
        next={safeNext(typeof sp?.next === "string" ? sp.next : "/")}
        authError={typeof sp?.auth_error === "string" ? sp.auth_error : ""}
      />
    );
  }

  const { data: records, error } = await listRecords();
  const warningMessage = error ? `Catalogue is temporarily unavailable: ${error}` : "";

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
