import { api } from "@/lib/http";
import { exportReport, runReport } from "@/lib/services/reports";

export const GET = api("tenant", null, async ({ actor, params, query: q }) => {
  const f = { from: q.from, to: q.to, branchId: q.branchId, categoryId: q.categoryId, memberTypeId: q.memberTypeId };
  if (q.format !== "csv") return runReport(actor, params.type, f);
  const file = await exportReport(actor, params.type, f);
  return new Response(file.body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file.filename}"`, "Cache-Control": "no-store" } });
});
