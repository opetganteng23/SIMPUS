import { api } from "@/lib/http";
import { createUser, listUsers } from "@/lib/services/admin";
import { userCreate } from "@/lib/services/schemas";

export const GET = api("tenant", null, ({ actor }) => listUsers(actor));
export const POST = api("tenant", userCreate, ({ actor, body }) => createUser(actor, body));
