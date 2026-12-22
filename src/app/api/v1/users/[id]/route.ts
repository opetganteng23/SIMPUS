import { api } from "@/lib/http";
import { updateUser } from "@/lib/services/admin";
import { userUpdate } from "@/lib/services/schemas";

export const PATCH = api("tenant", userUpdate, ({ actor, params, body }) => updateUser(actor, params.id, body));
