import type { ClientSession } from "mongodb";
import type { z } from "zod";
import { cols, newId, withTx, type Cols } from "../db";
import { AppError, badRequest, conflict, forbidden, notFound, unprocessable } from "../errors";
import { computeDueAt, computeLateDays, selectPolicy, todayIn } from "../policy";
import { branchFilter, requireBranch, requirePerm } from "../rbac";
import type { Actor, Copy, CopyStatus, Loan, LoanItem, LoanStatus, Member } from "../types";
import { audit, findOwned, getTenant, nextSeq, paging } from "./common";
import type { checkoutSchema, returnSchema } from "./schemas";

const STATUS_REASON: Partial<Record<CopyStatus, string>> = {
  DIPINJAM: "sedang dipinjam", DIRESERVASI: "sedang ditahan untuk transaksi lain", REFERENSI: "hanya untuk dibaca di tempat",
  RUSAK: "berstatus rusak", HILANG: "berstatus hilang", DIPROSES: "masih diproses", DIHAPUS: "sudah dihapus dari koleksi",
};

async function recordCopy(c: Cols, s: ClientSession, actor: Actor, copy: Pick<Copy, "_id" | "branchId">, from: string, to: string, action: string, reason: string | null = null) {
  await c.copyEvents.insertOne({ _id: newId(), tenantId: actor.tenantId, copyId: copy._id, branchId: copy.branchId, from, to, action, reason, actorUserId: actor.userId, at: new Date() }, { session: s });
}
/** Perubahan status bersyarat: gagal bila status eksemplar sudah berubah oleh transaksi lain. */
async function moveCopy(c: Cols, s: ClientSession, actor: Actor, copy: Copy, to: CopyStatus, action: string, extra: Partial<Copy> = {}, reason: string | null = null) {
  const r = await c.copies.updateOne({ _id: copy._id, tenantId: actor.tenantId, status: copy.status }, { $set: { ...extra, status: to, updatedAt: new Date() } }, { session: s });
  if (r.modifiedCount !== 1) throw conflict("EKSEMPLAR_BERUBAH", `Status eksemplar ${copy.inventoryCode} baru saja berubah. Muat ulang lalu coba lagi.`);
  await recordCopy(c, s, actor, copy, copy.status, to, action, reason);
}

function assertMemberCanBorrow(m: Member, tz: string) {
  if (m.status === "DIBLOKIR") throw unprocessable("ANGGOTA_DIBLOKIR", `Anggota ${m.name} sedang diblokir${m.statusReason ? `: ${m.statusReason}` : "."}`);
  if (m.status !== "AKTIF") throw unprocessable("ANGGOTA_TIDAK_AKTIF", `Anggota ${m.name} tidak aktif sehingga tidak dapat meminjam.`);
  if (m.validUntil && m.validUntil < todayIn(tz)) throw unprocessable("KEANGGOTAAN_BERAKHIR", `Masa berlaku keanggotaan ${m.name} berakhir pada ${m.validUntil}.`);
}
/** Kunci anggota: transaksi paralel untuk anggota yang sama berkonflik lalu diulang, sehingga batas pinjam tidak terlampaui. */
async function lockMember(c: Cols, s: ClientSession, tenantId: string, memberId: string) {
  const m = await c.members.findOneAndUpdate({ _id: memberId, tenantId, archived: false }, { $inc: { loanSeq: 1 } }, { session: s });
  if (!m) throw notFound("Anggota");
  return m;
}
export async function findCopyByCode(c: Cols, tenantId: string, code: string, s?: ClientSession) {
  return c.copies.findOne({ tenantId, $or: [{ barcode: code }, { inventoryCode: code }] }, { session: s });
}

