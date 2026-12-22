import { api } from "@/lib/http";
import { getCopy, updateCopy } from "@/lib/services/catalog";
import { copyUpdate } from "@/lib/services/schemas";

export const GET = api("tenant", null, ({ actor, params }) => getCopy(actor, params.id));
export const PATCH = api("tenant", copyUpdate, ({ actor, params, body }) => updateCopy(actor, params.id, body));
