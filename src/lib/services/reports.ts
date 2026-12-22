import type { Document } from "mongodb";
import { cols } from "../db";
import { badRequest, notFound } from "../errors";
import { dayRange, todayIn } from "../policy";
import { branchFilter, requirePerm } from "../rbac";
import type { Actor } from "../types";
import { audit, getTenant } from "./common";
import { displayStatus } from "./circulation";

export const REPORTS = {
  koleksi: { title: "Ringkasan koleksi", filters: ["branch", "category"] },
  sirkulasi: { title: "Sirkulasi", filters: ["date", "branch", "category", "type"] },
  anggota: { title: "Anggota", filters: ["type"] },
  populer: { title: "Koleksi populer", filters: ["date", "branch", "category", "type"] },
  "tidak-aktif": { title: "Koleksi tidak aktif", filters: ["date", "branch", "category"] },
  inventaris: { title: "Inventaris bermasalah", filters: ["branch", "category"] },
  petugas: { title: "Aktivitas petugas", filters: ["date", "branch"] },
} as const satisfies Record<string, { title: string; filters: string[] }>;
export type ReportType = keyof typeof REPORTS;
export const isReport = (t: string): t is ReportType => Object.hasOwn(REPORTS, t);

export interface ReportQuery { from?: string; to?: string; branchId?: string; categoryId?: string; memberTypeId?: string }
export interface Report { type: ReportType; title: string; columns: string[]; rows: (string | number)[][]; summary: { label: string; value: number }[]; from: string; to: string }

