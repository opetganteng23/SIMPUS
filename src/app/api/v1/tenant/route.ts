import { api } from "@/lib/http";
import { updateTenant } from "@/lib/services/admin";
import { getTenant } from "@/lib/services/common";
import { tenantUpdate } from "@/lib/services/schemas";

export const GET = api("tenant", null, ({ actor }) => getTenant(actor.tenantId));
export const PATCH = api("tenant", tenantUpdate, ({ actor, body }) => updateTenant(actor, body));
