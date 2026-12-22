import { api, num } from "@/lib/http";
import { createMember, listMembers } from "@/lib/services/members";
import { memberCreate } from "@/lib/services/schemas";

export const GET = api("tenant", null, ({ actor, query: q }) => listMembers(actor, { q: q.q, status: q.status, typeId: q.typeId, page: num(q.page), limit: num(q.limit) }));
export const POST = api("tenant", memberCreate, ({ actor, body }) => createMember(actor, body));
