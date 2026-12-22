import type { z } from "zod";
import { cols, isDup, newId, withTx } from "../db";
import { badRequest, conflict, notFound } from "../errors";
import { todayIn } from "../policy";
import { requirePerm } from "../rbac";
import { escapeRegex, formatCode } from "../text";
import type { Actor, Member } from "../types";
import { issueResetCode, newUserDoc, randomCode, revokeSessions } from "./auth";
import { audit, changedFields, findOwned, getTenant, nextSeq, paging } from "./common";
import type { memberCreate, memberUpdate, profileUpdate } from "./schemas";

const dupNumber = (n: string) => conflict("NOMOR_ANGGOTA_GANDA", `Nomor anggota ${n} sudah dipakai.`);

/** Hanya kolom tambahan yang didefinisikan pada tipe anggota yang disimpan. */
async function cleanExtra(actor: Actor, memberTypeId: string, extra: Record<string, string> | undefined) {
  const type = await findOwned((await cols()).memberTypes, actor.tenantId, memberTypeId, "Tipe anggota");
  return Object.fromEntries(type.extraFields.map((f) => [f, extra?.[f] ?? ""]).filter(([, v]) => v));
}

export async function createMember(actor: Actor, input: z.output<typeof memberCreate>) {
  requirePerm(actor, "member:write");
  const tenant = await getTenant(actor.tenantId);
  const extra = await cleanExtra(actor, input.memberTypeId, input.extra);
  const today = todayIn(tenant.timezone);
  const memberNumber = input.memberNumber ?? formatCode(tenant.memberNumberFormat, await nextSeq(`member:${actor.tenantId}`), +today.slice(0, 4));
  const now = new Date();
  const doc: Member = {
    _id: newId(), tenantId: actor.tenantId, memberNumber, name: input.name, memberTypeId: input.memberTypeId, status: "AKTIF", statusReason: null,
    email: input.email ?? null, phone: input.phone ?? null, extra, joinedAt: input.joinedAt ?? today, validUntil: input.validUntil ?? null,
    archived: false, loanSeq: 0, createdAt: now, updatedAt: now,
  };
  try {
    await withTx(async (c, s) => {
      await c.members.insertOne(doc, { session: s });
      await audit(c, actor, actor.tenantId, { action: "TAMBAH_ANGGOTA", entityType: "member", entityId: doc._id }, s);
    });
  } catch (e) {
    throw isDup(e) ? dupNumber(memberNumber) : e;
  }
  return doc;
}

export async function updateMember(actor: Actor, id: string, input: z.output<typeof memberUpdate>) {
  requirePerm(actor, "member:write");
  const c = await cols();
  const m = await findOwned(c.members, actor.tenantId, id, "Anggota");
  const { reason, extra, ...rest } = input;
  if (rest.status && rest.status !== m.status && rest.status !== "AKTIF" && !reason) throw badRequest("Alasan wajib diisi saat menonaktifkan atau memblokir anggota.");
  const typeId = rest.memberTypeId ?? m.memberTypeId;
  const set = {
    ...rest,
    ...(extra || rest.memberTypeId ? { extra: await cleanExtra(actor, typeId, extra ?? m.extra) } : {}),
    ...(rest.status ? { statusReason: rest.status === "AKTIF" ? null : reason || m.statusReason } : {}),
  };
  await withTx(async (cx, s) => {
    await cx.members.updateOne({ _id: id, tenantId: actor.tenantId }, { $set: { ...set, updatedAt: new Date() } as Partial<Member> }, { session: s });
    if (rest.name) await cx.users.updateOne({ tenantId: actor.tenantId, memberId: id }, { $set: { name: rest.name } }, { session: s });
    await audit(cx, actor, actor.tenantId, { action: "UBAH_ANGGOTA", entityType: "member", entityId: id, reason: reason || null, meta: { fields: changedFields(set), ...(rest.status && rest.status !== m.status ? { from: m.status, to: rest.status } : {}) } }, s);
  });
  return findOwned(c.members, actor.tenantId, id, "Anggota");
}

