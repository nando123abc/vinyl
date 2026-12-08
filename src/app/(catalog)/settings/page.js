import Link from "next/link";
import CollectionsForm from "@/components/vault/CollectionsForm";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/profile";
import { signOut } from "@/app/auth-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings · Vault" };

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const profile = await getProfile();

  return (
    <main>
      <section className="flex flex-col gap-2 pt-6 pb-6 md:pt-10">
        <span className="font-catalog text-xs text-muted">{user.email}</span>
        <h1 className="text-[clamp(52px,9vw,80px)] leading-[0.9] font-extrabold tracking-[-0.055em]">Settings</h1>
      </section>

      <section aria-labelledby="collections-heading" className="border-t-2 border-ink pt-4 pb-10">
        <h2 id="collections-heading" className="mb-1 text-[28px] font-extrabold tracking-[-0.03em]">
          Collections
        </h2>
        <p className="mb-5 text-[#4a463f]">Choose what appears in your catalogue, dashboard, Add and Manage.</p>
        <CollectionsForm initial={profile.enabled_types} />
      </section>

      <section aria-labelledby="data-heading" className="border-t-2 border-ink pt-4 pb-10">
        <h2 id="data-heading" className="mb-3 text-[28px] font-extrabold tracking-[-0.03em]">
          Your data
        </h2>
        <ul className="flex flex-col">
          <li>
            <a href="/api/export?format=csv&scope=all" className="flex min-h-11 items-center justify-between border-b border-rule py-2.5">
              <span className="font-semibold">Download everything (CSV)</span>
              <span className="font-catalog text-xs text-muted">Excel / Numbers →</span>
            </a>
          </li>
          <li>
            <a href="/api/export?format=json" className="flex min-h-11 items-center justify-between border-b border-rule py-2.5">
              <span className="font-semibold">Full backup (JSON)</span>
              <span className="font-catalog text-xs text-muted">every field →</span>
            </a>
          </li>
        </ul>
      </section>

      <section aria-labelledby="account-heading" className="border-t-2 border-ink pt-4">
        <h2 id="account-heading" className="mb-3 text-[28px] font-extrabold tracking-[-0.03em]">
          Account
        </h2>
        {/* Phones: this page is the Account tab, so Sign out is a full-width button. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <Link href="/reset-password" className="inline-flex h-12 items-center justify-center border border-ink px-4 font-semibold hover:bg-ink/5 sm:h-11">
            Change password
          </Link>
          <form action={signOut}>
            <button type="submit" className="inline-flex h-12 w-full items-center justify-center bg-ink px-4 font-semibold text-paper hover:bg-signal sm:h-11 sm:w-auto sm:bg-transparent sm:px-2 sm:text-ink sm:underline sm:underline-offset-4 sm:hover:text-signal">
              Sign out
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
