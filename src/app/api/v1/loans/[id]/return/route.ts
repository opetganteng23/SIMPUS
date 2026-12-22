import { api } from "@/lib/http";
import { returnCopy } from "@/lib/services/circulation";
import { returnSchema } from "@/lib/services/schemas";
export const POST = api("tenant", returnSchema, ({ actor, params, body }) => returnCopy(actor, body, params.id));
