import { afterAll, beforeAll, inject } from "vitest";
import { cols, connection, disconnect, newId } from "@/lib/db";
import { createMaster, savePolicy } from "@/lib/services/admin";
import { newUserDoc } from "@/lib/services/auth";
import { createBib, createCopies } from "@/lib/services/catalog";
import { createMember } from "@/lib/services/members";
import { bibCreate, copyCreate, memberCreate, policySchema } from "@/lib/services/schemas";
import type { Actor, Branch, Category, MemberType, Role, Tenant } from "@/lib/types";

export function setupDb() {
  beforeAll(async () => {
    const { db } = await connection(inject("mongoUri"), `t_${newId().slice(0, 8)}`);
    await db.command({ ping: 1 });
  });
  afterAll(disconnect);
}
export const PASSWORD = "Sandi-uji-12345";
export async function makeUser(tenantId: string, roles: Role[], branchIds: string[] | null = null, memberId: string | null = null): Promise<Actor> {
  const u = await newUserDoc({ tenantId, username: `u${newId().slice(0, 8)}`, name: `Uji ${roles[0]}`, roles, branchIds, memberId, mustChangePassword: false }, PASSWORD);
  await (await cols()).users.insertOne(u);
  return { userId: u._id, name: u.name, tenantId, roles, branchIds, memberId, mustChangePassword: false };
}
/** Institusi lengkap: 2 cabang, 2 tipe anggota, 2 kategori, kebijakan umum 2 eksemplar / 7 hari. */
export async function makeWorld(over: Partial<Tenant> = {}) {
  const now = new Date();
  const c = await cols();
  const tenant: Tenant = {
    _id: newId(), slug: `t-${newId().slice(0, 8)}`, name: "Perpustakaan Uji", type: "UMUM", address: null, phone: null, email: null, logoUrl: null, timezone: "Asia/Jakarta", about: null, rules: null,
    memberTerm: "Anggota", publicCatalog: true, loginIdentifiers: ["username", "email", "memberNumber"], memberNumberFormat: "AGT-{YYYY}-{SEQ4}", inventoryCodeFormat: "LIB-{YYYY}-{SEQ5}", memberSelfRenew: false, active: true, createdAt: now, updatedAt: now, ...over,
  };
  await c.tenants.insertOne(tenant);
  const admin = await makeUser(tenant._id, ["ADMIN"]);
  const m = <T>(k: Parameters<typeof createMaster>[1], v: Record<string, unknown>) => createMaster(admin, k, v) as unknown as Promise<T>;
  const [branchA, branchB, typeA, typeB, catA, catB] = [
    await m<Branch>("branches", { code: "A", name: "Cabang A", closedWeekdays: [], holidays: [] }), await m<Branch>("branches", { code: "B", name: "Cabang B", closedWeekdays: [], holidays: [] }),
    await m<MemberType>("memberTypes", { name: "Siswa", extraFields: ["Kelas"] }), await m<MemberType>("memberTypes", { name: "Guru", extraFields: [] }),
    await m<Category>("categories", { code: "FIK", name: "Fiksi" }), await m<Category>("categories", { code: "SAI", name: "Sains" }),
  ];
  const policy = (v: object) => savePolicy(admin, policySchema.parse({ maxLoans: 2, loanDays: 7, maxRenewals: 1, graceDays: 0, reason: "kebijakan uji", ...v }));
  const member = (v: object = {}) => createMember(admin, memberCreate.parse({ name: "Budi Contoh", memberTypeId: typeA._id, ...v }));
  const book = async (n = 1, v: object = {}, k: object = {}) => {
    const bib = await createBib(admin, bibCreate.parse({ title: "Laskar Contoh", creators: "Andi Penulis", categoryId: catA._id, ...v }));
    return { bib, copies: await createCopies(admin, copyCreate.parse({ bibId: bib._id, branchId: branchA._id, count: n, ...k })) };
  };
  return { c, tenant, admin, branchA, branchB, typeA, typeB, catA, catB, policy, member, book, staff: (roles: Role[], b: string[] | null = null) => makeUser(tenant._id, roles, b) };
}
export const code = (e: string) => ({ code: e });