export async function listMembers(actor: Actor, q: { q?: string; status?: string; typeId?: string; page?: number; limit?: number }) {
  requirePerm(actor, "member:read");
  const c = await cols();
  const term = q.q?.trim() ? { $regex: escapeRegex(q.q.trim()), $options: "i" } : null;
  const filter = {
    tenantId: actor.tenantId, archived: false,
    ...(q.status ? { status: q.status as Member["status"] } : {}), ...(q.typeId ? { memberTypeId: q.typeId } : {}),
    ...(term ? { $or: [{ name: term }, { memberNumber: term }] } : {}),
  };
  const pg = paging(q.page, q.limit);
  const [rows, total] = await Promise.all([c.members.find(filter).sort({ name: 1 }).skip(pg.skip).limit(pg.limit).toArray(), c.members.countDocuments(filter)]);
  return { rows, total, page: pg.page, limit: pg.limit };
}
export async function getMember(actor: Actor, id: string) {
  const c = await cols();
  if (actor.memberId !== id) requirePerm(actor, "member:read");
  const member = await findOwned(c.members, actor.tenantId, id, "Anggota");
  const [type, account] = await Promise.all([
    c.memberTypes.findOne({ _id: member.memberTypeId, tenantId: actor.tenantId }),
    c.users.findOne({ tenantId: actor.tenantId, memberId: id }, { projection: { _id: 1, status: 1, username: 1 } }),
  ]);
  return { member, type, account: account ? { id: account._id, status: account.status, username: account.username } : null };
}
export async function updateOwnProfile(actor: Actor, input: z.output<typeof profileUpdate>) {
  if (!actor.memberId) throw notFound("Profil anggota");
  const c = await cols();
  await c.members.updateOne({ _id: actor.memberId, tenantId: actor.tenantId }, { $set: { ...input, updatedAt: new Date() } as Partial<Member> });
  await audit(c, actor, actor.tenantId, { action: "UBAH_PROFIL", entityType: "member", entityId: actor.memberId, meta: { fields: changedFields(input) } });
  return { id: actor.memberId };
}

/** Membuat akun masuk untuk anggota. Kata sandi sementara hanya ditampilkan satu kali. */
export async function createMemberAccount(actor: Actor, memberId: string) {
  requirePerm(actor, "member:write");
  const c = await cols();
  const m = await findOwned(c.members, actor.tenantId, memberId, "Anggota");
  const password = randomCode(12);
  const user = await newUserDoc({ tenantId: actor.tenantId, username: m.memberNumber.toLowerCase(), name: m.name, roles: ["ANGGOTA"], branchIds: [], memberId }, password);
  try {
    await c.users.insertOne(user);
  } catch (e) {
    throw isDup(e) ? conflict("AKUN_SUDAH_ADA", "Anggota ini sudah memiliki akun, atau nama penggunanya sudah dipakai.") : e;
  }
  await audit(c, actor, actor.tenantId, { action: "BUAT_AKUN_ANGGOTA", entityType: "user", entityId: user._id });
  return { username: user.username, temporaryPassword: password };
}
export async function memberAccountAction(actor: Actor, memberId: string, action: "reset" | "lock" | "unlock") {
  requirePerm(actor, "member:write");
  const c = await cols();
  const u = await c.users.findOne({ tenantId: actor.tenantId, memberId });
  if (!u) throw notFound("Akun anggota");
  if (action === "reset") return issueResetCode(actor, u._id);
  const status = action === "lock" ? "TERKUNCI" : "AKTIF";
  await c.users.updateOne({ _id: u._id }, { $set: { status, updatedAt: new Date() } });
  if (action === "lock") await revokeSessions(u._id);
  await audit(c, actor, actor.tenantId, { action: action === "lock" ? "KUNCI_AKUN" : "BUKA_AKUN", entityType: "user", entityId: u._id });
  return { status };
}
