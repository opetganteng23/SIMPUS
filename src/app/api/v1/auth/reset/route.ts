import { api } from "@/lib/http";
import { resetPassword } from "@/lib/services/auth";
import { resetSchema } from "@/lib/services/schemas";

export const POST = api("public", resetSchema, ({ body, ip }) => resetPassword(body, ip));
