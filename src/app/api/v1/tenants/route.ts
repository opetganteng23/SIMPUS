import { api } from "@/lib/http";
import { createTenant, listTenants } from "@/lib/services/admin";
import { tenantCreate } from "@/lib/services/schemas";

export const GET = api("session", null, ({ actor }) => listTenants(actor));
export const POST = api("session", tenantCreate, ({ actor, body }) => createTenant(actor, body));
