import { api } from "@/lib/http";
import { undoReturn } from "@/lib/services/circulation";
import { lostSchema } from "@/lib/services/schemas";
export const POST = api("tenant", lostSchema, ({ actor, params, body }) => undoReturn(actor, params.id, body.itemId, body.reason));
