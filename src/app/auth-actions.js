"use server";
// Server actions for the front-page sign-in, password reset and sign-out.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { safeNext } from "@/lib/auth";

async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signIn(_prev, formData) {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const next = safeNext(String(formData.get("next") || "/"));
  if (!email || !password) return { error: "Enter your email and password.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Don't reveal whether the email exists.
    const message = /invalid login credentials/i.test(error.message)
      ? "That email and password don't match."
      : error.message;
    return { error: message, email };
  }
  revalidatePath("/", "layout");
  redirect(next);
}

export async function requestPasswordReset(_prev, formData) {
  const email = String(formData.get("email") || "").trim();
  if (!email) return { error: "Enter your email first.", email };
  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  // Same message either way, so the form can't be used to probe which emails have accounts.
  if (error && !/rate limit/i.test(error.message)) console.error("[auth] reset request failed:", error.message);
  if (error && /rate limit/i.test(error.message)) return { error: "Too many requests. Try again in a few minutes.", email };
  return { sent: true, email };
}

export async function updatePassword(_prev, formData) {
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirm") || "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password !== confirm) return { error: "The two passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