export async function checkout(actor: Actor, input: z.output<typeof checkoutSchema>) {
  requirePerm(actor, "loan:process");
  const tenant = await getTenant(actor.tenantId);
  const now = new Date();
  const day = todayIn(tenant.timezone, now).replaceAll("-", "");
  const seq = await nextSeq(`loan:${actor.tenantId}:${day}`);
  const number = `PJ-${day}-${String(seq).padStart(4, "0")}`;

  return withTx(async (c, s) => {
    const member = await lockMember(c, s, actor.tenantId, input.memberId);
    assertMemberCanBorrow(member, tenant.timezone);

    const copies: Copy[] = [];
    for (const code of input.codes) {
      const copy = await findCopyByCode(c, actor.tenantId, code, s);
      if (!copy) throw notFound(`Eksemplar dengan kode ${code}`);
      if (copies.some((x) => x._id === copy._id)) throw badRequest(`Eksemplar ${copy.inventoryCode} dimasukkan lebih dari sekali.`);
      requireBranch(actor, copy.branchId);
      if (copy.status !== "TERSEDIA") throw conflict("EKSEMPLAR_TIDAK_TERSEDIA", `Eksemplar ${copy.inventoryCode} ${STATUS_REASON[copy.status] ?? "tidak tersedia"}.`);
      copies.push(copy);
    }
    const branchId = copies[0].branchId;
    if (copies.some((x) => x.branchId !== branchId)) throw badRequest("Satu transaksi hanya boleh berisi eksemplar dari satu cabang.");
    const branch = await findOwned(c.branches, actor.tenantId, branchId, "Cabang", s);

    const policies = await c.policies.find({ tenantId: actor.tenantId, active: true }, { session: s }).toArray();
    const held = await c.loanItems.find({ tenantId: actor.tenantId, memberId: member._id, active: true }, { session: s }).toArray();
    const hasOverdue = held.some((i) => i.dueAt && i.dueAt < now);
    const base = selectPolicy(policies, { branchId, memberTypeId: member.memberTypeId, categoryId: null });

    const loan: Loan = {
      _id: newId(), tenantId: actor.tenantId, number, branchId, memberId: member._id, status: input.draft ? "DIAJUKAN" : "DIPINJAM",
      createdBy: actor.userId, createdAt: now, checkedOutAt: input.draft ? null : now, checkedOutBy: input.draft ? null : actor.userId,
      closedAt: null, cancelReason: null, updatedAt: now,
    };
    const items: LoanItem[] = [];
    for (const copy of copies) {
      const bib = await findOwned(c.bibs, actor.tenantId, copy.bibId, "Judul", s);
      if (!bib.active) throw unprocessable("JUDUL_NONAKTIF", `Judul "${bib.title}" sedang dinonaktifkan.`);
      const p = selectPolicy(policies, { branchId, memberTypeId: member.memberTypeId, categoryId: bib.categoryId });
      if (!p) throw unprocessable("KEBIJAKAN_BELUM_TERSEDIA", "Kebijakan sirkulasi untuk tipe anggota dan kategori ini belum dikonfigurasi. Hubungi admin institusi.");
      if (p.blockIfOverdue && hasOverdue) throw unprocessable("ADA_KETERLAMBATAN", `${member.name} masih memiliki pinjaman yang terlambat.`);
      // Kebijakan per kategori membatasi jumlah di kategori itu; batas tanpa kategori tetap berlaku untuk total pinjaman.
      const all = [...held, ...items];
      const inCategory = all.filter((i) => i.categoryId === bib.categoryId).length;
      if (p.categoryId && inCategory >= p.maxLoans) throw unprocessable("BATAS_PINJAM", `Batas pinjam ${p.maxLoans} eksemplar untuk kategori ini sudah tercapai.`);
      if (base && all.length >= base.maxLoans) throw unprocessable("BATAS_PINJAM", `Batas pinjam ${base.maxLoans} eksemplar sudah tercapai. Saat ini ${held.length} masih dipinjam.`);
      items.push({
        _id: newId(), tenantId: actor.tenantId, loanId: loan._id, copyId: copy._id, bibId: bib._id, branchId,
        memberId: member._id, memberTypeId: member.memberTypeId, categoryId: bib.categoryId, status: loan.status, active: true,
        // Nilai kebijakan disalin agar perubahan kebijakan tidak memengaruhi transaksi berjalan.
        policy: { policyId: p._id, version: p.version, maxLoans: p.maxLoans, loanDays: p.loanDays, maxRenewals: p.maxRenewals, graceDays: p.graceDays, blockIfOverdue: p.blockIfOverdue },
        checkedOutAt: loan.checkedOutAt, checkedOutBy: loan.checkedOutBy,
        dueAt: input.draft ? null : computeDueAt(now, p.loanDays, tenant.timezone, branch),
        renewals: 0, returnedAt: null, returnedBy: null, returnCondition: null, returnNote: null, lateDays: 0, createdAt: now, updatedAt: now,
      });
      await moveCopy(c, s, actor, copy, input.draft ? "DIRESERVASI" : "DIPINJAM", input.draft ? "PENGAJUAN" : "PEMINJAMAN");
    }
    await c.loans.insertOne(loan, { session: s });
    await c.loanItems.insertMany(items, { session: s });
    await audit(c, actor, actor.tenantId, { action: input.draft ? "AJUKAN_PINJAMAN" : "PEMINJAMAN", entityType: "loan", entityId: loan._id, branchId, meta: { number, items: items.length } }, s);
    return { loan, items };
  });
}

