import { describe, expect, it } from "vitest";
import { computeDueAt, computeLateDays, isValidScope, selectPolicy, todayIn } from "@/lib/policy";
import { compactIsbn, formatCode, isValidIsbn, queryTokens } from "@/lib/text";
import type { Policy } from "@/lib/types";

const TZ = "Asia/Jakarta";
const open = { closedWeekdays: [], holidays: [] };
const p = (id: string, branchId: string | null, memberTypeId: string | null, categoryId: string | null, active = true) => ({ _id: id, branchId, memberTypeId, categoryId, active }) as Policy;

describe("pemilihan kebijakan (6.3)", () => {
  const all = [p("umum", null, null, null), p("tipe", null, "siswa", null), p("tipe-kat", null, "siswa", "fiksi"), p("lengkap", "A", "siswa", "fiksi")];
  const pick = (b: string, t: string, c: string, list = all) => selectPolicy(list, { branchId: b, memberTypeId: t, categoryId: c })?._id;
  it("memilih yang paling spesifik", () => {
    expect(pick("A", "siswa", "fiksi")).toBe("lengkap");
    expect(pick("B", "siswa", "fiksi")).toBe("tipe-kat");
    expect(pick("A", "siswa", "sains")).toBe("tipe");
    expect(pick("A", "guru", "fiksi")).toBe("umum");
  });
  it("tidak menebak bila tidak ada yang cocok, dan mengabaikan yang nonaktif", () => {
    expect(pick("A", "guru", "fiksi", all.slice(1))).toBeUndefined();
    expect(pick("A", "guru", "fiksi", [p("x", null, null, null, false)])).toBeUndefined();
  });
  it("hanya menerima empat cakupan yang ada di spesifikasi", () => {
    expect(isValidScope({ branchId: "A", memberTypeId: null, categoryId: null })).toBe(false);
    expect(isValidScope({ branchId: null, memberTypeId: null, categoryId: "c" })).toBe(false);
    expect(isValidScope({ branchId: null, memberTypeId: "t", categoryId: "c" })).toBe(true);
  });
});

describe("jatuh tempo dan keterlambatan", () => {
  it("jatuh pada akhir hari menurut zona waktu institusi", () => {
    // 22 Des 18:00 UTC = 23 Des 01:00 WIB
    expect(computeDueAt(new Date("2026-12-22T18:00:00Z"), 7, TZ, open).toISOString()).toBe("2026-12-30T16:59:59.999Z");
    expect(todayIn(TZ, new Date("2026-12-22T18:00:00Z"))).toBe("2026-12-23");
  });
  it("melewati hari tutup mingguan dan hari libur", () => {
    // 18 Des 2026 Jumat + 7 = 25 Des (libur), 26 Sabtu dan 27 Minggu tutup, jadi Senin 28.
    const d = computeDueAt(new Date("2026-12-18T03:00:00Z"), 7, TZ, { closedWeekdays: [6, 7], holidays: ["2026-12-25"] });
    expect(todayIn(TZ, d)).toBe("2026-12-28");
  });
  it("menghitung keterlambatan hanya pada hari layanan, dikurangi tenggang", () => {
    const due = new Date("2026-12-18T16:59:59.999Z"); // Jumat WIB
    const back = new Date("2026-12-22T03:00:00Z"); // Selasa
    expect(computeLateDays(due, back, 0, TZ, open)).toBe(4);
    expect(computeLateDays(due, back, 0, TZ, { closedWeekdays: [7], holidays: [] })).toBe(3);
    expect(computeLateDays(due, back, 2, TZ, { closedWeekdays: [7], holidays: [] })).toBe(1);
    expect(computeLateDays(due, back, 9, TZ, open)).toBe(0);
    expect(computeLateDays(due, new Date("2026-12-18T10:00:00Z"), 0, TZ, open)).toBe(0);
  });
});

describe("teks", () => {
  it("memvalidasi ISBN-10 dan ISBN-13", () => {
    expect(isValidIsbn("978-0-306-40615-7")).toBe(true);
    expect(isValidIsbn("0-306-40615-2")).toBe(true);
    expect(isValidIsbn("978-0-306-40615-8")).toBe(false);
    expect(compactIsbn("0-8044-2957-x")).toBe("080442957X");
  });
  it("memperlakukan ISBN sebagai satu token dan membentuk nomor", () => {
    expect(queryTokens("978-0-306-40615-7")).toEqual(["9780306406157"]);
    expect(queryTokens("Café  Láskar!")).toEqual(["cafe", "laskar"]);
    expect(formatCode("AGT-{YYYY}-{SEQ4}", 7, 2026)).toBe("AGT-2026-0007");
  });
});
