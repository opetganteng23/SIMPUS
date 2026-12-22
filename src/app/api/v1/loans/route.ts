import { api, num } from "@/lib/http";
import { listLoanItems } from "@/lib/services/circulation";

export const GET = api("tenant", null, ({ actor, query: q }) => listLoanItems(actor, { status: q.status, memberId: q.memberId, branchId: q.branchId, page: num(q.page), limit: num(q.limit) }));
