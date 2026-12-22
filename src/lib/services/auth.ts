import { createHash, randomBytes, randomInt } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { cols, newId } from "../db";
import { AppError, badRequest, unauthorized } from "../errors";
import type { Actor, User } from "../types";
import { audit } from "./common";

const SESSION_HOURS = 12;
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60_000;
const ARGON = { memoryCost: 19_456, timeCost: 2, parallelism: 1 }; // Argon2id, parameter minimum OWASP
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const hashPassword = (p: string) => hash(p, ARGON);
let dummy: Promise<string> | undefined;

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const randomCode = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

async function countAttempt(key: string, max: number) {
  const c = await cols();
  const now = new Date();
  const _id = sha(key);
  // Hapus jendela lama secara eksplisit; pembersihan TTL MongoDB berjalan tertunda.
  await c.loginAttempts.deleteOne({ _id, expiresAt: { $lte: now } });
  const r = await c.loginAttempts.findOneAndUpdate(
    { _id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + WINDOW_MS) } },
    { upsert: true, returnDocument: "after" },
  );
  if (r!.count > max) throw new AppError(429, "TERLALU_BANYAK_PERCOBAAN", "Terlalu banyak percobaan. Coba lagi dalam 15 menit.");
  return () => c.loginAttempts.deleteOne({ _id });
}

/** tenantSlug kosong berarti akun platform (Super Admin). */
async function findUser(tenantSlug: string | null | undefined, identifier: string): Promise<{ user: User | null; tenantId: string | null }> {
  const c = await cols();
  const ident = identifier.trim();
  if (!tenantSlug) return { user: await c.users.findOne({ tenantId: null, username: ident.toLowerCase() }), tenantId: null };
  const t = await c.tenants.findOne({ slug: tenantSlug.toLowerCase(), active: true });
  if (!t) return { user: null, tenantId: null };
  let user: User | null = null;
  if (t.loginIdentifiers.includes("username")) user = await c.users.findOne({ tenantId: t._id, username: ident.toLowerCase() });
  if (!user && t.loginIdentifiers.includes("email")) user = await c.users.findOne({ tenantId: t._id, email: ident.toLowerCase() });
  if (!user && t.loginIdentifiers.includes("memberNumber")) {
    const m = await c.members.findOne({ tenantId: t._id, memberNumber: ident, archived: false });
    if (m) user = await c.users.findOne({ tenantId: t._id, memberId: m._id });
  }
  return { user, tenantId: t._id };
}

export async function login(input: { tenant?: string | null; identifier: string; password: string }, meta: { ip: string; requestId?: string }) {
  const c = await cols();
  const clear = await countAttempt(`login:${input.tenant ?? ""}:${input.identifier.trim().toLowerCase()}`, MAX_ATTEMPTS);
  await countAttempt(`login-ip:${meta.ip}`, 100);
  const { user, tenantId } = await findUser(input.tenant, input.identifier);
  // Tetap lakukan verifikasi meski akun tidak ada agar waktu respons tidak membocorkan keberadaan akun.
  const ok = await verify(user?.passwordHash ?? (await (dummy ??= hashPassword(randomCode(20)))), input.password);
  const who = user ? { userId: user._id, name: user.name, tenantId: user.tenantId ?? "", requestId: meta.requestId } : null;
  if (!user || !ok || user.status !== "AKTIF") {
    await audit(c, who, tenantId, { action: "LOGIN", entityType: "user", entityId: user?._id, result: "GAGAL", meta: user ? {} : { requestId: meta.requestId } });
    if (user && ok) throw new AppError(403, "AKUN_NONAKTIF", "Akun ini tidak aktif atau terkunci. Hubungi petugas perpustakaan.");
    throw new AppError(401, "LOGIN_GAGAL", "Nama pengguna atau kata sandi salah.");
  }
  await clear();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await c.sessions.insertOne({ _id: sha(token), userId: user._id, tenantId: user.tenantId, createdAt: new Date(), expiresAt });
  await audit(c, who, user.tenantId, { action: "LOGIN", entityType: "user", entityId: user._id });
  return { token, expiresAt, user };
}

