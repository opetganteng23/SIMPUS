import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { can, isStaff, type Permission } from "./rbac";
import { resolveSession, type SessionUser } from "./services/auth";
import type { Actor } from "./types";

export const COOKIE = "simpus_session";
export const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false", path: "/" };

export const currentUser = cache(async (): Promise<SessionUser | null> => resolveSession((await cookies()).get(COOKIE)?.value));

/** Halaman awal sesuai peran. */
export const homeFor = (u: SessionUser) => (u.mustChangePassword ? "/ganti-sandi" : u.roles.includes("SUPER_ADMIN") ? "/platform" : isStaff(u) ? "/panel" : "/anggota");

export async function requireUser(): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.mustChangePassword) redirect("/ganti-sandi");
  return u;
}
/** Penjaga halaman panel; layanan tetap memeriksa izin sendiri. */
export async function requireStaff(p?: Permission): Promise<Actor> {
  const u = await requireUser();
  if (!u.tenantId || !isStaff(u)) redirect(homeFor(u));
  if (p && !can(u, p)) redirect("/panel?akses=ditolak");
  return u as Actor;
}
export async function requireMember(): Promise<Actor> {
  const u = await requireUser();
  if (!u.tenantId || !u.memberId) redirect(homeFor(u));
  return u as Actor;
}
