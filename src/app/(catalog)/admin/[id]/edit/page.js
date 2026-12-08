import Link from "next/link";
import { notFound } from "next/navigation";
import ItemForm from "@/components/vault/admin/ItemForm";
import { requireUser } from "@/lib/auth";
import { getFormContext, getFullRecord } from "@/lib/records";
import { recordToForm } from "@/lib/adminRecords";
import { catalogNumbers, displayTitle } from "@/lib/media";
import { discogsConfigured } from "@/lib/providers/discogs";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const r = await getFullRecord(id);
  return { title: r ? `Edit ${displayTitle(r)} · Vault` : "Edit · Vault" };
}

export default async function EditPage({ params }) {
  const { id } = await params;
  await requireUser(`/admin/${id}/edit`);
  const [record, ctx] = await Promise.all([getFullRecord(id), getFormContext()]);
  if (!record) notFound();
  const itemNumber = catalogNumbers(ctx.rows).get(record.id) || "";

  return (
    <main>
      <section className="hidden flex-col gap-2 pt-9 pb-6 md:flex">
        <nav aria-label="Breadcrumb" className="font-catalog text-xs text-muted">
          <Link href="/admin/manage" className="underline-offset-4 hover:underline">
            Manage
          </Link>{" "}
          › {itemNumber || "Edit"}
        </nav>
        <h1 className="text-[clamp(36px,6vw,64px)] leading-[0.95] font-extrabold tracking-[-0.05em] break-words">
          Edit {displayTitle(record)}
        </h1>
      </section>
      <ItemForm
        mode="edit"
        initialForm={recordToForm(record)}
        itemNumber={itemNumber}
        locations={ctx.locations}
        musicSources={discogsConfigured() ? ["discogs", "musicbrainz"] : ["musicbrainz"]}
      />
    </main>
  );
}