export async function runReport(actor: Actor, type: string, q: ReportQuery): Promise<Report> {
  requirePerm(actor, "report:read");
  if (!isReport(type)) throw notFound("Laporan");
  const c = await cols();
  const tenant = await getTenant(actor.tenantId);
  const to = q.to || todayIn(tenant.timezone);
  const from = q.from || to.slice(0, 8) + "01";
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(from) || !iso.test(to) || from > to) throw badRequest("Rentang tanggal tidak valid.");
  const range = dayRange(from, to, tenant.timezone);
  if (Number.isNaN(range.$gte.getTime()) || Number.isNaN(range.$lt.getTime())) throw badRequest("Rentang tanggal tidak valid.");
  const tenantId = actor.tenantId;
  const branch = branchFilter(actor, q.branchId);
  const loanMatch: Document = { tenantId, ...branch, ...(q.categoryId ? { categoryId: q.categoryId } : {}), ...(q.memberTypeId ? { memberTypeId: q.memberTypeId } : {}) };
  const out = (columns: string[], rows: (string | number)[][], summary: Report["summary"]): Report => ({ type, title: REPORTS[type].title, columns, rows, summary, from, to });
  const catBibs = async () => (q.categoryId ? { bibId: { $in: await c.bibs.distinct("_id", { tenantId, categoryId: q.categoryId }) } } : {});
  const names = async (col: "categories" | "memberTypes" | "users" | "branches") =>
    new Map((await c[col].find({ tenantId } as never).project<{ _id: string; name: string }>({ name: 1 }).toArray()).map((x) => [x._id, x.name]));

  switch (type) {
    case "koleksi": {
      const copyMatch = { tenantId, ...branch, ...(await catBibs()), status: { $ne: "DIHAPUS" } };
      const [cats, titles, copies] = await Promise.all([
        names("categories"),
        c.bibs.aggregate<{ _id: string; n: number }>([{ $match: { tenantId, active: true, ...(q.categoryId ? { categoryId: q.categoryId } : {}) } }, { $group: { _id: "$categoryId", n: { $sum: 1 } } }]).toArray(),
        c.copies.aggregate<{ _id: { c: string; s: string }; n: number }>([
          { $match: copyMatch }, { $lookup: { from: "bibliographic_records", localField: "bibId", foreignField: "_id", as: "b" } }, { $unwind: "$b" },
          { $group: { _id: { c: "$b.categoryId", s: "$status" }, n: { $sum: 1 } } },
        ]).toArray(),
      ]);
      const get = (cat: string, s?: string) => copies.filter((x) => x._id.c === cat && (!s || x._id.s === s)).reduce((n, x) => n + x.n, 0);
      const ids = [...new Set([...titles.map((t) => t._id), ...copies.map((x) => x._id.c)])];
      const rows = ids.map((id) => {
        const title = titles.find((t) => t._id === id)?.n ?? 0;
        const [all, av, on, ref] = [get(id), get(id, "TERSEDIA"), get(id, "DIPINJAM"), get(id, "REFERENSI")];
        return [cats.get(id) ?? "-", title, all, av, on, ref, all - av - on - ref];
      }).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
      const sum = (i: number) => rows.reduce((n, r) => n + Number(r[i]), 0);
      return out(["Kategori", "Judul", "Eksemplar", "Tersedia", "Dipinjam", "Referensi", "Lainnya"], rows, [{ label: "Judul", value: sum(1) }, { label: "Eksemplar", value: sum(2) }, { label: "Tersedia", value: sum(3) }, { label: "Dipinjam", value: sum(4) }]);
    }
    case "sirkulasi": {
      const daily = (col: "loanItems" | "renewals", field: string, extra: Document = {}) =>
        c[col].aggregate<{ _id: string; n: number; late: number }>([
          { $match: { ...loanMatch, ...extra, [field]: range } },
          { $group: { _id: { $dateToString: { date: `$${field}`, format: "%Y-%m-%d", timezone: tenant.timezone } }, n: { $sum: 1 }, late: { $sum: { $cond: [{ $gt: ["$lateDays", 0] }, 1, 0] } } } },
        ]).toArray();
      const [out1, back, ren] = await Promise.all([daily("loanItems", "checkedOutAt"), daily("loanItems", "returnedAt"), daily("renewals", "at")]);
      const days = [...new Set([...out1, ...back, ...ren].map((x) => x._id))].sort();
      const n = (a: { _id: string; n: number }[], d: string) => a.find((x) => x._id === d)?.n ?? 0;
      const rows = days.map((d) => [d, n(out1, d), n(back, d), back.find((x) => x._id === d)?.late ?? 0, n(ren, d)]);
      const sum = (i: number) => rows.reduce((t, r) => t + Number(r[i]), 0);
      return out(["Tanggal", "Dipinjam", "Dikembalikan", "Kembali terlambat", "Diperpanjang"], rows, [{ label: "Dipinjam", value: sum(1) }, { label: "Dikembalikan", value: sum(2) }, { label: "Kembali terlambat", value: sum(3) }, { label: "Diperpanjang", value: sum(4) }]);
    }
    case "anggota": {
      const [types, g] = await Promise.all([
        names("memberTypes"),
        c.members.aggregate<{ _id: { t: string; s: string }; n: number }>([{ $match: { tenantId, archived: false, ...(q.memberTypeId ? { memberTypeId: q.memberTypeId } : {}) } }, { $group: { _id: { t: "$memberTypeId", s: "$status" }, n: { $sum: 1 } } }]).toArray(),
      ]);
      const get = (t: string, s: string) => g.find((x) => x._id.t === t && x._id.s === s)?.n ?? 0;
      const rows = [...new Set(g.map((x) => x._id.t))].map((t) => [types.get(t) ?? "-", get(t, "AKTIF"), get(t, "NONAKTIF"), get(t, "DIBLOKIR")]);
      const sum = (i: number) => rows.reduce((t, r) => t + Number(r[i]), 0);
      return out(["Tipe anggota", "Aktif", "Nonaktif", "Diblokir"], rows, [{ label: "Aktif", value: sum(1) }, { label: "Nonaktif", value: sum(2) }, { label: "Diblokir", value: sum(3) }]);
    }
    case "populer": {
      const g = await c.loanItems.aggregate<{ _id: string; n: number; b: { title: string; creators: { name: string }[] } }>([
        { $match: { ...loanMatch, checkedOutAt: range } }, { $group: { _id: "$bibId", n: { $sum: 1 } } }, { $sort: { n: -1, _id: 1 } }, { $limit: 50 },
        { $lookup: { from: "bibliographic_records", localField: "_id", foreignField: "_id", as: "b" } }, { $unwind: "$b" },
      ]).toArray();
      return out(["Judul", "Pengarang", "Jumlah peminjaman"], g.map((x) => [x.b.title, x.b.creators.map((p) => p.name).join(", ") || "-", x.n]), [{ label: "Judul dipinjam", value: g.length }]);
    }
    case "tidak-aktif": {
      const used = await c.loanItems.distinct("copyId", { tenantId, checkedOutAt: range });
      const match = { tenantId, ...branch, ...(await catBibs()), _id: { $nin: used }, createdAt: { $lt: range.$lt }, status: { $in: ["TERSEDIA", "RUSAK", "DIPROSES"] as const } };
      const [total, list] = await Promise.all([
        c.copies.countDocuments(match as never),
        c.copies.aggregate<{ inventoryCode: string; status: string; b: { title: string } }>([{ $match: match }, { $sort: { inventoryCode: 1 } }, { $limit: 1000 }, { $lookup: { from: "bibliographic_records", localField: "bibId", foreignField: "_id", as: "b" } }, { $unwind: "$b" }]).toArray(),
      ]);
      return out(["Kode inventaris", "Judul", "Status"], list.map((x) => [x.inventoryCode, x.b.title, x.status]), [{ label: "Eksemplar tanpa peminjaman", value: total }]);
    }
    case "inventaris": {
      const match = { tenantId, ...branch, ...(await catBibs()), $or: [{ status: { $in: ["RUSAK", "HILANG", "DIPROSES"] } }, { condition: "RUSAK_RINGAN", status: { $ne: "DIHAPUS" } }] };
      const list = await c.copies.aggregate<{ inventoryCode: string; status: string; condition: string; branchId: string; b: { title: string } }>([{ $match: match }, { $sort: { status: 1, inventoryCode: 1 } }, { $limit: 1000 }, { $lookup: { from: "bibliographic_records", localField: "bibId", foreignField: "_id", as: "b" } }, { $unwind: "$b" }]).toArray();
      const br = await names("branches");
      const by = (s: string) => list.filter((x) => x.status === s).length;
      return out(["Kode inventaris", "Judul", "Cabang", "Status", "Kondisi"], list.map((x) => [x.inventoryCode, x.b.title, br.get(x.branchId) ?? "-", x.status, x.condition]), [{ label: "Rusak", value: by("RUSAK") }, { label: "Hilang", value: by("HILANG") }, { label: "Diproses", value: by("DIPROSES") }]);
    }
    case "petugas": {
      const g = (field: string, who: string) => c.loanItems.aggregate<{ _id: string; n: number }>([{ $match: { ...loanMatch, [field]: range } }, { $group: { _id: `$${who}`, n: { $sum: 1 } } }]).toArray();
      const [users, a, b] = await Promise.all([names("users"), g("checkedOutAt", "checkedOutBy"), g("returnedAt", "returnedBy")]);
      const ids = [...new Set([...a, ...b].map((x) => x._id))];
      const n = (l: { _id: string; n: number }[], id: string) => l.find((x) => x._id === id)?.n ?? 0;
      return out(["Petugas", "Peminjaman", "Pengembalian"], ids.map((id) => [users.get(id) ?? "-", n(a, id), n(b, id)]), [{ label: "Petugas aktif", value: ids.length }]);
    }
  }
}

