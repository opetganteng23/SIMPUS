import { z } from "zod";
import { api } from "@/lib/http";
import { setTenantActive } from "@/lib/services/admin";
import { reason } from "@/lib/services/schemas";

export const PATCH = api("session", z.object({ active: z.boolean(), reason }), ({ actor, params, body }) => setTenantActive(actor, params.id, body.active, body.reason));
