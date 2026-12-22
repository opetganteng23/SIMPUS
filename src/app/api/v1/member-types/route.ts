import { api } from "@/lib/http";
import { createMaster, getMasters } from "@/lib/services/admin";
import { masterSchemas } from "@/lib/services/schemas";

export const GET = api("tenant", null, async ({ actor }) => (await getMasters(actor.tenantId)).memberTypes);
export const POST = api("tenant", masterSchemas.memberTypes.create, ({ actor, body }) => createMaster(actor, "memberTypes", body));