async function loanInScope(c: Cols, s: ClientSession | undefined, actor: Actor, loanId: string) {
  const loan = await findOwned(c.loans, actor.tenantId, loanId, "Transaksi", s);
  requireBranch(actor, loan.branchId);
  return loan;
}
/** Status header mengikuti status itemnya. */
async function refreshLoan(c: Cols, s: ClientSession, loanId: string) {
  const items = await c.loanItems.find({ loanId }, { session: s }).toArray();
  const open = items.some((i) => i.active);
  const status: LoanStatus = open ? "DIPINJAM" : items.some((i) => i.status === "HILANG") ? "HILANG" : "DIKEMBALIKAN";
  await c.loans.updateOne({ _id: loanId }, { $set: { status, closedAt: open ? null : new Date(), updatedAt: new Date() } }, { session: s });
}

export async function completeDraft(actor: Actor, loanId: string) {
  requirePerm(actor, "loan:process");
  const tenant = await getTenant(actor.tenantId);
  return withTx(async (c, s) => {
    const loan = await loanInScope(c, s, actor, loanId);
    if (loan.status !== "DIAJUKAN") throw conflict("STATUS_TRANSAKSI", "Hanya transaksi berstatus diajukan yang dapat diselesaikan.");
    const member = await lockMember(c, s, actor.tenantId, loan.memberId);
    assertMemberCanBorrow(member, tenant.timezone);
    const branch = await findOwned(c.branches, actor.tenantId, loan.branchId, "Cabang", s);
    const now = new Date();
    for (const i of await c.loanItems.find({ loanId, active: true }, { session: s }).toArray()) {
      const copy = await findOwned(c.copies, actor.tenantId, i.copyId, "Eksemplar", s);
      await moveCopy(c, s, actor, copy, "DIPINJAM", "PEMINJAMAN");
      await c.loanItems.updateOne({ _id: i._id }, { $set: { status: "DIPINJAM", checkedOutAt: now, checkedOutBy: actor.userId, dueAt: computeDueAt(now, i.policy.loanDays, tenant.timezone, branch), updatedAt: now } }, { session: s });
    }
    await c.loans.updateOne({ _id: loanId }, { $set: { status: "DIPINJAM", checkedOutAt: now, checkedOutBy: actor.userId, updatedAt: now } }, { session: s });
    await audit(c, actor, actor.tenantId, { action: "PEMINJAMAN", entityType: "loan", entityId: loanId, branchId: loan.branchId, meta: { number: loan.number } }, s);
    return { id: loanId, status: "DIPINJAM" };
  });
}

