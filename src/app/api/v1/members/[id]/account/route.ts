import { z } from "zod";
import { api } from "@/lib/http";
import { createMemberAccount, memberAccountAction } from "@/lib/services/members";

export const POST = api("tenant", z.object({ action: z.enum(["create", "reset", "lock", "unlock"]) }), ({ actor, params, body }) =>
  body.action === "create" ? createMemberAccount(actor, params.id) : memberAccountAction(actor, params.id, body.action));
