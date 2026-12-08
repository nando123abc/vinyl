import { redirect } from "next/navigation";
import CollectionsForm from "@/components/vault/CollectionsForm";
import { requireUser, safeNext } from "@/lib/auth";
import { getProfile } from "@/lib/profile";

export const dynamic = "force-dynamic";
export const metadata = { title: "What do you collect? · Vault" };

// First sign-in for a new account: pick the collections to show.
export default async function SetupPage({ searchParams }) {
  await requireUser("/setup");
  const sp = await searchParams;
  const next = safeNext(typeof sp?.next === "string" ? sp.next : "/");
  const profile = await getProfile();
  if (profile.exists) redirect(next);

  return (
    <main>
      <section className="flex flex-col gap-3 pt-6 pb-6 md:pt-10 md:pb-8">
        <span className="font-catalog text-xs text-muted">Welcome to your vault</span>
        <h1 className="text-[clamp(44px,8vw,80px)] leading-[0.9] font-extrabold tracking-[-0.055em]">What do you collect?</h1>
        <p className="max-w-[560px] text-lg text-[#4a463f]">
          Pick what you keep on the shelf. You&apos;ll only see these in your catalogue, dashboard and forms. You can change
          it any time in Settings.
        </p>
      </section>
      <div className="border-t-2 border-ink pt-6">
        <CollectionsForm next={next} submitLabel="Continue" />
      </div>
    </main>
  );
}