export async function cancelDraft(actor: Actor, loanId: string, reason: string) {
  requirePerm(actor, "loan:process");
  return withTx(async (c, s) => {
    const loan = await loanInScope(c, s, actor, loanId);
    if (loan.status !== "DIAJUKAN") throw conflict("STATUS_TRANSAKSI", "Transaksi yang sudah selesai tidak dapat dibatalkan. Proses pengembalian sebagai gantinya.");
    const now = new Date();
    for (const i of await c.loanItems.find({ loanId, active: true }, { session: s }).toArray()) {
      const copy = await findOwned(c.copies, actor.tenantId, i.copyId, "Eksemplar", s);
      await moveCopy(c, s, actor, copy, "TERSEDIA", "PEMBATALAN", {}, reason);
    }
    await c.loanItems.updateMany({ loanId, active: true }, { $set: { status: "DIBATALKAN", active: false, updatedAt: now } }, { session: s });
    await c.loans.updateOne({ _id: loanId }, { $set: { status: "DIBATALKAN", cancelReason: reason, closedAt: now, updatedAt: now } }, { session: s });
    await audit(c, actor, actor.tenantId, { action: "BATALKAN_PINJAMAN", entityType: "loan", entityId: loanId, branchId: loan.branchId, reason, meta: { number: loan.number } }, s);
    return { id: loanId, status: "DIBATALKAN" };
  });
}

/** Pengembalian per eksemplar, sehingga transaksi multi-eksemplar dapat dikembalikan sebagian. */
export async function returnCopy(actor: Actor, input: z.output<typeof returnSchema>, loanId?: string) {
  requirePerm(actor, "loan:process");
  const tenant = await getTenant(actor.tenantId);
  return withTx(async (c, s) => {
    const copy = await findCopyByCode(c, actor.tenantId, input.code, s);
    if (!copy) throw notFound(`Eksemplar dengan kode ${input.code}`);
    const item = await c.loanItems.findOne({ tenantId: actor.tenantId, copyId: copy._id, active: true, status: "DIPINJAM", ...(loanId ? { loanId } : {}) }, { session: s });
    if (!item) throw conflict("TIDAK_SEDANG_DIPINJAM", `Eksemplar ${copy.inventoryCode} tidak sedang dipinjam${loanId ? " pada transaksi ini" : ""}.`);
    requireBranch(actor, item.branchId);
    const branch = await findOwned(c.branches, actor.tenantId, item.branchId, "Cabang", s);
    const now = new Date();
    const lateDays = computeLateDays(item.dueAt!, now, item.policy.graceDays, tenant.timezone, branch);
    const to: CopyStatus = input.condition === "RUSAK_BERAT" ? "RUSAK" : "TERSEDIA";
    await moveCopy(c, s, actor, copy, to, "PENGEMBALIAN", { condition: input.condition }, input.note ?? null);
    await c.loanItems.updateOne({ _id: item._id, active: true }, {
      $set: { status: "DIKEMBALIKAN", active: false, returnedAt: now, returnedBy: actor.userId, returnCondition: input.condition, returnNote: input.note ?? null, lateDays, updatedAt: now },
    }, { session: s });
    await refreshLoan(c, s, item.loanId);
    await audit(c, actor, actor.tenantId, { action: "PENGEMBALIAN", entityType: "loan_item", entityId: item._id, branchId: item.branchId, meta: { loanId: item.loanId, inventoryCode: copy.inventoryCode, lateDays, condition: input.condition } }, s);
    const [bib, member] = await Promise.all([
      findOwned(c.bibs, actor.tenantId, item.bibId, "Judul"), findOwned(c.members, actor.tenantId, item.memberId, "Anggota"),
    ]);
    return { loanId: item.loanId, itemId: item._id, inventoryCode: copy.inventoryCode, title: bib.title, memberName: member.name, lateDays, copyStatus: to };
  });
}

