import { api } from "@/lib/http";
import { completeDraft } from "@/lib/services/circulation";

export const POST = api("tenant", null, ({ actor, params }) => completeDraft(actor, params.id));
