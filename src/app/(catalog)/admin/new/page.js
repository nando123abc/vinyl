import Link from "next/link";
import ItemForm from "@/components/vault/admin/ItemForm";
import { requireUser } from "@/lib/auth";
import { getFormContext } from "@/lib/records";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add to catalogue · Vault" };

export default async function AddPage({ searchParams }) {
  await requireUser("/admin/new");
  const sp = await searchParams;
  const type = ["music", "video", "game"].includes(sp?.type) ? sp.type : "music";
  const { next, locations } = await getFormContext();

  return (
    <main>
      <section className="flex flex-col gap-2 pt-9 pb-6">
        <nav aria-label="Breadcrumb" className="font-catalog text-xs text-muted">
          <Link href="/admin/manage" className="underline-offset-4 hover:underline">
            Manage
          </Link>{" "}
          › Add
        </nav>
        <h1 className="text-[clamp(40px,7vw,64px)] leading-[0.95] font-extrabold tracking-[-0.05em]">Add to catalogue</h1>
      </section>
      <ItemForm mode="new" initialType={type} nextNumbers={next} locations={locations} />
    </main>
  );
}
