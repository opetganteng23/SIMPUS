import type { Collection } from "mongodb";
import type { z } from "zod";
import { cols, isDup, newId, withTx, type Cols } from "../db";
import { AppError, badRequest, conflict, forbidden, notFound } from "../errors";
import { isValidScope } from "../policy";
import { requirePerm } from "../rbac";
import type { Actor, Branch, Category, MemberType, Policy, Shelf, Tenant, User } from "../types";
import { issueResetCode, newUserDoc, randomCode, revokeSessions, type SessionUser } from "./auth";
import { audit, changedFields, findOwned, paging } from "./common";
import type { MasterKind, policySchema, tenantCreate, tenantUpdate, userCreate, userUpdate } from "./schemas";

// ---------- Institusi ----------
export async function updateTenant(actor: Actor, input: z.output<typeof tenantUpdate>) {
  requirePerm(actor, "settings:write");
  await withTx(async (c, s) => {
    await c.tenants.updateOne({ _id: actor.tenantId }, { $set: { ...input, updatedAt: new Date() } as Partial<Tenant> }, { session: s });
    await audit(c, actor, actor.tenantId, { action: "UBAH_INSTITUSI", entityType: "tenant", entityId: actor.tenantId, meta: { fields: changedFields(input) } }, s);
  });
  return { id: actor.tenantId };
}

// ---------- Data acuan: kategori, rak, tipe anggota, cabang ----------
type Master = Category | Shelf | MemberType | Branch;
const LABEL: Record<MasterKind, string> = { categories: "Kategori", shelves: "Rak", memberTypes: "Tipe anggota", branches: "Cabang" };
const master = (c: Cols, k: MasterKind) => c[k] as unknown as Collection<Master>;
export async function createMaster(actor: Actor, kind: MasterKind, input: Record<string, unknown>) {
  requirePerm(actor, "settings:write");
  if (kind === "shelves") await findOwned((await cols()).branches, actor.tenantId, String(input.branchId), "Cabang");
  const now = new Date();
  const base = kind === "branches" ? { address: null, hours: null } : {};
  const clean = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
  const doc = { _id: newId(), tenantId: actor.tenantId, ...base, ...clean, active: true, createdAt: now, updatedAt: now } as unknown as Master;
  try {
    await withTx(async (c, s) => {
      await master(c, kind).insertOne(doc, { session: s });
      await audit(c, actor, actor.tenantId, { action: "TAMBAH_DATA_ACUAN", entityType: kind, entityId: doc._id, meta: { name: doc.name } }, s);
    });
  } catch (e) {
    throw isDup(e) ? conflict("DATA_GANDA", `${LABEL[kind]} dengan kode atau nama ini sudah ada.`) : e;
  }
  return doc;
}
export async function updateMaster(actor: Actor, kind: MasterKind, id: string, input: Record<string, unknown>) {
  requirePerm(actor, "settings:write");
  const c = await cols();
  await findOwned(master(c, kind), actor.tenantId, id, LABEL[kind]);
  try {
    await withTx(async (cx, s) => {
      await master(cx, kind).updateOne({ _id: id, tenantId: actor.tenantId }, { $set: { ...input, updatedAt: new Date() } }, { session: s });
      await audit(cx, actor, actor.tenantId, { action: "UBAH_DATA_ACUAN", entityType: kind, entityId: id, meta: { fields: changedFields(input) } }, s);
    });
  } catch (e) {
    throw isDup(e) ? conflict("DATA_GANDA", `${LABEL[kind]} dengan kode atau nama ini sudah ada.`) : e;
  }
  return { id };
}
/** Data acuan bukan data pribadi; dibaca oleh semua petugas dan halaman publik. */
export async function getMasters(tenantId: string) {
  const c = await cols();
  const [categories, shelves, memberTypes, branches] = await Promise.all([
    c.categories.find({ tenantId }).sort({ name: 1 }).toArray(), c.shelves.find({ tenantId }).sort({ code: 1 }).toArray(),
    c.memberTypes.find({ tenantId }).sort({ name: 1 }).toArray(), c.branches.find({ tenantId }).sort({ name: 1 }).toArray(),
  ]);
  return { categories, shelves, memberTypes, branches };
}

// ---------- Akun petugas ----------
async function branchScope(actor: Actor, all: boolean | undefined, ids: string[] | undefined): Promise<string[] | null> {
  if (all) return null;
  const uniq = [...new Set(ids ?? [])];
  if (!uniq.length) throw badRequest("Pilih minimal satu cabang atau beri akses semua cabang.");
  if ((await (await cols()).branches.countDocuments({ tenantId: actor.tenantId, _id: { $in: uniq } })) !== uniq.length) throw notFound("Cabang");
  return uniq;
}
const publicUser = (u: User) => ({ id: u._id, username: u.username, name: u.name, email: u.email, roles: u.roles, branchIds: u.branchIds, status: u.status, mustChangePassword: u.mustChangePassword });
const dupUser = conflict("AKUN_GANDA", "Nama pengguna atau email sudah dipakai.");

