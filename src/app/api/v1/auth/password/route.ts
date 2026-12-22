import { cookies } from "next/headers";
import { api } from "@/lib/http";
import { changePassword } from "@/lib/services/auth";
import { changePasswordSchema } from "@/lib/services/schemas";
import { COOKIE } from "@/lib/session";

export const POST = api("session", changePasswordSchema, async ({ actor, body }) => {
  await changePassword(actor, body);
  (await cookies()).delete(COOKIE);
}, { allowPasswordChange: true });
