# Status implementasi

## Sudah ada (P0)

Institusi dan cabang, login dan hak akses, anggota dan tipenya, katalog dan eksemplar, kategori dan rak, OPAC, pinjam, kembali, perpanjang, riwayat, dashboard, laporan LAP-01 sampai LAP-06 dan LAP-08, audit log, backup dan pemulihan.

Sebagian P1 ikut dikerjakan karena P0 memerlukannya: beberapa cabang dan penugasan petugas, kalender tutup, pengembalian sebagian, ekspor CSV laporan.

## Belum ada

- P1: reservasi, notifikasi, denda, pengadaan, impor CSV/XLSX, kartu anggota, label barcode, stock opname, transfer cabang, unggah sampul, MFA, wali anggota anak.
- P2: seluruhnya.
- Sebelum produksi: uji beban (NF-01, NF-02), audit aksesibilitas, uji keamanan independen, UAT, jadwal backup, HTTPS lewat reverse proxy.

## Keputusan

| Topik | Keputusan |
|---|---|
| DEC-02 | MongoDB, tanpa Docker (keputusan pemilik proyek) |
| Sekolah | Dipakai satu sekolah: SMK Negeri 1 Karanganyar, Kebumen. Dukungan banyak institusi tetap ada, tetapi pilihan perpustakaan tersembunyi bila hanya ada satu |
| Double-loan | Transaksi, perubahan status bersyarat, dan indeks unik parsial pada pinjaman aktif |
| TERLAMBAT | Diturunkan dari jatuh tempo saat dibaca, tidak disimpan |
| DIAJUKAN | Eksemplar ditahan (DIRESERVASI) sampai diselesaikan atau dibatalkan |

## Asumsi yang perlu dikonfirmasi pengelola

- Jatuh tempo pada hari tutup digeser ke hari layanan berikutnya. Keterlambatan hanya menghitung hari layanan.
- Batas pinjam kebijakan per kategori menghitung kategori itu saja; batas tanpa kategori tetap berlaku untuk total.
- Perpanjangan dihitung dari hari perpanjangan. Pinjaman yang sudah terlambat tidak dapat diperpanjang.
- Pinjaman berjalan memakai nilai kebijakan saat dipinjam, termasuk batas perpanjangannya.
- Reset kata sandi memakai kode 30 menit dari petugas setelah memeriksa identitas, karena email belum tersambung.
- Angka kebijakan pada data contoh berasal dari contoh Bab 6.1, bukan aturan baku.
