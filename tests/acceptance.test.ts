import { beforeAll, describe, expect, it } from "vitest";
import { listAudit, updateTenant } from "@/lib/services/admin";
import { cancelDraft, checkout, completeDraft, declareLost, getLoan, listLoanItems, myLoans, renew, returnCopy, undoReturn } from "@/lib/services/circulation";
import { createCopies, getCatalogDetail, searchCatalog, updateBib, updateCopy } from "@/lib/services/catalog";
import { getMember, updateMember } from "@/lib/services/members";
import { runReport } from "@/lib/services/reports";
import { bibUpdate, copyCreate } from "@/lib/services/schemas";
import { code, makeUser, makeWorld, setupDb } from "./helpers";

setupDb();
type World = Awaited<ReturnType<typeof makeWorld>>;
const DAY = 86_400_000;
const out = (w: World, memberId: string, codes: string[], actor = w.admin, draft = false) => checkout(actor, { memberId, codes, draft });
const backdate = (w: World, itemId: string, days: number) => w.c.loanItems.updateOne({ _id: itemId }, { $set: { dueAt: new Date(Date.now() - days * DAY) } });

describe("skenario penerimaan P0 (14.2)", () => {
  let w: World;
  beforeAll(async () => { w = await makeWorld(); await w.policy({}); });

  it("1. pencarian publik tidak memuat data peminjam", async () => {
    const m = await w.member({ name: "Rahasia Peminjam", email: "rahasia@contoh.test" });
    const { bib, copies } = await w.book(2, { title: "Bumi Manusia Contoh", isbn: "9780306406157" });
    await out(w, m._id, [copies[0].inventoryCode]);
    const found = await searchCatalog(w.tenant._id, { q: "bumi andi" });
    expect(found.rows[0]).toMatchObject({ id: bib._id, total: 2, available: 1 });
    expect((await searchCatalog(w.tenant._id, { q: "978-0-306-40615-7" })).total).toBe(1);
    expect((await searchCatalog(w.tenant._id, { q: ".*" })).total).toBe(0);
    const json = JSON.stringify([found, await getCatalogDetail(w.tenant._id, bib._id)]);
    for (const secret of ["Rahasia", "rahasia@", m._id, m.memberNumber]) expect(json).not.toContain(secret);
  });
  it("2 dan 3. beberapa eksemplar per judul; nomor inventaris ganda ditolak per institusi", async () => {
    const { bib, copies } = await w.book(3);
    expect(new Set(copies.map((x) => x.inventoryCode)).size).toBe(3);
    const dup = (bibId: string, branchId: string) => copyCreate.parse({ bibId, branchId, inventoryCode: copies[0].inventoryCode });
    await expect(createCopies(w.admin, dup(bib._id, w.branchA._id))).rejects.toMatchObject(code("NOMOR_INVENTARIS_GANDA"));
    const other = await makeWorld();
    const b2 = await other.book(1);
    await expect(createCopies(other.admin, dup(b2.bib._id, other.branchA._id))).resolves.toHaveLength(1);
  });
  it("4. anggota aktif meminjam sesuai kebijakan", async () => {
    const [m, b] = [await w.member(), await w.book()];
    const { items } = await out(w, m._id, [b.copies[0].barcode]);
    expect(items[0]).toMatchObject({ status: "DIPINJAM", policy: { loanDays: 7, version: 1 }, checkedOutBy: w.admin.userId });
    expect(items[0].dueAt!.getTime()).toBeGreaterThan(Date.now() + 6 * DAY);
  });
  it("5. anggota nonaktif, diblokir, kedaluwarsa, atau melewati batas ditolak", async () => {
    const b = await w.book(3);
    const codes = b.copies.map((x) => x.inventoryCode);
    const m = await w.member();
    await expect(out(w, m._id, codes)).rejects.toMatchObject(code("BATAS_PINJAM"));
    expect(await w.c.copies.countDocuments({ bibId: b.bib._id, status: "TERSEDIA" })).toBe(3); // seluruh transaksi dibatalkan
    await updateMember(w.admin, m._id, { status: "NONAKTIF", reason: "pindah sekolah" });
    await expect(out(w, m._id, [codes[0]])).rejects.toMatchObject(code("ANGGOTA_TIDAK_AKTIF"));
    await updateMember(w.admin, m._id, { status: "DIBLOKIR", reason: "buku hilang" });
    await expect(out(w, m._id, [codes[0]])).rejects.toMatchObject(code("ANGGOTA_DIBLOKIR"));
    const old = await w.member({ validUntil: "2020-01-01" });
    await expect(out(w, old._id, [codes[0]])).rejects.toMatchObject(code("KEANGGOTAAN_BERAKHIR"));
  });
  it("6. double-loan ditolak, termasuk saat 8 petugas checkout bersamaan", async () => {
    const b = await w.book();
    const members = await Promise.all(Array.from({ length: 8 }, () => w.member()));
    const r = await Promise.allSettled(members.map((m) => out(w, m._id, [b.copies[0].inventoryCode])));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    for (const x of r) if (x.status === "rejected") expect(x.reason.status).toBe(409);
    expect(await w.c.loanItems.countDocuments({ copyId: b.copies[0]._id, active: true })).toBe(1);
  });
  it("6b. batas pinjam tidak terlampaui oleh checkout paralel untuk anggota yang sama", async () => {
    const [m, b] = [await w.member(), await w.book(6)];
    const r = await Promise.allSettled(b.copies.map((x) => out(w, m._id, [x.inventoryCode])));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(2);
    expect(await w.c.loanItems.countDocuments({ memberId: m._id, active: true })).toBe(2);
  });
  it("7 dan 8. pengembalian (juga sebagian) memperbarui status; riwayat tetap ada", async () => {
    const [m, b] = [await w.member(), await w.book(2)];
    const { loan, items } = await out(w, m._id, b.copies.map((x) => x.inventoryCode));
    await backdate(w, items[0]._id, 3);
    const back = await returnCopy(w.admin, { code: b.copies[0].inventoryCode, condition: "BAIK", note: null });
    expect(back).toMatchObject({ lateDays: 3, copyStatus: "TERSEDIA" });
    expect((await getLoan(w.admin, loan._id)).loan.status).toBe("DIPINJAM");
    expect((await returnCopy(w.admin, { code: b.copies[1].inventoryCode, condition: "RUSAK_BERAT", note: "robek" })).copyStatus).toBe("RUSAK");
    const done = await getLoan(w.admin, loan._id);
    expect(done.loan.status).toBe("DIKEMBALIKAN");
    expect(done.items).toHaveLength(2);
    await expect(returnCopy(w.admin, { code: b.copies[0].inventoryCode, condition: "BAIK", note: null })).rejects.toMatchObject(code("TIDAK_SEDANG_DIPINJAM"));
    await updateBib(w.admin, b.bib._id, bibUpdate.parse({ title: "Judul Baru" })); // KAT-08
    expect((await getLoan(w.admin, loan._id)).items[0].title).toBe("Judul Baru");
  });
  it("9. anggota hanya melihat riwayat miliknya", async () => {
    const [m1, m2, b] = [await w.member(), await w.member(), await w.book(2)];
    const l1 = await out(w, m1._id, [b.copies[0].inventoryCode]);
    await out(w, m2._id, [b.copies[1].inventoryCode]);
    const a2 = await makeUser(w.tenant._id, ["ANGGOTA"], [], m2._id);
    expect((await myLoans(a2)).rows.map((r) => r.memberId)).toEqual([m2._id]);
    await expect(getLoan(a2, l1.loan._id)).rejects.toMatchObject({ status: 403 });
    await expect(getMember(a2, m1._id)).rejects.toMatchObject({ status: 403 });
    await expect(renew(a2, l1.loan._id)).rejects.toMatchObject({ status: 404 });
    await expect(listLoanItems(a2, {})).rejects.toMatchObject({ status: 403 });
  });
  it("10. petugas cabang B tidak dapat menyentuh transaksi cabang A", async () => {
    const [m, b, s] = [await w.member(), await w.book(2), await w.staff(["PUSTAKAWAN"], [w.branchB._id])];
    const { loan, items } = await out(w, m._id, [b.copies[0].inventoryCode]);
    await expect(out(w, m._id, [b.copies[1].inventoryCode], s)).rejects.toMatchObject({ status: 403 });
    await expect(returnCopy(s, { code: b.copies[0].inventoryCode, condition: "BAIK", note: null })).rejects.toMatchObject({ status: 403 });
    await expect(renew(s, loan._id)).rejects.toMatchObject({ status: 403 });
    await expect(declareLost(s, loan._id, items[0]._id, "alasan uji")).rejects.toMatchObject({ status: 403 });
    await expect(getLoan(s, loan._id)).rejects.toMatchObject({ status: 404 });
    await expect(updateCopy(s, b.copies[1]._id, { status: "RUSAK", reason: "alasan uji" })).rejects.toMatchObject({ status: 403 });
    expect((await listLoanItems(s, {})).total).toBe(0);
    await expect(listLoanItems(s, { branchId: w.branchA._id })).rejects.toMatchObject({ status: 403 });
  });
});

