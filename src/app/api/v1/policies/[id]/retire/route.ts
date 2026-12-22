import { api } from "@/lib/http";
import { retirePolicy } from "@/lib/services/admin";
import { reasonSchema } from "@/lib/services/schemas";

export const POST = api("tenant", reasonSchema, ({ actor, params, body }) => retirePolicy(actor, params.id, body.reason));