/** Awalan ' mencegah nilai dijalankan sebagai rumus oleh aplikasi spreadsheet. */
const csvCell = (v: string | number) => {
  const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\n\r;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export async function exportReport(actor: Actor, type: string, q: ReportQuery) {
  const r = await runReport(actor, type, q);
  await audit(await cols(), actor, actor.tenantId, { action: "EKSPOR_LAPORAN", entityType: "report", entityId: r.type, branchId: q.branchId ?? null, meta: { from: r.from, to: r.to, rows: r.rows.length } });
  return { filename: `simpus-${r.type}-${r.from}-${r.to}.csv`, body: "\ufeff" + [r.columns, ...r.rows].map((row) => row.map(csvCell).join(",")).join("\r\n") };
}

export async function dashboard(actor: Actor) {
  const c = await cols();
  const tenant = await getTenant(actor.tenantId);
  const now = new Date();
  const today = todayIn(tenant.timezone, now);
  const range = dayRange(today, today, tenant.timezone);
  const m = { tenantId: actor.tenantId, ...branchFilter(actor) };
  const [titles, copies, available, members, active, overdue, outToday, inToday] = await Promise.all([
    c.bibs.countDocuments({ tenantId: actor.tenantId, active: true }), c.copies.countDocuments({ ...m, status: { $ne: "DIHAPUS" } }), c.copies.countDocuments({ ...m, status: "TERSEDIA" }),
    c.members.countDocuments({ tenantId: actor.tenantId, status: "AKTIF", archived: false }), c.loanItems.countDocuments({ ...m, status: "DIPINJAM" }),
    c.loanItems.countDocuments({ ...m, status: "DIPINJAM", dueAt: { $lt: now } }), c.loanItems.countDocuments({ ...m, checkedOutAt: range }), c.loanItems.countDocuments({ ...m, returnedAt: range }),
  ]);
  return { titles, copies, available, members, active, overdue, outToday, inToday };
}
export { displayStatus };
