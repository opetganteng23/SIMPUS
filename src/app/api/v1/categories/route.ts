import { api } from "@/lib/http";
import { createMaster, getMasters } from "@/lib/services/admin";
import { masterSchemas } from "@/lib/services/schemas";

export const GET = api("tenant", null, async ({ actor }) => (await getMasters(actor.tenantId)).categories);
export const POST = api("tenant", masterSchemas.categories.create, ({ actor, body }) => createMaster(actor, "categories", body));
