// src/app/(catalog)/page.js
import Catalog from "@/components/vault/Catalog";
import Welcome from "@/components/vault/Welcome";
import { normalizeSort, readControls, sortForCategory } from "@/lib/catalog";
import { getUser, safeNext } from "@/lib/auth";
import { listRecords } from "@/lib/records";
import { requireSetup } from "@/lib/profile";
import { mediaTypeOf, orderTypesByCount } from "@/lib/media";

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

  const { enabled_types: chosen } = await requireSetup("/");
  const { data: all, error } = await listRecords();
  // Biggest collection first: it's the first tab and what opens without ?c=.
  const enabled = orderTypesByCount(chosen, all);
  // Only the collections this account has switched on.
  const records = all.filter((r) => enabled.includes(mediaTypeOf(r)));
  const controls = readControls(sp);
  if (!sp?.c || !enabled.includes(controls.c)) {
    controls.c = enabled[0];
    controls.sort = sortForCategory(normalizeSort(String(sp?.sort || "")), controls.c);
  }
  const warningMessage = error ? `Catalogue is temporarily unavailable: ${error}` : "";

  return (
    <main>
      {warningMessage ? (
        <div role="alert" className="mt-6 border border-signal px-4 py-3 text-sm text-signal">
          {warningMessage}
        </div>
      ) : null}
      <Catalog initialRecords={records} initialControls={controls} initialSearchOpen={sp?.search === "1"} enabledTypes={enabled} />
    </main>
  );
}
