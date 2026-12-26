/**
 * Data contoh SINTETIS untuk pengembangan (Bab 13.3). Semua nama, judul, dan nomor adalah rekaan.
 * Menolak berjalan di produksi, di server MongoDB non-lokal, atau bila database sudah berisi.
 */
import { cols, connection, disconnect } from "../src/lib/db";
import { createMaster, createTenant, savePolicy, updateTenant } from "../src/lib/services/admin";
import { hashPassword, newUserDoc } from "../src/lib/services/auth";
import { createBib, createCopies } from "../src/lib/services/catalog";
import { checkout, returnCopy } from "../src/lib/services/circulation";
import { createMember, createMemberAccount } from "../src/lib/services/members";
import { bibCreate, copyCreate, memberCreate, policySchema } from "../src/lib/services/schemas";
import type { Actor, Branch, Category, MemberType, Role, Shelf } from "../src/lib/types";

export const DEV_PASSWORD = "simpus-dev-2026"; // hanya untuk data contoh lokal
const uri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27027/simpus?replicaSet=simpus";
if (process.env.NODE_ENV === "production") throw new Error("Seed tidak boleh dijalankan di produksi.");
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(uri)) throw new Error("Seed hanya berjalan pada MongoDB lokal.");

type Def = { slug: string; name: string; type: "UMUM" | "SD" | "SMA"; term: string; longLoanType?: string; profile?: { logoUrl: string; address: string; about: string }; branches: [string, string][]; types: [string, string[]][]; cats: [string, string][]; members: [string, string, Record<string, string>][]; books: [string, string, string, string, number, string][] };
const SCHOOL_DEFS: Def[] = [
  {
    slug: "smkn1-karanganyar", name: "Perpustakaan SMK Negeri 1 Karanganyar", type: "SMA", term: "Anggota", longLoanType: "Guru",
    profile: {
      logoUrl: "/logo/smkn1-karanganyar.webp", address: "Jl. Revolusi No. 31, Karanganyar, Kabupaten Kebumen, Jawa Tengah",
      about: "Cari buku pelajaran, buku kejuruan, dan bacaan lain di perpustakaan sekolah. Lihat ketersediaannya sebelum datang.",
    },
    branches: [["PUSAT", "Perpustakaan Sekolah"]],
    types: [["Siswa", ["Kelas", "Jurusan"]], ["Guru", ["Mata pelajaran"]], ["Karyawan", ["Bagian"]]],
    cats: [["PEL", "Buku Pelajaran"], ["KEJ", "Kejuruan"], ["FIK", "Fiksi"], ["REF", "Referensi"], ["UMM", "Pengetahuan Umum"]],
    members: [["Ayu Contoh", "Siswa", { Kelas: "X" }], ["Bima Contoh", "Siswa", { Kelas: "X" }], ["Citra Contoh", "Siswa", { Kelas: "XI" }], ["Dimas Contoh", "Siswa", { Kelas: "XI" }], ["Eka Contoh", "Siswa", { Kelas: "XII" }], ["Farah Contoh", "Siswa", { Kelas: "XII" }], ["Galih Contoh", "Guru", { "Mata pelajaran": "Matematika" }], ["Hana Contoh", "Karyawan", { Bagian: "Tata usaha" }]],
    books: [
      ["Matematika Terapan untuk SMK", "Tim Rekaan", "PEL", "510", 2024, "matematika; pelajaran"], ["Bahasa Indonesia di Dunia Kerja", "Sinta Wardani", "PEL", "410", 2023, "bahasa; surat dinas"], ["Bahasa Inggris Percakapan Kantor", "Mira Lestari", "PEL", "420", 2022, "bahasa inggris"], ["Projek Kreatif dan Kewirausahaan", "Tia Kurnia", "PEL", "658", 2024, "wirausaha; projek"],
      ["Dasar Akuntansi Langkah demi Langkah", "Nadia Rekaan", "KEJ", "657", 2023, "akuntansi; jurnal"], ["Mengelola Arsip Perkantoran", "Wulan Fiktif", "KEJ", "651", 2021, "arsip; perkantoran"], ["Jaringan Komputer untuk Pemula", "Lukman Fiktif", "KEJ", "004", 2024, "jaringan; komputer"], ["Pemasaran Digital Usaha Kecil", "Joko Fiktif", "KEJ", "658", 2022, "pemasaran; usaha"],
      ["Senja di Pelabuhan Rekaan", "Raka Pranata", "FIK", "813", 2019, "novel; laut"], ["Kota yang Lupa Tidur", "Raka Pranata", "FIK", "813", 2023, "novel; kota"], ["Hujan Terakhir Bulan Juni", "Sinta Wardani", "FIK", "811", 2018, "puisi"], ["Surat dari Lereng Utara", "Mira Lestari", "FIK", "813", 2021, "novel; keluarga"],
      ["Jejak Rempah Nusantara", "Yusuf Rekaan", "UMM", "959", 2016, "rempah; sejarah"], ["Mengenal Awan dan Cuaca", "Dr. Hadi Rekaan", "UMM", "551", 2020, "cuaca; sains"], ["Berkebun di Lahan Sempit", "Ratna Rekaan", "UMM", "635", 2021, "berkebun"], ["Kamus Istilah Kejuruan", "Tim Rekaan", "REF", "603", 2022, "kamus; istilah"],
    ],
  },
];
/** Institusi rekaan untuk uji E2E (dua cabang, dua institusi); dipilih dengan SIMPUS_SEED=uji. */
const TEST_DEFS: Def[] = [
  {
    slug: "umum-contoh", name: "Perpustakaan Umum Contoh", type: "UMUM", term: "Anggota",
    branches: [["PUSAT", "Pusat"], ["TIMUR", "Cabang Timur"]],
    types: [["Dewasa", ["Alamat"]], ["Anak", ["Sekolah"]], ["Komunitas", ["Nama komunitas"]]],
    cats: [["FIK", "Fiksi"], ["SAI", "Sains"], ["SEJ", "Sejarah"], ["ANK", "Bacaan Anak"], ["KET", "Keterampilan"]],
    members: [["Ayu Contoh", "Dewasa", { Alamat: "Jl. Rekaan 1" }], ["Bima Contoh", "Dewasa", {}], ["Citra Contoh", "Anak", { Sekolah: "SD Rekaan" }], ["Dimas Contoh", "Anak", {}], ["Komunitas Baca Rekaan", "Komunitas", {}], ["Eka Contoh", "Dewasa", {}], ["Farah Contoh", "Dewasa", {}], ["Galih Contoh", "Anak", {}]],
    books: [
      ["Senja di Pelabuhan Rekaan", "Raka Pranata", "FIK", "813", 2019, "novel; laut"], ["Surat dari Lereng Utara", "Mira Lestari", "FIK", "813", 2021, "novel; keluarga"], ["Kota yang Lupa Tidur", "Raka Pranata", "FIK", "813", 2023, "novel; kota"],
      ["Hujan Terakhir Bulan Juni", "Sinta Wardani", "FIK", "811", 2018, "puisi"], ["Mengenal Awan dan Cuaca", "Dr. Hadi Rekaan", "SAI", "551", 2020, "cuaca; meteorologi"], ["Fisika di Dapur Kita", "Tia Kurnia", "SAI", "530", 2022, "fisika; percobaan"],
      ["Serangga di Halaman Rumah", "Lukman Fiktif", "SAI", "595", 2017, "serangga; biologi"], ["Pengantar Statistika Sehari-hari", "Nadia Rekaan", "SAI", "519", 2024, "statistika; matematika"], ["Jejak Rempah Nusantara", "Yusuf Rekaan", "SEJ", "959", 2016, "rempah; perdagangan"],
      ["Kereta Api dan Kota Lama", "Wulan Fiktif", "SEJ", "959", 2020, "transportasi; kota"], ["Kelinci yang Takut Gelap", "Kak Nina", "ANK", "028", 2021, "dongeng; keberanian"], ["Petualangan Kapal Kertas", "Kak Nina", "ANK", "028", 2022, "dongeng; petualangan"],
      ["Sayur-sayuran Bernyanyi", "Bayu Fiktif", "ANK", "028", 2023, "makanan; lagu"], ["Berkebun di Lahan Sempit", "Ratna Rekaan", "KET", "635", 2021, "berkebun; rumah"], ["Menjahit untuk Pemula", "Ratna Rekaan", "KET", "646", 2019, "menjahit"], ["Reparasi Sepeda Sendiri", "Joko Fiktif", "KET", "629", 2018, "sepeda; reparasi"],
    ],
  },
  {
    slug: "sd-contoh", name: "Perpustakaan SD Contoh", type: "SD", term: "Siswa", branches: [["PUSAT", "Ruang Baca"]],
    types: [["Siswa", ["Kelas"]], ["Guru", []]], cats: [["CER", "Cerita"], ["PEL", "Buku Pelajaran"]],
    members: [["Hana Contoh", "Siswa", { Kelas: "4A" }], ["Ilham Contoh", "Siswa", { Kelas: "5B" }], ["Bu Guru Contoh", "Guru", {}]],
    books: [["Burung Pipit Pintar", "Kak Nina", "CER", "028", 2020, "dongeng"], ["Matematika Riang Kelas 4", "Tim Rekaan", "PEL", "372", 2024, "matematika"], ["Gajah dan Payung Merah", "Bayu Fiktif", "CER", "028", 2022, "dongeng"]],
  },
];