export async function renew(actor: Actor, loanId: string, itemIds?: string[]) {
  const tenant = await getTenant(actor.tenantId);
  return withTx(async (c, s) => {
    const loan = await findOwned(c.loans, actor.tenantId, loanId, "Transaksi", s);
    const own = actor.memberId !== null && loan.memberId === actor.memberId;
    if (own) {
      if (!tenant.memberSelfRenew) throw forbidden("Perpanjangan mandiri tidak diaktifkan. Hubungi petugas.");
    } else {
      // Anggota lain tidak boleh tahu transaksi ini ada.
      if (actor.memberId !== null) throw notFound("Transaksi");
      requirePerm(actor, "loan:process");
      requireBranch(actor, loan.branchId);
    }
    const member = await lockMember(c, s, actor.tenantId, loan.memberId);
    assertMemberCanBorrow(member, tenant.timezone);
    const items = await c.loanItems.find({ loanId, active: true, status: "DIPINJAM", ...(itemIds ? { _id: { $in: itemIds } } : {}) }, { session: s }).toArray();
    if (!items.length || (itemIds && items.length !== new Set(itemIds).size)) throw conflict("STATUS_TRANSAKSI", "Tidak ada pinjaman aktif yang dapat diperpanjang.");
    const branch = await findOwned(c.branches, actor.tenantId, loan.branchId, "Cabang", s);
    const now = new Date();
    const result = [];
    for (const i of items) {
      if (i.renewals >= i.policy.maxRenewals) throw unprocessable("BATAS_PERPANJANGAN", `Batas perpanjangan (${i.policy.maxRenewals} kali) sudah tercapai.`);
      if (i.dueAt! < now) throw unprocessable("SUDAH_TERLAMBAT", "Pinjaman yang sudah terlambat harus dikembalikan, tidak dapat diperpanjang.");
      const dueAt = computeDueAt(now, i.policy.loanDays, tenant.timezone, branch);
      if (dueAt <= i.dueAt!) throw unprocessable("BELUM_PERLU", "Perpanjangan belum menambah waktu pinjam. Coba lagi mendekati jatuh tempo.");
      await c.loanItems.updateOne({ _id: i._id }, { $set: { dueAt, updatedAt: now }, $inc: { renewals: 1 } }, { session: s });
      await c.renewals.insertOne({ _id: newId(), tenantId: actor.tenantId, loanId, loanItemId: i._id, branchId: i.branchId, categoryId: i.categoryId, memberTypeId: i.memberTypeId, fromDueAt: i.dueAt!, toDueAt: dueAt, actorUserId: actor.userId, at: now }, { session: s });
      result.push({ itemId: i._id, dueAt });
    }
    await audit(c, actor, actor.tenantId, { action: "PERPANJANGAN", entityType: "loan", entityId: loanId, branchId: loan.branchId, meta: { items: result.length, self: own } }, s);
    return { id: loanId, items: result };
  });
}

export async function declareLost(actor: Actor, loanId: string, itemId: string, reason: string) {
  requirePerm(actor, "loan:process");
  return withTx(async (c, s) => {
    const loan = await loanInScope(c, s, actor, loanId);
    const item = await c.loanItems.findOne({ _id: itemId, loanId, tenantId: actor.tenantId, active: true, status: "DIPINJAM" }, { session: s });
    if (!item) throw conflict("STATUS_TRANSAKSI", "Pinjaman ini tidak aktif.");
    const copy = await findOwned(c.copies, actor.tenantId, item.copyId, "Eksemplar", s);
    await moveCopy(c, s, actor, copy, "HILANG", "DINYATAKAN_HILANG", {}, reason);
    await c.loanItems.updateOne({ _id: itemId }, { $set: { status: "HILANG", active: false, returnNote: reason, updatedAt: new Date() } }, { session: s });
    await refreshLoan(c, s, loanId);
    await audit(c, actor, actor.tenantId, { action: "NYATAKAN_HILANG", entityType: "loan_item", entityId: itemId, branchId: loan.branchId, reason, meta: { loanId, inventoryCode: copy.inventoryCode } }, s);
    return { id: loanId };
  });
}

