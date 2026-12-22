import { cols } from "@/lib/db";
import { notFound, unauthorized } from "@/lib/errors";
import { api, num } from "@/lib/http";
import { createBib, searchCatalog } from "@/lib/services/catalog";
import { bibCreate } from "@/lib/services/schemas";

/** Publik memakai ?tenant=kode-institusi; pengguna yang masuk memakai institusinya sendiri. */
export const GET = api("public", null, async ({ actor, query: q }) => {
  let tenantId = actor?.tenantId;
  if (!tenantId) {
    const t = q.tenant ? await (await cols()).tenants.findOne({ slug: q.tenant, active: true }) : null;
    if (!t) throw notFound("Institusi");
    if (!t.publicCatalog) throw unauthorized("Katalog institusi ini hanya untuk pengguna yang masuk.");
    tenantId = t._id;
  }
  return searchCatalog(tenantId, { q: q.q?.slice(0, 200), categoryId: q.categoryId, branchId: q.branchId, language: q.language, year: num(q.year), page: num(q.page), limit: num(q.limit) });
});
export const POST = api("tenant", bibCreate, ({ actor, body }) => createBib(actor, body));
