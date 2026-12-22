import { forbidden } from "./errors";
import type { Actor, Role } from "./types";

export type Permission =
  | "member:read" | "member:write" | "catalog:write" | "copy:read" | "copy:write" | "copy:dispose"
  | "loan:read" | "loan:process" | "policy:read" | "policy:write" | "report:read" | "audit:read"
  | "user:manage" | "settings:write";

const OPERATIONS: Permission[] = ["member:read", "member:write", "catalog:write", "copy:read", "copy:write", "loan:read", "loan:process", "report:read"];
const GRANTS: Record<Role, Permission[]> = {
  // Super Admin hanya mengelola institusi; tidak memiliki akses isi transaksi tenant.
  SUPER_ADMIN: [],
  ADMIN: [...OPERATIONS, "copy:dispose", "policy:read", "policy:write", "audit:read", "user:manage", "settings:write"],
  KEPALA: [...OPERATIONS, "copy:dispose", "policy:read", "audit:read"],
  PUSTAKAWAN: [...OPERATIONS, "policy:read"],
  INVENTARIS: ["copy:read", "copy:write", "report:read"],
  AUDITOR: ["loan:read", "copy:read", "report:read", "policy:read", "audit:read"],
  ANGGOTA: [],
};
export const can = (a: Pick<Actor, "roles">, p: Permission) => a.roles.some((r) => GRANTS[r].includes(p));
export function requirePerm(a: Actor, p: Permission) {
  if (!can(a, p)) throw forbidden();
}
export const isStaff = (a: Pick<Actor, "roles">) => a.roles.some((r) => r !== "ANGGOTA" && r !== "SUPER_ADMIN");
export function requireBranch(a: Actor, branchId: string) {
  if (a.branchIds !== null && !a.branchIds.includes(branchId)) throw forbidden("Data ini berada di cabang di luar penugasan Anda.");
}
/** Filter cabang untuk daftar; memadukan pilihan pengguna dengan cakupan tugasnya. */
export function branchFilter(a: Actor, branchId?: string | null): { branchId?: string | { $in: string[] } } {
  if (branchId) {
    requireBranch(a, branchId);
    return { branchId };
  }
  return a.branchIds === null ? {} : { branchId: { $in: a.branchIds } };
}