/** Koreksi pengembalian yang keliru: pinjaman diaktifkan kembali dengan jatuh tempo semula. Data lama tersimpan di audit. */
export async function undoReturn(actor: Actor, loanId: string, itemId: string, reason: string) {
  requirePerm(actor, "loan:process");
  return withTx(async (c, s) => {
    const loan = await loanInScope(c, s, actor, loanId);
    const item = await c.loanItems.findOne({ _id: itemId, loanId, tenantId: actor.tenantId, status: "DIKEMBALIKAN" }, { session: s });
    if (!item) throw conflict("STATUS_TRANSAKSI", "Hanya pinjaman yang sudah dikembalikan yang dapat dikoreksi.");
    const copy = await findOwned(c.copies, actor.tenantId, item.copyId, "Eksemplar", s);
    if (copy.status !== "TERSEDIA" && copy.status !== "RUSAK") throw conflict("EKSEMPLAR_TIDAK_TERSEDIA", `Koreksi tidak dapat dilakukan karena eksemplar ${copy.inventoryCode} ${STATUS_REASON[copy.status]}.`);
    await moveCopy(c, s, actor, copy, "DIPINJAM", "KOREKSI_PENGEMBALIAN", {}, reason);
    await c.loanItems.updateOne({ _id: itemId }, { $set: { status: "DIPINJAM", active: true, returnedAt: null, returnedBy: null, returnCondition: null, returnNote: null, lateDays: 0, updatedAt: new Date() } }, { session: s });
    await refreshLoan(c, s, loanId);
    await audit(c, actor, actor.tenantId, {
      action: "KOREKSI_PENGEMBALIAN", entityType: "loan_item", entityId: itemId, branchId: loan.branchId, reason,
      meta: { loanId, sebelumnya: { returnedAt: item.returnedAt, returnedBy: item.returnedBy, returnCondition: item.returnCondition, lateDays: item.lateDays } },
    }, s);
    return { id: loanId };
  });
}

// ---------- Pembacaan ----------
export type DisplayStatus = LoanStatus | "TERLAMBAT";
/** TERLAMBAT diturunkan dari jatuh tempo saat dibaca, jadi selalu akurat tanpa pekerjaan terjadwal. */
export const displayStatus = (i: Pick<LoanItem, "status" | "dueAt">, now = new Date()): DisplayStatus =>
  i.status === "DIPINJAM" && i.dueAt && i.dueAt < now ? "TERLAMBAT" : i.status;

