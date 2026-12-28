// GET /api/lookup/print?q=nausicaa  → { results: [...] }   (title, author or ISBN)
// Admin-only, like the other lookup routes. Open Library needs no key.
import { searchBooks, OpenLibraryBusyError } from "@/lib/providers/openlibrary";
import { adminLookup, json, readQuery } from "@/lib/lookupRoute";

export const dynamic = "force-dynamic";

export async function GET(request) {
  return adminLookup(request, {
    name: "Open Library",
    isConfigured: () => true,
    handler: async (sp) => {
      const { q, error } = readQuery(sp);
      if (error) return error;
      try {
        return json({ results: await searchBooks(q) });
      } catch (err) {
        if (err instanceof OpenLibraryBusyError) {
          return json({ error: "busy", message: "Open Library is busy. Wait a moment, or enter the details manually." }, 503);
        }
        throw err;
      }
    },
  });
}
