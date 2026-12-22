import { DateTime } from "luxon";
import type { Branch, Policy } from "./types";

export interface PolicyScope { branchId: string; memberTypeId: string; categoryId: string | null }

/**
 * Bab 6.3: cabang+tipe+kategori, lalu tipe+kategori, lalu tipe, lalu kebijakan umum.
 * Mengembalikan null bila tidak ada yang cocok; pemanggil wajib menolak transaksi.
 */
export function selectPolicy(policies: Policy[], s: PolicyScope): Policy | null {
  const find = (b: string | null, t: string | null, c: string | null) =>
    policies.find((p) => p.active && p.branchId === b && p.memberTypeId === t && p.categoryId === c);
  return (
    (s.categoryId && (find(s.branchId, s.memberTypeId, s.categoryId) ?? find(null, s.memberTypeId, s.categoryId))) ||
    find(null, s.memberTypeId, null) ||
    find(null, null, null) ||
    null
  );
}
export function isValidScope(p: { branchId: string | null; memberTypeId: string | null; categoryId: string | null }) {
  const key = [p.branchId, p.memberTypeId, p.categoryId].map((v) => (v ? 1 : 0)).join("");
  return ["111", "011", "010", "000"].includes(key);
}

type Calendar = Pick<Branch, "closedWeekdays" | "holidays">;
const isOpen = (d: DateTime, c: Calendar) => !c.closedWeekdays.includes(d.weekday) && !c.holidays.includes(d.toISODate()!);

/** Jatuh tempo pada akhir hari menurut zona waktu institusi; digeser ke hari layanan berikutnya bila tutup. */
export function computeDueAt(from: Date, loanDays: number, tz: string, cal: Calendar): Date {
  let d = DateTime.fromJSDate(from, { zone: tz }).startOf("day").plus({ days: loanDays });
  for (let i = 0; i < 366 && !isOpen(d, cal); i++) d = d.plus({ days: 1 });
  return d.endOf("day").toJSDate();
}

/** Jumlah hari layanan yang terlewati setelah jatuh tempo, dikurangi masa tenggang. */
export function computeLateDays(dueAt: Date, returnedAt: Date, graceDays: number, tz: string, cal: Calendar): number {
  const end = DateTime.fromJSDate(returnedAt, { zone: tz }).startOf("day");
  let d = DateTime.fromJSDate(dueAt, { zone: tz }).startOf("day").plus({ days: 1 });
  let n = 0;
  for (; d <= end; d = d.plus({ days: 1 })) if (isOpen(d, cal)) n++;
  return Math.max(0, n - graceDays);
}
export const todayIn = (tz: string, now = new Date()) => DateTime.fromJSDate(now, { zone: tz }).toISODate()!;
/** Rentang UTC [awal, akhir) untuk tanggal lokal inklusif. */
export function dayRange(from: string, to: string, tz: string) {
  return {
    $gte: DateTime.fromISO(from, { zone: tz }).startOf("day").toJSDate(),
    $lt: DateTime.fromISO(to, { zone: tz }).startOf("day").plus({ days: 1 }).toJSDate(),
  };
}
