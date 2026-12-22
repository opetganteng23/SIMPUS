import { api } from "@/lib/http";
import { getLoan } from "@/lib/services/circulation";

export const GET = api("tenant", null, ({ actor, params }) => getLoan(actor, params.id));
