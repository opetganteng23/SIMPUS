import { api } from "@/lib/http";
import { renew } from "@/lib/services/circulation";
import { itemIds } from "@/lib/services/schemas";
export const POST = api("tenant", itemIds, ({ actor, params, body }) => renew(actor, params.id, body.itemIds));
