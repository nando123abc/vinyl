// GET /api/lookup/video?q=dune[&type=movie|tv]  → { results: [...] }   (search)
// GET /api/lookup/video?id=438631&type=movie     → { result: {...} }    (details incl. director)
// Admin-only: send the Supabase access token as `Authorization: Bearer <token>`.
import { searchVideo, getVideo } from "@/lib/providers/tmdb";
import { adminLookup, json, readQuery } from "@/lib/lookupRoute";

export const dynamic = "force-dynamic";

export async function GET(request) {
  return adminLookup(request, {
    name: "TMDB",
    isConfigured: () => !!process.env.TMDB_READ_TOKEN,
    handler: async (sp) => {
      const type = ["movie", "tv"].includes(sp.get("type")) ? sp.get("type") : "multi";
      const id = sp.get("id");
      if (id) {
        if (!/^\d{1,10}$/.test(id) || type === "multi") return json({ error: "invalid_id" }, 400);
        return json({ result: await getVideo(id, type) });
      }
      const { q, error } = readQuery(sp);
      if (error) return error;
      return json({ results: await searchVideo(q, { type }) });
    },
  });
}
