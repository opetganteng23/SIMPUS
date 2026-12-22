import { api, num } from "@/lib/http";
import { myLoans } from "@/lib/services/circulation";

export const GET = api("tenant", null, ({ actor, query }) => myLoans(actor, { active: query.active ? query.active === "true" : undefined, page: num(query.page) }));
