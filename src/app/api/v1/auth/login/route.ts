import { cookies } from "next/headers";
import { api } from "@/lib/http";
import { login } from "@/lib/services/auth";
import { loginSchema } from "@/lib/services/schemas";
import { COOKIE, cookieOptions, homeFor } from "@/lib/session";

export const POST = api("public", loginSchema, async ({ body, ip, requestId }) => {
  const { token, expiresAt, user } = await login(body, { ip, requestId });
  (await cookies()).set(COOKIE, token, { ...cookieOptions, expires: expiresAt });
  return { name: user.name, redirect: homeFor({ ...user, userId: user._id }) };
});
