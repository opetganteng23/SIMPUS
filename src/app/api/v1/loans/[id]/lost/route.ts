import { api } from "@/lib/http";
import { declareLost } from "@/lib/services/circulation";
import { lostSchema } from "@/lib/services/schemas";
export const POST = api("tenant", lostSchema, ({ actor, params, body }) => declareLost(actor, params.id, body.itemId, body.reason));
