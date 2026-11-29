import { Suspense } from "react";
import CatalogueAdmin from "@/components/admin/CatalogueAdmin";

export const metadata = { title: "Catalogue admin · Vault" };

// New add/edit flow for music, video and games. Lives beside the classic /admin until it's
// been tested; then /admin can switch over to it.
export default function CatalogueAdminPage() {
  return (
    <Suspense fallback={<p className="pt-6 text-sm text-spotify-secondary-gray">Loading…</p>}>
      <CatalogueAdmin />
    </Suspense>
  );
}
