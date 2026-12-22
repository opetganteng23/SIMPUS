import { api, num } from "@/lib/http";
import { createCopies, listCopies } from "@/lib/services/catalog";
import { copyCreate } from "@/lib/services/schemas";

export const GET = api("tenant", null, ({ actor, query: q }) => listCopies(actor, { bibId: q.bibId, branchId: q.branchId, status: q.status, code: q.code, page: num(q.page), limit: num(q.limit) }));
export const POST = api("tenant", copyCreate, ({ actor, body }) => createCopies(actor, body));
