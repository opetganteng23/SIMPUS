import { api } from "@/lib/http";
import { resetUser } from "@/lib/services/admin";

export const POST = api("tenant", null, ({ actor, params }) => resetUser(actor, params.id));
