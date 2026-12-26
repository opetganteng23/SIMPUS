import { DateTime, IANAZone } from "luxon";
import { z } from "zod";
import { isValidIsbn } from "../text";
import { CONDITIONS, COPY_STATUSES, INSTITUTION_TYPES, STAFF_ROLES } from "../types";

const text = (max: number) => z.string().trim().min(1, "wajib diisi").max(max);
/** String kosong dari formulir berarti "kosongkan" (null); tidak dikirim berarti "jangan ubah". */
const optText = (max: number) => z.string().trim().max(max).nullish().transform((v) => (v === undefined ? undefined : v || null));
const emptyToNull = <S extends z.ZodType>(s: S) => z.preprocess((v) => (v === "" ? null : v), s.nullish());
const id = z.string().min(1).max(64);
export const reason = z.string().trim().min(5, "alasan minimal 5 karakter").max(500);
const isoDate = z.string().refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && DateTime.fromISO(s).isValid, "tanggal harus berformat YYYY-MM-DD");
const list = (max: number) =>
  z.preprocess((v) => (typeof v === "string" ? v.split(/[;\n]/) : v), z.array(z.string().trim().max(200)).max(max))
    .transform((a) => [...new Set(a.filter(Boolean))]);
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

export const loginSchema = z.object({ tenant: z.string().trim().max(60).nullish(), identifier: text(200), password: z.string().min(1).max(200) });
export const newPassword = z.string().min(10, "kata sandi minimal 10 karakter").max(200);
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword });
export const resetSchema = z.object({ tenant: z.string().trim().max(60).nullish(), identifier: text(200), code: text(40), newPassword });

const username = z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/, "nama pengguna 3-40 karakter: huruf, angka, titik, garis");
export const userCreate = z.object({
  username, name: text(120), email: emptyToNull(z.email("email tidak valid").toLowerCase()),
  roles: z.array(z.enum(STAFF_ROLES)).min(1, "pilih minimal satu peran"),
  allBranches: z.boolean().default(false), branchIds: z.array(id).default([]),
});
export const userUpdate = z.object({
  name: text(120).optional(), email: emptyToNull(z.email("email tidak valid").toLowerCase()),
  roles: z.array(z.enum(STAFF_ROLES)).min(1, "pilih minimal satu peran").optional(),
  allBranches: z.boolean().optional(), branchIds: z.array(id).optional(),
  status: z.enum(["AKTIF", "NONAKTIF", "TERKUNCI"]).optional(), reason: z.string().trim().max(500).nullish(),
});

export const memberCreate = z.object({
  memberNumber: optText(40), name: text(120), memberTypeId: id, email: emptyToNull(z.email("email tidak valid").toLowerCase()),
  phone: optText(30), joinedAt: emptyToNull(isoDate), validUntil: emptyToNull(isoDate),
  extra: z.record(z.string().max(60), z.string().trim().max(200)).optional(),
});
export const memberUpdate = memberCreate.omit({ memberNumber: true, joinedAt: true }).partial().extend({
  status: z.enum(["AKTIF", "NONAKTIF", "DIBLOKIR"]).optional(), reason: z.string().trim().max(500).nullish(),
});
export const profileUpdate = z.object({ email: emptyToNull(z.email("email tidak valid").toLowerCase()), phone: optText(30) });

const creators = z.preprocess(
  // Formulir mengirim "Nama (peran); Nama"; API juga menerima array objek.
  (v) => typeof v === "string"
    ? v.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => {
        const m = s.match(/^(.*?)\s*\(([^)]+)\)$/);
        return m ? { name: m[1], role: m[2].toLowerCase() } : { name: s, role: "pengarang" };
      })
    : v,
  z.array(z.object({ name: text(160), role: text(40).default("pengarang") })).max(30),
);
export const bibCreate = z.object({
  title: text(400), subtitle: optText(400), creators: creators.default([]), publisher: optText(200),
  year: emptyToNull(int(1000, 2100)), edition: optText(80), language: optText(40),
  isbn: emptyToNull(z.string().trim().refine(isValidIsbn, "ISBN tidak valid")), issn: emptyToNull(z.string().trim().regex(/^\d{4}-?\d{3}[\dXx]$/, "ISSN tidak valid")),
  description: optText(4000), subjects: list(30).default([]), keywords: list(30).default([]),
  categoryId: id, classification: optText(60), mediaType: z.string().trim().min(1).max(40).default("Buku"),
  allowDuplicateIsbn: z.boolean().default(false),
});
export const bibUpdate = z.object({
  ...bibCreate.shape, creators: creators.optional(), subjects: list(30).optional(), keywords: list(30).optional(),
  mediaType: z.string().trim().min(1).max(40).optional(),
}).partial().extend({ active: z.boolean().optional() });

