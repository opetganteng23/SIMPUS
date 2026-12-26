# SIMPUS SMK Negeri 1 Karanganyar

Sistem Informasi Manajemen Perpustakaan untuk SMK Negeri 1 Karanganyar, Kebumen. Spesifikasi: [docs/MTS-SIMPUS-v1.0.md](docs/MTS-SIMPUS-v1.0.md). Status dan keputusan: [docs/STATUS.md](docs/STATUS.md).

Next.js 16, TypeScript, dan MongoDB 8 (replica set). Tanpa Docker.

## Menjalankan

Butuh Node.js 24 atau lebih baru.

```powershell
npm install
npm run dev
```

`npm run dev` menyalakan MongoDB lokal (port 27027) dan aplikasi di http://localhost:3200. Pemakaian pertama di komputer baru mengunduh MongoDB sekitar 740 MB ke `.mongodb/bin`. Data tersimpan di `.mongodb/data`.

Isi data contoh sekali saja, saat `npm run dev` masih berjalan, dari terminal lain:

```powershell
npm run seed
```

Akun contoh: `admin`, `kepala`, `petugas`, `inventaris`, `auditor`. Anggota masuk dengan nomor anggota yang dicetak oleh perintah seed. `superadmin` masuk lewat tautan "Masuk sebagai pengelola platform". Kata sandinya ada di `DEV_PASSWORD` pada `scripts/seed.ts`. Nama, logo, dan alamat sekolah asli; buku, anggota, dan petugas contoh rekaan. Logo ada di `public/logo`.

## Pengujian

| Perintah | Isi |
|---|---|
| `npm test` | Aturan bisnis, skenario penerimaan P0, isolasi institusi, backup |
| `npm run build`, lalu `npm run test:e2e` | Alur lengkap di browser Edge pada database sekali pakai |
| `npm run typecheck`, `npm run lint` | Pemeriksaan kode |

## Backup dan pemulihan

Atur `BACKUP_KEY` di `.env.local` (lihat `.env.example`), lalu:

```powershell
npm run backup
npm run restore -- backups\nama-berkas.bak simpus_pulih
```

Berkas terenkripsi AES-256-GCM. Pemulihan memeriksa keutuhan berkas, menolak database yang berisi, dan mencocokkan jumlah dokumen. Untuk backup otomatis, jadwalkan `npm run backup` di Windows Task Scheduler. Sesi login tidak ikut dicadangkan.

## Struktur

- `src/lib/services`: aturan bisnis dan otorisasi. Semua perubahan data lewat sini.
- `src/lib/policy.ts`: pemilihan kebijakan, jatuh tempo, keterlambatan.
- `src/app/api/v1`: API. `src/app/panel`, `src/app/anggota`, `src/app/p/[slug]`: halaman petugas, anggota, dan publik.
- `scripts`: MongoDB lokal, data contoh, backup.
