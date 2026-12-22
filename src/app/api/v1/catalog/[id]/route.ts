import { cols } from "@/lib/db";
import { notFound, unauthorized } from "@/lib/errors";
import { api } from "@/lib/http";
import { getCatalogDetail, updateBib } from "@/lib/services/catalog";
import { bibUpdate } from "@/lib/services/schemas";

export const GET = api("public", null, async ({ actor, params, query }) => {
  if (actor?.tenantId) return getCatalogDetail(actor.tenantId, params.id);
  const t = query.tenant ? await (await cols()).tenants.findOne({ slug: query.tenant, active: true }) : null;
  if (!t) throw notFound("Institusi");
  if (!t.publicCatalog) throw unauthorized("Katalog institusi ini hanya untuk pengguna yang masuk.");
  return getCatalogDetail(t._id, params.id);
});
export const PATCH = api("tenant", bibUpdate, ({ actor, params, body }) => updateBib(actor, params.id, body));