export const copyCreate = z.object({
  bibId: id, branchId: id, shelfId: emptyToNull(id), inventoryCode: optText(60), barcode: optText(60),
  status: z.enum(["TERSEDIA", "REFERENSI", "DIPROSES"]).default("TERSEDIA"), condition: z.enum(CONDITIONS).default("BAIK"),
  acquiredAt: emptyToNull(isoDate), source: optText(120), count: int(1, 100).default(1),
});
export const copyUpdate = z.object({
  shelfId: emptyToNull(id), barcode: z.string().trim().min(1).max(60).optional(), condition: z.enum(CONDITIONS).optional(),
  status: z.enum(COPY_STATUSES).optional(), reason: z.string().trim().max(500).nullish(),
});

export const checkoutSchema = z.object({ memberId: id, codes: list(50).pipe(z.array(z.string()).min(1, "isi minimal satu eksemplar")), draft: z.boolean().default(false) });
export const returnSchema = z.object({ code: text(60), condition: z.enum(CONDITIONS).default("BAIK"), note: optText(500) });
export const itemIds = z.object({ itemIds: z.array(id).min(1).max(50).optional() });
export const lostSchema = z.object({ itemId: id, reason });
export const reasonSchema = z.object({ reason });

export const policySchema = z.object({
  branchId: emptyToNull(id), memberTypeId: emptyToNull(id), categoryId: emptyToNull(id),
  maxLoans: int(1, 1000), loanDays: int(1, 730), maxRenewals: int(0, 50), graceDays: int(0, 60),
  blockIfOverdue: z.boolean().default(false), reason,
});

export const tenantUpdate = z.object({
  name: text(160), type: z.enum(INSTITUTION_TYPES), address: optText(400), phone: optText(40), email: emptyToNull(z.email("email tidak valid")),
  logoUrl: emptyToNull(z.union([z.string().regex(/^\/logo\/[\w-]+\.(svg|png|webp|jpg)$/), z.url({ protocol: /^https$/ })], { error: "logo harus berupa URL https atau berkas /logo/..." })), about: optText(1000), rules: optText(4000),
  timezone: z.string().refine((s) => IANAZone.isValidZone(s), "zona waktu tidak dikenal"),
  memberTerm: text(30), publicCatalog: z.boolean(), memberSelfRenew: z.boolean(),
  loginIdentifiers: z.array(z.enum(["username", "email", "memberNumber"])).min(1, "pilih minimal satu cara masuk"),
  memberNumberFormat: text(40).regex(/\{SEQ\d\}/, "format harus memuat {SEQ4} atau sejenisnya"),
  inventoryCodeFormat: text(40).regex(/\{SEQ\d\}/, "format harus memuat {SEQ4} atau sejenisnya"),
}).partial();

const code = z.string().trim().min(1).max(30);
const weekdays = z.array(int(1, 7)).max(6, "minimal satu hari layanan harus buka");
const holidays = list(400).pipe(z.array(isoDate));
export const masterSchemas = {
  categories: { create: z.object({ code, name: text(100) }), update: z.object({ code, name: text(100), active: z.boolean() }).partial() },
  shelves: { create: z.object({ branchId: id, code, name: text(100) }), update: z.object({ code, name: text(100), active: z.boolean() }).partial() },
  memberTypes: {
    create: z.object({ name: text(60), extraFields: list(12).default([]) }),
    update: z.object({ name: text(60), extraFields: list(12), active: z.boolean() }).partial(),
  },
  branches: {
    create: z.object({ code, name: text(100), address: optText(400), hours: optText(300), closedWeekdays: weekdays.default([]), holidays: holidays.default([]) }),
    update: z.object({ code, name: text(100), address: optText(400), hours: optText(300), closedWeekdays: weekdays, holidays, active: z.boolean() }).partial(),
  },
} as const;
export type MasterKind = keyof typeof masterSchemas;

export const tenantCreate = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,40}$/, "kode 3-40 karakter: huruf kecil, angka, tanda hubung"),
  name: text(160), type: z.enum(INSTITUTION_TYPES), branchName: text(100), adminName: text(120), adminUsername: username,
});
