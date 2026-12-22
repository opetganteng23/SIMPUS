export const ROLES = ["SUPER_ADMIN", "ADMIN", "KEPALA", "PUSTAKAWAN", "INVENTARIS", "AUDITOR", "ANGGOTA"] as const;
export type Role = (typeof ROLES)[number];
export const STAFF_ROLES = ["ADMIN", "KEPALA", "PUSTAKAWAN", "INVENTARIS", "AUDITOR"] as const;

export const INSTITUTION_TYPES = ["SD", "SMP", "SMA", "PERGURUAN_TINGGI", "UMUM", "KHUSUS"] as const;
export const COPY_STATUSES = ["TERSEDIA", "DIPINJAM", "DIRESERVASI", "REFERENSI", "RUSAK", "HILANG", "DIPROSES", "DIHAPUS"] as const;
export type CopyStatus = (typeof COPY_STATUSES)[number];
export const CONDITIONS = ["BAIK", "RUSAK_RINGAN", "RUSAK_BERAT"] as const;
export type Condition = (typeof CONDITIONS)[number];
export type LoanStatus = "DIAJUKAN" | "DIPINJAM" | "DIKEMBALIKAN" | "DIBATALKAN" | "HILANG";

export interface Tenant {
  _id: string; slug: string; name: string; type: (typeof INSTITUTION_TYPES)[number];
  address: string | null; phone: string | null; email: string | null; logoUrl: string | null;
  timezone: string; about: string | null; rules: string | null;
  /** Sebutan anggota yang tampil di antarmuka, mis. "Siswa" atau "Warga". */
  memberTerm: string;
  publicCatalog: boolean;
  loginIdentifiers: ("username" | "email" | "memberNumber")[];
  memberNumberFormat: string; inventoryCodeFormat: string;
  memberSelfRenew: boolean;
  active: boolean; createdAt: Date; updatedAt: Date;
}
export interface Branch {
  _id: string; tenantId: string; code: string; name: string; address: string | null; hours: string | null;
  /** ISO weekday 1 (Senin) sampai 7 (Minggu). */
  closedWeekdays: number[];
  /** Tanggal libur, YYYY-MM-DD. */
  holidays: string[];
  active: boolean; createdAt: Date; updatedAt: Date;
}
export interface User {
  _id: string; tenantId: string | null; username: string; email: string | null; name: string;
  passwordHash: string; roles: Role[];
  /** null berarti semua cabang. */
  branchIds: string[] | null;
  memberId: string | null; status: "AKTIF" | "NONAKTIF" | "TERKUNCI"; mustChangePassword: boolean;
  resetCodeHash?: string | null; resetExpiresAt?: Date | null; resetAttempts?: number;
  createdAt: Date; updatedAt: Date;
}
export interface Session { _id: string; userId: string; tenantId: string | null; createdAt: Date; expiresAt: Date }
export interface MemberType { _id: string; tenantId: string; name: string; extraFields: string[]; active: boolean; createdAt: Date; updatedAt: Date }
export interface Member {
  _id: string; tenantId: string; memberNumber: string; name: string; memberTypeId: string;
  status: "AKTIF" | "NONAKTIF" | "DIBLOKIR"; statusReason: string | null;
  email: string | null; phone: string | null; extra: Record<string, string>;
  joinedAt: string; validUntil: string | null; archived: boolean;
  /** Dinaikkan pada tiap checkout agar transaksi paralel untuk anggota yang sama saling berkonflik. */
  loanSeq: number; createdAt: Date; updatedAt: Date;
}
export interface Category { _id: string; tenantId: string; code: string; name: string; active: boolean; createdAt: Date; updatedAt: Date }
export interface Shelf { _id: string; tenantId: string; branchId: string; code: string; name: string; active: boolean; createdAt: Date; updatedAt: Date }
export interface Bib {
  _id: string; tenantId: string; title: string; subtitle: string | null;
  creators: { name: string; role: string }[]; publisher: string | null; year: number | null; edition: string | null;
  language: string | null; isbn: string | null; issn: string | null; description: string | null;
  subjects: string[]; keywords: string[]; categoryId: string; classification: string | null; mediaType: string;
  active: boolean; searchTokens: string[]; titleSort: string; createdAt: Date; updatedAt: Date;
}
export interface Copy {
  _id: string; tenantId: string; bibId: string; branchId: string; shelfId: string | null;
  inventoryCode: string; barcode: string; status: CopyStatus; condition: Condition;
  acquiredAt: string | null; source: string | null; createdAt: Date; updatedAt: Date;
}
export interface CopyEvent {
  _id: string; tenantId: string; copyId: string; branchId: string; from: string | null; to: string;
  action: string; reason: string | null; actorUserId: string; at: Date;
}
export interface PolicyValues {
  maxLoans: number; loanDays: number; maxRenewals: number; graceDays: number; blockIfOverdue: boolean;
}
export interface Policy extends PolicyValues {
  _id: string; tenantId: string; branchId: string | null; memberTypeId: string | null; categoryId: string | null;
  version: number; active: boolean; reason: string; createdBy: string; createdAt: Date; retiredAt: Date | null;
}
export interface Loan {
  _id: string; tenantId: string; number: string; branchId: string; memberId: string; status: LoanStatus;
  createdBy: string; createdAt: Date; checkedOutAt: Date | null; checkedOutBy: string | null;
  closedAt: Date | null; cancelReason: string | null; updatedAt: Date;
}
export interface LoanItem {
  _id: string; tenantId: string; loanId: string; copyId: string; bibId: string; branchId: string;
  memberId: string; memberTypeId: string; categoryId: string;
  status: LoanStatus; active: boolean;
  policy: PolicyValues & { policyId: string; version: number };
  checkedOutAt: Date | null; checkedOutBy: string | null; dueAt: Date | null; renewals: number;
  returnedAt: Date | null; returnedBy: string | null; returnCondition: Condition | null; returnNote: string | null;
  lateDays: number; createdAt: Date; updatedAt: Date;
}
export interface Renewal {
  _id: string; tenantId: string; loanId: string; loanItemId: string; branchId: string; categoryId: string; memberTypeId: string;
  fromDueAt: Date; toDueAt: Date; actorUserId: string; at: Date;
}
export interface AuditLog {
  _id: string; tenantId: string | null; actorUserId: string | null; actorName: string; action: string;
  entityType: string; entityId: string | null; branchId: string | null; timestamp: Date;
  result: "SUKSES" | "GAGAL"; reason: string | null; meta: Record<string, unknown>;
}
export interface Actor {
  userId: string; name: string; tenantId: string; roles: Role[]; branchIds: string[] | null;
  memberId: string | null; mustChangePassword: boolean; requestId?: string;
}
