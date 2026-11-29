// src/app/(app)/dashboard/classic/page.js
// The original vinyl dashboard (charts, spend, Spotify listening), kept while the new
// /dashboard is rolled out.
import Dashboard from "@/components/dashboard";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listRecords } from "@/lib/records";

export const dynamic = "force-dynamic";

const isOwnedMusic = (r) => (r.media_type || "music") === "music" && !r.is_wishlist;

export default async function DashboardPage() {
  await requireUser("/dashboard/classic");
  // Session client, filtered to the signed-in user's own rows (see src/lib/records.js).
  const { data, error } = await listRecords([
    "id",
    "artist",
    "album",
    "year",
    "quantity",
    "format",
    "is_special",
    "is_favorite",
    "created_at",
    "updated_at",
    "genre",
    "media_type",
    "is_wishlist",
  ]);
  const warningMessage = error ? `Dashboard data is temporarily unavailable: ${error}` : "";

  // Vinyl dashboard: only music, and only items actually owned (not wishlist).
  const records = (Array.isArray(data) ? data : []).filter(isOwnedMusic);

  return (
    <main className="max-w-6xl mx-auto p-4 space-y-6">
      {warningMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 text-sm"
        >
          {warningMessage}
        </div>
      ) : null}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Classic dashboard</h1>
        <Link href="/dashboard" className="text-sm underline">
          ← Back to dashboard
        </Link>
      </div>
      <Dashboard initialRecords={records} />
    </main>
  );
}
