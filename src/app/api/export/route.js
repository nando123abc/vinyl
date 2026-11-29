// GET /api/export?format=csv|json&scope=all|view&…manage filters
// Downloads the signed-in owner's own records. 401 when signed out, 403 if not on the
// allow-list. Reads with the user's session (RLS applies) and owner_id = user.
import { requireOwner } from "@/lib/adminAuth";
import { RECORDS_TABLE } from "@/lib/db";
import { exportFilename, toCSV, toJSON } from "@/lib/export";
import { catalogNumbers } from "@/lib/media";
import { filterManage, readManageParams } from "@/lib/manage";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const auth = await requireOwner(request);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status, headers: { "Cache-Control": "no-store" } });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "json" ? "json" : "csv";
  const scope = searchParams.get("scope") === "view" ? "view" : "all";

  // select * so new columns are included automatically.
  const { data, error } = await auth.supabase
    .from(RECORDS_TABLE)
    .select("*")
    .eq("owner_id", auth.user.id)
    .order("created_at", { ascending: true });
  if (error) {
    console.error("[export] read failed:", error.message);
    return Response.json({ error: "read_failed" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  const all = data || [];

  let rows = all;
  if (format === "csv" && scope === "view") {
    const params = readManageParams(searchParams);
    rows = filterManage(all, params, catalogNumbers(all));
  }

  const now = new Date();
  const body = format === "json" ? toJSON(all, { table: RECORDS_TABLE, now }) : toCSV(rows, all);
  const filename = exportFilename(format, { scope: scope === "view" ? "view" : "", now });

  return new Response(body, {
    headers: {
      "Content-Type": format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
