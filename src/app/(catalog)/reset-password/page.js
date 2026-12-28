import { requireUser } from "@/lib/auth";
import ResetPasswordForm from "@/components/vault/ResetPasswordForm";

export const metadata = { title: "Choose a password · Vault" };
export const dynamic = "force-dynamic";

// Reached from the reset email via /auth/callback, which signs the user in first.
export default async function ResetPasswordPage() {
  const user = await requireUser("/reset-password");
  return (
    <main>
      <div className="flex flex-col gap-6 py-12">
        <h1 className="text-[clamp(40px,7vw,76px)] leading-[0.92] font-extrabold tracking-[-0.05em]">
          Choose a password
        </h1>
        <p className="font-catalog text-xs text-muted">{user.email}</p>
        <ResetPasswordForm />
      </div>
    </main>
  );
}
