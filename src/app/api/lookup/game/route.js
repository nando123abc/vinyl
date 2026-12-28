// GET /api/lookup/game?q=elden ring  → { results: [...] }   (search)
// GET /api/lookup/game?id=119133     → { result: {...} }    (single game)
// Admin-only: send the Supabase access token as `Authorization: Bearer <token>`.
import { searchGames, getGame } from "@/lib/providers/igdb";
import { adminLookup, json, readQuery } from "@/lib/lookupRoute";

export const dynamic = "force-dynamic";

export async function GET(request) {
  return adminLookup(request, {
    name: "IGDB",
    isConfigured: () => !!(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET),
    handler: async (sp) => {
      const id = sp.get("id");
      if (id) {
        if (!/^\d{1,10}$/.test(id)) return json({ error: "invalid_id" }, 400);
        const result = await getGame(id);
        return result ? json({ result }) : json({ error: "not_found" }, 404);
      }
      const { q, error } = readQuery(sp);
      if (error) return error;
      return json({ results: await searchGames(q) });
    },
  });
}