export async function logout(token: string) {
  await (await cols()).sessions.deleteOne({ _id: sha(token) });
}

export interface SessionUser extends Omit<Actor, "tenantId"> { tenantId: string | null }
export async function resolveSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const c = await cols();
  const s = await c.sessions.findOne({ _id: sha(token), expiresAt: { $gt: new Date() } });
  if (!s) return null;
  // Akun dibaca ulang tiap permintaan sehingga penonaktifan dan perubahan peran langsung berlaku.
  const u = await c.users.findOne({ _id: s.userId, status: "AKTIF" });
  if (!u) return null;
  if (u.tenantId && !(await c.tenants.findOne({ _id: u.tenantId, active: true }))) return null;
  return { userId: u._id, name: u.name, tenantId: u.tenantId, roles: u.roles, branchIds: u.branchIds, memberId: u.memberId, mustChangePassword: u.mustChangePassword };
}
export const revokeSessions = async (userId: string) => (await cols()).sessions.deleteMany({ userId });

async function setPassword(userId: string, password: string) {
  const c = await cols();
  await c.users.updateOne({ _id: userId }, {
    $set: { passwordHash: await hashPassword(password), mustChangePassword: false, updatedAt: new Date() },
    $unset: { resetCodeHash: "", resetExpiresAt: "", resetAttempts: "" },
  });
  await revokeSessions(userId);
}
export async function changePassword(actor: SessionUser, input: { currentPassword: string; newPassword: string }) {
  const c = await cols();
  await countAttempt(`change:${actor.userId}`, 10);
  const u = await c.users.findOne({ _id: actor.userId });
  if (!u || !(await verify(u.passwordHash, input.currentPassword))) throw badRequest("Kata sandi saat ini salah.");
  if (input.currentPassword === input.newPassword) throw badRequest("Kata sandi baru harus berbeda.");
  await setPassword(u._id, input.newPassword);
  await audit(c, { ...actor, tenantId: actor.tenantId ?? "" }, actor.tenantId, { action: "GANTI_KATA_SANDI", entityType: "user", entityId: u._id });
}

/** Dibuat petugas setelah memverifikasi identitas pemilik akun secara langsung. Kode ditampilkan satu kali. */
export async function issueResetCode(actor: Actor, userId: string) {
  const c = await cols();
  const code = randomCode(10);
  const resetExpiresAt = new Date(Date.now() + 30 * 60_000);
  await c.users.updateOne({ _id: userId, tenantId: actor.tenantId }, { $set: { resetCodeHash: sha(code), resetExpiresAt, resetAttempts: 0 } });
  await audit(c, actor, actor.tenantId, { action: "TERBITKAN_KODE_RESET", entityType: "user", entityId: userId });
  return { code, expiresAt: resetExpiresAt };
}
export async function resetPassword(input: { tenant?: string | null; identifier: string; code: string; newPassword: string }, ip: string) {
  const c = await cols();
  await countAttempt(`reset-ip:${ip}`, 30);
  const { user } = await findUser(input.tenant, input.identifier);
  const invalid = unauthorized("Kode reset salah atau sudah kedaluwarsa.");
  if (!user) throw invalid;
  const u = await c.users.findOneAndUpdate(
    { _id: user._id, status: "AKTIF", resetCodeHash: { $type: "string" }, resetExpiresAt: { $gt: new Date() }, resetAttempts: { $lt: 5 } },
    { $inc: { resetAttempts: 1 } },
  );
  if (!u || u.resetCodeHash !== sha(input.code.trim())) throw invalid;
  await setPassword(u._id, input.newPassword);
  await audit(c, { userId: u._id, name: u.name, tenantId: u.tenantId ?? "" }, u.tenantId, { action: "RESET_KATA_SANDI", entityType: "user", entityId: u._id });
}
export const newUserDoc = async (d: Pick<User, "tenantId" | "username" | "name" | "roles"> & Partial<User>, password: string): Promise<User> => ({
  _id: newId(), email: null, branchIds: null, memberId: null, status: "AKTIF", mustChangePassword: true,
  createdAt: new Date(), updatedAt: new Date(), ...d, passwordHash: await hashPassword(password),
});
