// Shared plumbing for the admin-only metadata lookup routes (/api/lookup/*).
import "server-only";
import { requireOwner } from "@/lib/adminAuth";

const NO_STORE = { "Cache-Control": "private, no-store" };
export const MAX_QUERY_LENGTH = 120;

export const json = (body, status = 200) => Response.json(body, { status, headers: NO_STORE });

/**
 * Gate on admin auth, then run `handler(searchParams)`.
 * `isConfigured()` reports whether the provider's env vars are set (503 if not).
 */
export async function adminLookup(request, { name, isConfigured, handler }) {
  const auth = await requireOwner(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  if (!isConfigured()) {
    return json({ error: "not_configured", message: `${name} lookups are not configured on this server.` }, 503);
  }

  const { searchParams } = new URL(request.url);
  try {
    return await handler(searchParams);
  } catch (err) {
    // Provider errors carry status text only (no secrets); log and return a generic 502.
    console.error(`[lookup/${name}]`, err?.message || err);
    return json({ error: "upstream_failed", message: `${name} lookup failed. Try again, or enter details by hand.` }, 502);
  }
}

export function readQuery(searchParams) {
  const q = (searchParams.get("q") || "").trim();
  if (!q) return { error: json({ error: "missing_query" }, 400) };
  if (q.length > MAX_QUERY_LENGTH) return { error: json({ error: "query_too_long" }, 400) };
  return { q };
}
