// GET /api/lookup/music?q=kind of blue                         → { results: [...] }  (MusicBrainz search)
// GET /api/lookup/music?id=<mbid>&rg=<rgid>&artist=…&album=…    → { result: { cover_url } }
//   Cover for a picked release: Cover Art Archive (release, then release group), then the same
//   Spotify / iTunes resolver the classic admin's "Find cover" uses.
// Owners only (session cookie). MusicBrainz is rate limited, so searches are throttled + cached.
import { searchReleases, coverArtFor, MusicBrainzBusyError } from "@/lib/providers/musicbrainz";
import { resolveCoverUrl } from "@/lib/coverResolver";
import { adminLookup, json, readQuery } from "@/lib/lookupRoute";

export const dynamic = "force-dynamic";
const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request) {
  return adminLookup(request, {
    name: "MusicBrainz",
    isConfigured: () => true, // no key needed
    handler: async (sp) => {
      const id = sp.get("id");
      if (id) {
        if (!MBID.test(id)) return json({ error: "invalid_id" }, 400);
        const rg = sp.get("rg");
        let cover = await coverArtFor(id, rg && MBID.test(rg) ? rg : null);
        if (!cover) {
          const artist = (sp.get("artist") || "").slice(0, 200);
          const album = (sp.get("album") || "").slice(0, 200);
          if (artist && album) cover = (await resolveCoverUrl({ artist, album })).image;
        }
        return json({ result: { cover_url: cover || null } });
      }
      const { q, error } = readQuery(sp);
      if (error) return error;
      try {
        return json({ results: await searchReleases(q) });
      } catch (err) {
        if (err instanceof MusicBrainzBusyError) {
          return json({ error: "busy", message: "MusicBrainz is busy. Wait a moment and try again." }, 503);
        }
        throw err;
      }
    },
  });
}