const DEFS = process.env.SIMPUS_SEED === "uji" ? TEST_DEFS : SCHOOL_DEFS;

await connection(uri);
const c = await cols();
if (await c.tenants.estimatedDocumentCount()) {
  console.log("Database sudah berisi data; seed dilewati. Hapus folder .mongodb/data bila ingin mulai dari awal.");
} else {
  const sa = await newUserDoc({ tenantId: null, username: "superadmin", name: "Super Admin Contoh", roles: ["SUPER_ADMIN"], mustChangePassword: false }, DEV_PASSWORD);
  await c.users.insertOne(sa);
  const platform = { userId: sa._id, name: sa.name, tenantId: null, roles: sa.roles, branchIds: null, memberId: null, mustChangePassword: false };
  const passwordHash = await hashPassword(DEV_PASSWORD);

  for (const d of DEFS) {
    const t = await createTenant(platform, { slug: d.slug, name: d.name, type: d.type, branchName: d.branches[0][1], adminName: "Admin Contoh", adminUsername: "admin" });
    const adminUser = (await c.users.findOne({ tenantId: t.id, username: "admin" }))!;
    const admin: Actor = { userId: adminUser._id, name: adminUser.name, tenantId: t.id, roles: adminUser.roles, branchIds: null, memberId: null, mustChangePassword: false };
    const make = <T>(k: Parameters<typeof createMaster>[1], v: Record<string, unknown>) => createMaster(admin, k, v) as unknown as Promise<T>;
    const branches = [(await c.branches.findOne({ tenantId: t.id }))!];
    for (const [code, name] of d.branches.slice(1)) branches.push(await make<Branch>("branches", { code, name, closedWeekdays: [7], holidays: [] }));
    await c.branches.updateMany({ tenantId: t.id }, { $set: { hours: d.profile ? null : "Senin sampai Sabtu, 08.00-16.00", holidays: ["2027-01-01"] } });
    await updateTenant(admin, { memberTerm: d.term, memberSelfRenew: d.type === "UMUM", address: "Jl. Contoh No. 1, Kota Rekaan", phone: "(000) 000-000", about: "Institusi rekaan untuk mencoba SIMPUS.", rules: "Tunjukkan kartu anggota saat meminjam.\nJaga buku tetap bersih dan utuh.\nKembalikan tepat waktu agar anggota lain dapat membaca.", ...(d.profile && { ...d.profile, phone: null }) });

    const shelves = new Map<string, Shelf>();
    for (const b of branches) shelves.set(b._id, await make<Shelf>("shelves", { branchId: b._id, code: "R1", name: "Rak 1" }));
    const types = new Map<string, MemberType>();
    for (const [name, extraFields] of d.types) types.set(name, await make<MemberType>("memberTypes", { name, extraFields }));
    const cats = new Map<string, Category>();
    for (const [code, name] of d.cats) cats.set(code, await make<Category>("categories", { code, name }));

    // Angka contoh dari Bab 6.1; bukan aturan baku dan dapat diubah di menu Kebijakan.
    const reason = "contoh awal untuk pengembangan";
    await savePolicy(admin, policySchema.parse({ maxLoans: 3, loanDays: 7, maxRenewals: 1, graceDays: 0, reason }));
    await savePolicy(admin, policySchema.parse({ memberTypeId: (types.get(d.longLoanType ?? "") ?? [...types.values()][0])._id, maxLoans: 5, loanDays: 14, maxRenewals: 1, graceDays: 0, reason }));

    for (const [i, [title, author, cat, classification, year, subjects]] of d.books.entries()) {
      const bib = await createBib(admin, bibCreate.parse({ title, creators: author, categoryId: cats.get(cat)!._id, classification, year, subjects, publisher: "Penerbit Rekaan", language: "Indonesia", description: "Deskripsi contoh untuk data pengembangan." }));
      for (const [j, b] of branches.entries()) {
        await createCopies(admin, copyCreate.parse({ bibId: bib._id, branchId: b._id, shelfId: shelves.get(b._id)!._id, count: j === 0 ? 2 : 1, status: i % 8 === 7 && j === 0 ? "REFERENSI" : "TERSEDIA", source: "Pembelian" }));
      }
    }
    const staff: [string, string, Role, string[] | null][] = [["kepala", "Kepala Contoh", "KEPALA", null], ["petugas", "Petugas Pusat", "PUSTAKAWAN", [branches[0]._id]], ["auditor", "Auditor Contoh", "AUDITOR", null], ["inventaris", "Petugas Inventaris", "INVENTARIS", [branches[0]._id]]];
    if (branches[1]) staff.push(["petugas.timur", "Petugas Timur", "PUSTAKAWAN", [branches[1]._id]]);
    for (const [username, name, role, branchIds] of staff) await c.users.insertOne(await newUserDoc({ tenantId: t.id, username, name, roles: [role], branchIds }, DEV_PASSWORD));

    const members = [];
    for (const [name, type, extra] of d.members) members.push(await createMember(admin, memberCreate.parse({ name, memberTypeId: types.get(type)!._id, extra })));
    await createMemberAccount(admin, members[0]._id);
    await c.users.updateMany({ tenantId: t.id }, { $set: { passwordHash, mustChangePassword: false } });

    // Riwayat transaksi: sebagian kembali, sebagian terlambat.
    const free = await c.copies.find({ tenantId: t.id, branchId: branches[0]._id, status: "TERSEDIA" }).sort({ inventoryCode: 1 }).toArray();
    const DAY = 86_400_000;
    for (let i = 0; i < Math.min(free.length, members.length * 2); i++) {
      const { items, loan } = await checkout(admin, { memberId: members[i % members.length]._id, codes: [free[i].inventoryCode], draft: false });
      const ago = (i % 3 === 0 ? 20 : 5) * DAY;
      const at = new Date(items[0].checkedOutAt!.getTime() - ago);
      await c.loanItems.updateOne({ _id: items[0]._id }, { $set: { checkedOutAt: at, createdAt: at, dueAt: new Date(items[0].dueAt!.getTime() - ago) } });
      await c.loans.updateOne({ _id: loan._id }, { $set: { checkedOutAt: at, createdAt: at } });
      if (i % 2) await returnCopy(admin, { code: free[i].inventoryCode, condition: "BAIK", note: null });
    }
    console.log(`${d.name}: kode "${d.slug}", nomor anggota contoh ${members[0].memberNumber}`);
  }
  console.log(`\nAkun contoh: admin, kepala, petugas, inventaris, auditor (superadmin tanpa kode institusi).\nKata sandi semua akun contoh ada di scripts/seed.ts (DEV_PASSWORD).`);
}
await disconnect();