export async function listUsers(actor: Actor) {
  requirePerm(actor, "user:manage");
  return (await (await cols()).users.find({ tenantId: actor.tenantId, memberId: null }).sort({ name: 1 }).toArray()).map(publicUser);
}
export async function createUser(actor: Actor, input: z.output<typeof userCreate>) {
  requirePerm(actor, "user:manage");
  const branchIds = await branchScope(actor, input.allBranches, input.branchIds);
  const password = randomCode(14);
  const user = await newUserDoc({ tenantId: actor.tenantId, username: input.username, name: input.name, email: input.email ?? null, roles: input.roles, branchIds }, password);
  try {
    await withTx(async (c, s) => {
      await c.users.insertOne(user, { session: s });
      await audit(c, actor, actor.tenantId, { action: "TAMBAH_AKUN", entityType: "user", entityId: user._id, meta: { roles: user.roles } }, s);
    });
  } catch (e) {
    throw isDup(e) ? dupUser : e;
  }
  return { ...publicUser(user), temporaryPassword: password };
}
async function staffAccount(actor: Actor, id: string) {
  const u = await (await cols()).users.findOne({ _id: id, tenantId: actor.tenantId, memberId: null });
  if (!u) throw notFound("Akun");
  return u;
}
export async function updateUser(actor: Actor, id: string, input: z.output<typeof userUpdate>) {
  requirePerm(actor, "user:manage");
  const u = await staffAccount(actor, id);
  const { allBranches, branchIds, reason, ...rest } = input;
  if (id === actor.userId && ((rest.status && rest.status !== "AKTIF") || (rest.roles && !rest.roles.includes("ADMIN"))))
    throw forbidden("Anda tidak dapat menonaktifkan atau mencabut peran admin dari akun sendiri.");
  if (rest.status && rest.status !== u.status && rest.status !== "AKTIF" && !reason) throw badRequest("Alasan wajib diisi saat menonaktifkan atau mengunci akun.");
  const set: Record<string, unknown> = { ...rest, updatedAt: new Date() };
  if (allBranches !== undefined || branchIds !== undefined) set.branchIds = await branchScope(actor, allBranches, branchIds);
  try {
    await withTx(async (c, s) => {
      await c.users.updateOne({ _id: id, tenantId: actor.tenantId }, { $set: set }, { session: s });
      if (rest.status && rest.status !== "AKTIF") await c.sessions.deleteMany({ userId: id }, { session: s });
      await audit(c, actor, actor.tenantId, { action: rest.roles ? "UBAH_HAK_AKSES" : "UBAH_AKUN", entityType: "user", entityId: id, reason: reason || null, meta: { fields: changedFields(rest), rolesFrom: u.roles, rolesTo: rest.roles ?? u.roles, status: rest.status ?? u.status } }, s);
    });
  } catch (e) {
    throw isDup(e) ? dupUser : e;
  }
  return publicUser(await staffAccount(actor, id));
}
export async function resetUser(actor: Actor, id: string) {
  requirePerm(actor, "user:manage");
  await staffAccount(actor, id);
  const r = await issueResetCode(actor, id);
  await revokeSessions(id);
  return r;
}

// ---------- Kebijakan sirkulasi ----------
export async function listPolicies(actor: Actor) {
  requirePerm(actor, "policy:read");
  return (await cols()).policies.find({ tenantId: actor.tenantId }).sort({ active: -1, createdAt: -1 }).limit(200).toArray();
}
/** Setiap perubahan membuat versi baru; versi lama dipensiunkan, tidak ditimpa. */
export async function savePolicy(actor: Actor, input: z.output<typeof policySchema>) {
  requirePerm(actor, "policy:write");
  const scope = { branchId: input.branchId ?? null, memberTypeId: input.memberTypeId ?? null, categoryId: input.categoryId ?? null };
  if (!isValidScope(scope)) throw badRequest("Cakupan kebijakan tidak didukung. Pilih: umum; tipe anggota; tipe + kategori; atau cabang + tipe + kategori.");
  const c0 = await cols();
  if (scope.branchId) await findOwned(c0.branches, actor.tenantId, scope.branchId, "Cabang");
  if (scope.memberTypeId) await findOwned(c0.memberTypes, actor.tenantId, scope.memberTypeId, "Tipe anggota");
  if (scope.categoryId) await findOwned(c0.categories, actor.tenantId, scope.categoryId, "Kategori");
  return withTx(async (c, s) => {
    const now = new Date();
    const last = await c.policies.findOne({ tenantId: actor.tenantId, ...scope }, { sort: { version: -1 }, session: s });
    await c.policies.updateMany({ tenantId: actor.tenantId, ...scope, active: true }, { $set: { active: false, retiredAt: now } }, { session: s });
    const values = { maxLoans: input.maxLoans, loanDays: input.loanDays, maxRenewals: input.maxRenewals, graceDays: input.graceDays, blockIfOverdue: input.blockIfOverdue };
    const doc: Policy = { _id: newId(), tenantId: actor.tenantId, ...scope, ...values, version: (last?.version ?? 0) + 1, active: true, reason: input.reason, createdBy: actor.userId, createdAt: now, retiredAt: null };
    await c.policies.insertOne(doc, { session: s });
    await audit(c, actor, actor.tenantId, { action: "UBAH_KEBIJAKAN", entityType: "policy", entityId: doc._id, branchId: scope.branchId, reason: input.reason, meta: { version: doc.version, ...values } }, s);
    return doc;
  });
}
export async function retirePolicy(actor: Actor, id: string, reason: string) {
  requirePerm(actor, "policy:write");
  return withTx(async (c, s) => {
    const r = await c.policies.updateOne({ _id: id, tenantId: actor.tenantId, active: true }, { $set: { active: false, retiredAt: new Date() } }, { session: s });
    if (!r.modifiedCount) throw notFound("Kebijakan aktif");
    await audit(c, actor, actor.tenantId, { action: "NONAKTIFKAN_KEBIJAKAN", entityType: "policy", entityId: id, reason }, s);
    return { id };
  });
}

