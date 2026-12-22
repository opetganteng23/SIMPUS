import { api } from "@/lib/http";
import { checkout } from "@/lib/services/circulation";
import { checkoutSchema } from "@/lib/services/schemas";

export const POST = api("tenant", checkoutSchema, ({ actor, body }) => checkout(actor, body));
