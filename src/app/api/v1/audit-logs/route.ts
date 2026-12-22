import { api, num } from "@/lib/http";
import { listAudit } from "@/lib/services/admin";

export const GET = api("tenant", null, ({ actor, query: q }) => listAudit(actor, { action: q.action, page: num(q.page), limit: num(q.limit) }));
