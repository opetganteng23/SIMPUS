import { cookies } from "next/headers";
import { api } from "@/lib/http";
import { logout } from "@/lib/services/auth";
import { COOKIE } from "@/lib/session";

export const POST = api("public", null, async () => {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await logout(token);
  jar.delete(COOKIE);
});