async function hydrate(c: Cols, tenantId: string, items: LoanItem[]) {
  const ids = <K extends keyof LoanItem>(k: K) => [...new Set(items.map((i) => i[k] as string))];
  const [bibs, copies, members, loans] = await Promise.all([
    c.bibs.find({ tenantId, _id: { $in: ids("bibId") } }).project<{ _id: string; title: string }>({ title: 1 }).toArray(),
    c.copies.find({ tenantId, _id: { $in: ids("copyId") } }).project<{ _id: string; inventoryCode: string }>({ inventoryCode: 1 }).toArray(),
    c.members.find({ tenantId, _id: { $in: ids("memberId") } }).project<{ _id: string; name: string; memberNumber: string }>({ name: 1, memberNumber: 1 }).toArray(),
    c.loans.find({ tenantId, _id: { $in: ids("loanId") } }).project<{ _id: string; number: string }>({ number: 1 }).toArray(),
  ]);
  const map = <T extends { _id: string }>(a: T[]) => new Map(a.map((x) => [x._id, x]));
  const [b, k, m, l] = [map(bibs), map(copies), map(members), map(loans)];
  const now = new Date();
  return items.map((i) => ({
    id: i._id, loanId: i.loanId, loanNumber: l.get(i.loanId)?.number ?? "-", bibId: i.bibId, title: b.get(i.bibId)?.title ?? "-",
    copyId: i.copyId, inventoryCode: k.get(i.copyId)?.inventoryCode ?? "-", memberId: i.memberId, memberName: m.get(i.memberId)?.name ?? "-",
    memberNumber: m.get(i.memberId)?.memberNumber ?? "-", branchId: i.branchId, status: displayStatus(i, now), checkedOutAt: i.checkedOutAt, dueAt: i.dueAt,
    returnedAt: i.returnedAt, returnCondition: i.returnCondition, lateDays: i.lateDays, renewals: i.renewals, maxRenewals: i.policy.maxRenewals,
  }));
}
export type LoanRow = Awaited<ReturnType<typeof hydrate>>[number];

export async function listLoanItems(actor: Actor, q: { status?: string; memberId?: string; branchId?: string; page?: number; limit?: number }) {
  requirePerm(actor, "loan:read");
  const c = await cols();
  const now = new Date();
  const st = q.status === "TERLAMBAT" ? { status: "DIPINJAM" as const, dueAt: { $lt: now } } : q.status ? { status: q.status as LoanStatus } : {};
  const filter = { tenantId: actor.tenantId, ...branchFilter(actor, q.branchId), ...(q.memberId ? { memberId: q.memberId } : {}), ...st };
  const pg = paging(q.page, q.limit);
  const sort: Record<string, 1 | -1> = q.status === "TERLAMBAT" || q.status === "DIPINJAM" ? { dueAt: 1 } : { createdAt: -1 };
  const [items, total] = await Promise.all([c.loanItems.find(filter).sort(sort).skip(pg.skip).limit(pg.limit).toArray(), c.loanItems.countDocuments(filter)]);
  return { rows: await hydrate(c, actor.tenantId, items), total, page: pg.page, limit: pg.limit };
}
/** Selalu dibatasi pada memberId milik sesi; tidak menerima memberId dari permintaan. */
export async function myLoans(actor: Actor, q: { active?: boolean; page?: number } = {}) {
  if (!actor.memberId) throw forbidden("Akun ini tidak terhubung dengan data anggota.");
  const c = await cols();
  const filter = { tenantId: actor.tenantId, memberId: actor.memberId, ...(q.active === undefined ? {} : { active: q.active }) };
  const pg = paging(q.page);
  const [items, total] = await Promise.all([c.loanItems.find(filter).sort(q.active ? { dueAt: 1 } : { createdAt: -1 }).skip(pg.skip).limit(pg.limit).toArray(), c.loanItems.countDocuments(filter)]);
  return { rows: await hydrate(c, actor.tenantId, items), total, page: pg.page, limit: pg.limit };
}
export async function getLoan(actor: Actor, loanId: string) {
  requirePerm(actor, "loan:read");
  const c = await cols();
  let loan: Loan;
  try {
    loan = await loanInScope(c, undefined, actor, loanId);
  } catch (e) {
    throw e instanceof AppError && e.status === 403 ? notFound("Transaksi") : e;
  }
  const items = await hydrate(c, actor.tenantId, await c.loanItems.find({ tenantId: actor.tenantId, loanId }).toArray());
  const [member, branch, staff] = await Promise.all([
    findOwned(c.members, actor.tenantId, loan.memberId, "Anggota"), findOwned(c.branches, actor.tenantId, loan.branchId, "Cabang"),
    c.users.findOne({ _id: loan.checkedOutBy ?? loan.createdBy, tenantId: actor.tenantId }),
  ]);
  return { loan, items, member, branch, staffName: staff?.name ?? "-" };
}
