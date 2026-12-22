import { api } from "@/lib/http";
import { listPolicies, savePolicy } from "@/lib/services/admin";
import { policySchema } from "@/lib/services/schemas";

export const GET = api("tenant", null, ({ actor }) => listPolicies(actor));
export const POST = api("tenant", policySchema, ({ actor, body }) => savePolicy(actor, body));