describe("11 dan 12. laporan dan audit", () => {
  it("laporan sesuai data transaksi; audit merekam kebijakan dan transaksi", async () => {
    const w = await makeWorld();
    await w.policy({ maxLoans: 5 });
    const [m, b] = [await w.member(), await w.book(4)];
    const { items, loan } = await out(w, m._id, b.copies.slice(0, 3).map((x) => x.inventoryCode));
    await backdate(w, items[0]._id, 2);
    await returnCopy(w.admin, { code: b.copies[0].inventoryCode, condition: "BAIK", note: null });
    await declareLost(w.admin, loan._id, items[1]._id, "tidak ditemukan");
    const sir = await runReport(w.admin, "sirkulasi", {});
    expect(sir.summary.map((x) => x.value)).toEqual([3, 1, 1, 0]);
    expect((await runReport(w.admin, "koleksi", {})).rows).toEqual([["Fiksi", 1, 4, 2, 1, 0, 1]]);
    expect((await runReport(w.admin, "populer", {})).rows).toEqual([["Laskar Contoh", "Andi Penulis", 3]]);
    expect((await runReport(w.admin, "inventaris", {})).summary).toContainEqual({ label: "Hilang", value: 1 });
    expect((await runReport(w.admin, "tidak-aktif", {})).rows).toHaveLength(1);
    expect((await runReport(w.admin, "anggota", {})).rows).toEqual([["Siswa", 1, 0, 0]]);
    expect((await runReport(w.admin, "petugas", {})).rows).toEqual([["Uji ADMIN", 3, 1]]);
    const actions = (await listAudit(w.admin, { limit: 100 })).rows.map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(["UBAH_KEBIJAKAN", "PEMINJAMAN", "PENGEMBALIAN", "NYATAKAN_HILANG"]));
    const s = await w.staff(["PUSTAKAWAN"]);
    await expect(listAudit(s, {})).rejects.toMatchObject({ status: 403 });
  });
});

