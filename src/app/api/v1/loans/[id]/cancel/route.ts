import { api } from "@/lib/http";
import { cancelDraft } from "@/lib/services/circulation";
import { reasonSchema } from "@/lib/services/schemas";
export const POST = api("tenant", reasonSchema, ({ actor, params, body }) => cancelDraft(actor, params.id, body.reason));
