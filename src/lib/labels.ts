/** Label tampilan; aman dipakai di komponen klien. */
export const LABELS: Record<string, string> = {
  TERSEDIA: "Tersedia", DIPINJAM: "Dipinjam", DIRESERVASI: "Ditahan", REFERENSI: "Baca di tempat", RUSAK: "Rusak", HILANG: "Hilang", DIPROSES: "Diproses", DIHAPUS: "Dihapus",
  DIAJUKAN: "Diajukan", DIKEMBALIKAN: "Dikembalikan", DIBATALKAN: "Dibatalkan", TERLAMBAT: "Terlambat",
  AKTIF: "Aktif", NONAKTIF: "Nonaktif", DIBLOKIR: "Diblokir", TERKUNCI: "Terkunci",
  BAIK: "Baik", RUSAK_RINGAN: "Rusak ringan", RUSAK_BERAT: "Rusak berat",
  SUPER_ADMIN: "Super Admin", ADMIN: "Admin institusi", KEPALA: "Kepala perpustakaan", PUSTAKAWAN: "Pustakawan", INVENTARIS: "Petugas inventaris", AUDITOR: "Auditor", ANGGOTA: "Anggota",
  SD: "Sekolah dasar", SMP: "SMP/MTs", SMA: "SMA/SMK/MA", PERGURUAN_TINGGI: "Perguruan tinggi", UMUM: "Perpustakaan umum", KHUSUS: "Perpustakaan khusus",
  SUKSES: "Berhasil", GAGAL: "Gagal",
};
export const label = (k: string) => LABELS[k] ?? k;
export const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const fmtDate = (d: Date | string | null | undefined, tz: string) => (d ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: tz }).format(new Date(d)) : "-");
export const fmtTime = (d: Date | string | null | undefined, tz: string) => (d ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(d)) : "-");
/** Tanggal polos YYYY-MM-DD tanpa pergeseran zona waktu. */
export const fmtDay = (d: string | null | undefined) => (d ? fmtDate(`${d}T00:00:00Z`, "UTC") : "-");