describe("aturan sirkulasi lain", () => {
  it("menolak bila kebijakan belum ada; perubahan kebijakan hanya memengaruhi transaksi baru", async () => {
    const w = await makeWorld();
    const [m, b] = [await w.member(), await w.book(2)];
    await expect(out(w, m._id, [b.copies[0].inventoryCode])).rejects.toMatchObject(code("KEBIJAKAN_BELUM_TERSEDIA"));
    await w.policy({});
    const first = await out(w, m._id, [b.copies[0].inventoryCode]);
    expect((await w.policy({ loanDays: 14 })).version).toBe(2);
    expect((await w.c.loanItems.findOne({ _id: first.items[0]._id }))!.policy.loanDays).toBe(7);
    expect((await out(w, m._id, [b.copies[1].inventoryCode])).items[0].policy).toMatchObject({ loanDays: 14, version: 2 });
    expect(await w.c.policies.countDocuments({ tenantId: w.tenant._id, active: true })).toBe(1);
  });
  it("batas per kategori berlaku bersama batas total", async () => {
    const w = await makeWorld();
    await w.policy({ maxLoans: 2 });
    await w.policy({ memberTypeId: w.typeA._id, categoryId: w.catA._id, maxLoans: 1 });
    const [m, a, b] = [await w.member(), await w.book(2), await w.book(2, { categoryId: w.catB._id })];
    await out(w, m._id, [a.copies[0].inventoryCode]);
    await expect(out(w, m._id, [a.copies[1].inventoryCode])).rejects.toMatchObject(code("BATAS_PINJAM"));
    await out(w, m._id, [b.copies[0].inventoryCode]);
    await expect(out(w, m._id, [b.copies[1].inventoryCode])).rejects.toMatchObject(code("BATAS_PINJAM"));
  });
  it("referensi, rusak, hilang, dan diproses tidak dapat dipinjam", async () => {
    const w = await makeWorld();
    await w.policy({});
    const [m, b] = [await w.member(), await w.book()];
    for (const status of ["REFERENSI", "RUSAK", "HILANG", "DIPROSES"] as const) {
      await updateCopy(w.admin, b.copies[0]._id, { status, reason: "alasan uji" });
      await expect(out(w, m._id, [b.copies[0].inventoryCode])).rejects.toMatchObject(code("EKSEMPLAR_TIDAK_TERSEDIA"));
    }
    await expect(updateCopy(w.admin, b.copies[0]._id, { status: "TERSEDIA" })).rejects.toMatchObject({ status: 400 });
    expect(await w.c.copyEvents.countDocuments({ copyId: b.copies[0]._id })).toBe(5);
  });
  it("pengajuan menahan eksemplar, dapat dibatalkan dengan alasan atau diselesaikan", async () => {
    const w = await makeWorld();
    await w.policy({});
    const [m, b] = [await w.member(), await w.book()];
    const kode = b.copies[0].inventoryCode;
    const d = await out(w, m._id, [kode], w.admin, true);
    await expect(out(w, m._id, [kode])).rejects.toMatchObject({ status: 409 });
    await cancelDraft(w.admin, d.loan._id, "anggota batal");
    const d2 = await out(w, m._id, [kode], w.admin, true);
    await completeDraft(w.admin, d2.loan._id);
    await expect(cancelDraft(w.admin, d2.loan._id, "terlambat batal")).rejects.toMatchObject(code("STATUS_TRANSAKSI"));
    expect((await getLoan(w.admin, d2.loan._id)).items[0].dueAt).toBeInstanceOf(Date);
  });
  it("perpanjangan: batas, keterlambatan, dan perpanjangan mandiri", async () => {
    const w = await makeWorld();
    await w.policy({});
    const [m, b] = [await w.member(), await w.book()];
    const { loan, items } = await out(w, m._id, [b.copies[0].inventoryCode]);
    await expect(renew(w.admin, loan._id)).rejects.toMatchObject(code("BELUM_PERLU"));
    const soon = () => w.c.loanItems.updateOne({ _id: items[0]._id }, { $set: { dueAt: new Date(Date.now() + DAY) } });
    await soon();
    const self = await makeUser(w.tenant._id, ["ANGGOTA"], [], m._id);
    await expect(renew(self, loan._id)).rejects.toMatchObject({ status: 403 });
    await updateTenant(w.admin, { memberSelfRenew: true });
    await renew(self, loan._id);
    await soon();
    await expect(renew(w.admin, loan._id)).rejects.toMatchObject(code("BATAS_PERPANJANGAN"));
    await w.c.loanItems.updateOne({ _id: items[0]._id }, { $set: { renewals: 0 } });
    await backdate(w, items[0]._id, 1);
    await expect(renew(w.admin, loan._id)).rejects.toMatchObject(code("SUDAH_TERLAMBAT"));
    expect((await listLoanItems(w.admin, { status: "TERLAMBAT" })).total).toBe(1);
  });
  it("koreksi pengembalian mengaktifkan kembali pinjaman dan mencatat alasan", async () => {
    const w = await makeWorld();
    await w.policy({});
    const [m, b] = [await w.member(), await w.book()];
    const { loan, items } = await out(w, m._id, [b.copies[0].inventoryCode]);
    await returnCopy(w.admin, { code: b.copies[0].inventoryCode, condition: "BAIK", note: null });
    await undoReturn(w.admin, loan._id, items[0]._id, "salah pindai");
    const l = await getLoan(w.admin, loan._id);
    expect([l.loan.status, l.loan.closedAt, l.items[0].status]).toEqual(["DIPINJAM", null, "DIPINJAM"]);
    expect(await w.c.audit.findOne({ action: "KOREKSI_PENGEMBALIAN", tenantId: w.tenant._id })).toMatchObject({ reason: "salah pindai" });
  });
});
