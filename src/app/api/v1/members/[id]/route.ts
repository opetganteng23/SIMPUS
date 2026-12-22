import { api } from "@/lib/http";
import { getMember, updateMember } from "@/lib/services/members";
import { memberUpdate } from "@/lib/services/schemas";

export const GET = api("tenant", null, ({ actor, params }) => getMember(actor, params.id));
export const PATCH = api("tenant", memberUpdate, ({ actor, params, body }) => updateMember(actor, params.id, body));
