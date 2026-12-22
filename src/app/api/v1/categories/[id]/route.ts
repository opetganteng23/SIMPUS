import { api } from "@/lib/http";
import { updateMaster } from "@/lib/services/admin";
import { masterSchemas } from "@/lib/services/schemas";

export const PATCH = api("tenant", masterSchemas.categories.update, ({ actor, params, body }) => updateMaster(actor, "categories", params.id, body));