// ---------- Audit ----------
export async function listAudit(actor: Actor, q: { action?: string; page?: number; limit?: number }) {
  requirePerm(actor, "audit:read");
  const c = await cols();
  const filter = {
    tenantId: actor.tenantId, ...(q.action ? { action: q.action } : {}),
    ...(actor.branchIds === null ? {} : { branchId: { $in: [...actor.branchIds, null] } }),
  };
  const pg = paging(q.page, q.limit);
  const [rows, total] = await Promise.all([c.audit.find(filter).sort({ timestamp: -1 }).skip(pg.skip).limit(pg.limit).toArray(), c.audit.countDocuments(filter)]);
  return { rows, total, page: pg.page, limit: pg.limit };
}

// ---------- Platform ----------
function requireSuper(a: SessionUser) {
  if (!a.roles.includes("SUPER_ADMIN")) throw forbidden();
}
/** Super Admin hanya melihat profil institusi, bukan anggota atau transaksinya. */
export async function listTenants(actor: SessionUser) {
  requireSuper(actor);
  return (await cols()).tenants.find().project<Pick<Tenant, "_id" | "slug" | "name" | "type" | "active" | "createdAt">>({ slug: 1, name: 1, type: 1, active: 1, createdAt: 1 }).sort({ name: 1 }).toArray();
}
export async function createTenant(actor: SessionUser, input: z.output<typeof tenantCreate>) {
  requireSuper(actor);
  const now = new Date();
  const tenant: Tenant = {
    _id: newId(), slug: input.slug, name: input.name, type: input.type, address: null, phone: null, email: null, logoUrl: null, timezone: "Asia/Jakarta", about: null, rules: null,
    memberTerm: "Anggota", publicCatalog: true, loginIdentifiers: ["username", "email", "memberNumber"], memberNumberFormat: "AGT-{YYYY}-{SEQ4}", inventoryCodeFormat: "LIB-{YYYY}-{SEQ5}",
    memberSelfRenew: false, active: true, createdAt: now, updatedAt: now,
  };
  const password = randomCode(14);
  const admin = await newUserDoc({ tenantId: tenant._id, username: input.adminUsername, name: input.adminName, roles: ["ADMIN"] }, password);
  const who = { ...actor, tenantId: "" };
  try {
    await withTx(async (c, s) => {
      await c.tenants.insertOne(tenant, { session: s });
      await c.branches.insertOne({ _id: newId(), tenantId: tenant._id, code: "PUSAT", name: input.branchName, address: null, hours: null, closedWeekdays: [7], holidays: [], active: true, createdAt: now, updatedAt: now }, { session: s });
      await c.users.insertOne(admin, { session: s });
      await audit(c, who, null, { action: "TAMBAH_INSTITUSI", entityType: "tenant", entityId: tenant._id, meta: { slug: tenant.slug } }, s);
    });
  } catch (e) {
    throw isDup(e) ? conflict("INSTITUSI_GANDA", "Kode institusi sudah dipakai.") : e;
  }
  return { id: tenant._id, slug: tenant.slug, adminUsername: admin.username, temporaryPassword: password };
}
export async function setTenantActive(actor: SessionUser, id: string, active: boolean, reason: string) {
  requireSuper(actor);
  const c = await cols();
  const r = await c.tenants.updateOne({ _id: id }, { $set: { active, updatedAt: new Date() } });
  if (!r.matchedCount) throw new AppError(404, "TIDAK_DITEMUKAN", "Institusi tidak ditemukan.");
  await audit(c, { ...actor, tenantId: "" }, null, { action: active ? "AKTIFKAN_INSTITUSI" : "NONAKTIFKAN_INSTITUSI", entityType: "tenant", entityId: id, reason });
  return { id, active };
}
