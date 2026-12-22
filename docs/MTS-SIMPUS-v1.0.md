# MASTER TECHNICAL SPECIFICATION (MTS)
# SISTEM INFORMASI MANAJEMEN PERPUSTAKAAN (SIMPUS)

| Informasi | Keterangan |
|---|---|
| Nama sistem | Sistem Informasi Manajemen Perpustakaan (SIMPUS) |
| Versi | 1.0 – perombakan menyeluruh dari MTS SIAKAD v1.2 |
| Tanggal | 22 Desember 2026 |
| Cakupan | Perpustakaan sekolah, perguruan tinggi, perpustakaan umum, komunitas, dan perpustakaan khusus |
| Dokumen | Spesifikasi kebutuhan, proses bisnis, data, API, keamanan, pengujian, implementasi, dan operasi |
| Status | Rancangan awal; kebijakan tiap institusi harus dikonfirmasi sebelum produksi |

**Konvensi:** `[Asumsi]` adalah nilai awal yang perlu dikonfirmasi; `[Usulan]` adalah rekomendasi desain; `[Konfigurasi]` berarti dapat diatur per institusi/cabang. Dokumen ini tidak menganggap seluruh perpustakaan memiliki aturan yang sama.

---

## 1. Ringkasan eksekutif

SIMPUS adalah aplikasi web untuk mengelola operasional perpustakaan secara terpadu. Sistem dirancang agar dapat digunakan oleh berbagai jenis perpustakaan, mulai dari perpustakaan SD, SMP, SMA/SMK, madrasah, perguruan tinggi, perpustakaan desa/umum, hingga perpustakaan instansi.

Sistem tidak dibatasi pada satu jenjang pendidikan. Perbedaan jenis perpustakaan ditangani melalui konfigurasi institusi, jenis anggota, kebijakan sirkulasi, kategori koleksi, periode keanggotaan, serta hak akses. Dengan demikian, satu fondasi aplikasi dapat digunakan untuk berbagai organisasi tanpa memaksakan proses sekolah kepada perpustakaan umum atau sebaliknya.

### 1.1 Tujuan

1. Menyimpan katalog dan inventaris koleksi dalam satu basis data.
2. Mempermudah pencarian buku dan bahan pustaka.
3. Mengelola anggota dan status keanggotaannya.
4. Mencatat peminjaman, pengembalian, perpanjangan, reservasi, dan denda bila diterapkan.
5. Mendukung pengadaan, penerimaan, inventarisasi, serta penyiangan koleksi.
6. Menyediakan laporan operasional dan statistik pemanfaatan.
7. Melindungi data anggota dan menjaga jejak aktivitas petugas.
8. Mendukung satu atau beberapa cabang perpustakaan.

### 1.2 Prinsip desain

- **Multi-institusi:** setiap organisasi memiliki ruang data dan konfigurasi sendiri.
- **Multi-jenjang:** SD, SMP, SMA/SMK, perguruan tinggi, dan umum didukung melalui konfigurasi.
- **Multi-cabang:** satu institusi dapat memiliki beberapa lokasi layanan.
- **Konfigurasi kebijakan:** batas pinjam, masa pinjam, denda, dan aturan anggota tidak ditanam permanen dalam kode.
- **Satu sumber data:** katalog, eksemplar, transaksi, dan laporan memakai basis data terkelola.
- **Keamanan di server:** semua hak akses dan validasi penting diperiksa di sisi server.
- **Auditabilitas:** transaksi penting mencatat pelaku, waktu, dan alasan perubahan.
- **Ramah pengguna:** antarmuka responsif, bahasa sederhana, serta dapat digunakan pada perangkat seluler.

## 2. Tujuan, ruang lingkup, dan batasan

### 2.1 Masalah yang ditangani

| Masalah | Solusi sistem | Modul |
|---|---|---|
| Data buku tersebar atau berulang | Katalog terpusat dan validasi ISBN/kode katalog | Katalog |
| Sulit mengetahui buku tersedia | Status setiap eksemplar diperbarui dari transaksi | Inventaris |
| Pencatatan pinjam manual | Transaksi peminjaman dan pengembalian digital | Sirkulasi |
| Anggota sulit mencari koleksi | Pencarian berdasarkan judul, penulis, subjek, ISBN, dan kategori | OPAC |
| Riwayat transaksi tidak rapi | Riwayat anggota dan log transaksi | Keanggotaan, sirkulasi |
| Laporan dibuat manual | Laporan periodik dan ekspor | Pelaporan |
| Koleksi hilang/rusak tidak terlacak | Status kondisi dan proses penanganan | Inventaris |
| Hak petugas terlalu luas | Role-based access control dan pembatasan cabang | Keamanan |

### 2.2 Cakupan fungsional

**P0 – versi inti**
- Pengaturan institusi dan cabang.
- Login, pengelolaan akun, dan hak akses.
- Data anggota dan tipe anggota.
- Katalog bibliografi dan eksemplar.
- Kategori, rak, lokasi, dan status koleksi.
- Pencarian katalog publik (OPAC).
- Peminjaman, pengembalian, dan perpanjangan.
- Riwayat transaksi.
- Dashboard dasar dan laporan operasional.
- Audit log, backup, dan pemulihan.

**P1 – pengembangan lanjutan**
- Reservasi/antrean buku.
- Notifikasi jatuh tempo dan ketersediaan.
- Pengadaan dan penerimaan koleksi.
- Impor/ekspor CSV/XLSX.
- Denda dan pembayaran denda jika kebijakan institusi menggunakannya.
- Kartu anggota digital dan cetak label/barcode.
- Dukungan beberapa cabang dan transfer koleksi.
- Laporan statistik lanjutan.

**P2 – pengembangan opsional**
- Dukungan RFID dan pemindai barcode khusus.
- Integrasi SSO institusi.
- Integrasi repositori digital/e-book berlisensi.
- Rekomendasi bacaan berbasis minat dengan kontrol privasi.
- Integrasi sistem sekolah/kampus atau katalog bersama.
- Aplikasi mobile native bila memang dibutuhkan.

### 2.3 Di luar cakupan awal

- Sistem akademik lengkap seperti KRS, nilai, presensi, dan pembayaran sekolah/kampus.
- Sistem kasir atau akuntansi umum.
- Pengelolaan penerbitan buku.
- Distribusi konten digital yang tidak dimiliki atau tidak dilisensikan institusi.
- Penentuan otomatis sanksi disiplin siswa/anggota.
- Pengambilan keputusan penghapusan koleksi tanpa persetujuan petugas berwenang.

## 3. Model penggunaan lintas jenis perpustakaan

### 3.1 Jenis institusi

| Jenis | Contoh anggota | Kebutuhan yang dapat diaktifkan |
|---|---|---|
| Sekolah dasar (SD/MI) | Siswa, guru, tenaga kependidikan | Kartu siswa, pendampingan pustakawan, kategori bacaan anak |
| SMP/MTs | Siswa, guru, staf | Koleksi pelajaran dan referensi, riwayat pinjam |
| SMA/SMK/MA | Siswa, guru, staf | Referensi, karya ilmiah, koleksi kejuruan |
| Perguruan tinggi | Mahasiswa, dosen, tenaga kependidikan, alumni | Koleksi referensi, skripsi/tesis sesuai izin, reservasi |
| Perpustakaan umum | Masyarakat, anak, dewasa, komunitas | Pendaftaran mandiri, keanggotaan warga, layanan komunitas |
| Perpustakaan khusus | Pegawai, peneliti, anggota organisasi | Koleksi khusus, akses terbatas, klasifikasi internal |

### 3.2 Prinsip konfigurasi

Setiap institusi memiliki:
- profil dan jenis institusi;
- satu atau beberapa cabang;
- daftar tipe anggota;
- kebijakan sirkulasi per tipe anggota dan/atau kategori koleksi;
- jam layanan dan kalender tutup;
- skema klasifikasi dan label rak;
- format nomor anggota dan nomor inventaris;
- opsi denda, reservasi, notifikasi, serta persetujuan.

Contoh kebijakan SD tidak boleh otomatis berlaku pada perpustakaan umum. Sistem harus memilih kebijakan berdasarkan institusi, cabang, tipe anggota, dan kategori koleksi yang relevan.

### 3.3 Mode layanan

- **Perpustakaan tertutup:** hanya anggota terdaftar yang dapat meminjam.
- **Perpustakaan terbuka:** katalog dapat dilihat publik; layanan pinjam mengikuti kebijakan.
- **Referensi di tempat:** koleksi hanya dapat dibaca di ruang perpustakaan.
- **Koleksi digital:** tautan atau berkas hanya ditampilkan bila hak akses dan lisensinya mengizinkan.

## 4. Aktor, peran, dan hak akses

### 4.1 Peran standar

| Peran | Tanggung jawab |
|---|---|
| Super Admin Platform | Mengelola tenant/institusi dan konfigurasi platform; tidak otomatis memiliki akses isi transaksi |
| Admin Institusi | Mengelola profil institusi, cabang, akun, kebijakan, dan laporan institusi |
| Kepala Perpustakaan | Mengawasi operasional, menyetujui tindakan tertentu, dan melihat laporan |
| Pustakawan/Petugas | Mengelola katalog, eksemplar, anggota, sirkulasi, dan layanan |
| Petugas Inventaris | Mengelola penerimaan, label, lokasi, kondisi, stock opname, dan penyiangan |
| Anggota | Melihat katalog, profil sendiri, status pinjaman, dan reservasi miliknya |
| Pengunjung | Menelusuri katalog publik tanpa akses data pribadi |
| Auditor | Melihat catatan dan laporan sesuai penugasan; tidak mengubah transaksi |

Peran dapat digabung pada perpustakaan kecil. Hak akses tetap harus dibatasi berdasarkan tindakan dan cakupan cabang.

### 4.2 Matriks hak akses

| Fitur | Pengunjung | Anggota | Petugas | Kepala | Admin |
|---|---:|---:|---:|---:|---:|
| Cari katalog publik | Ya | Ya | Ya | Ya | Ya |
| Lihat data pribadi anggota | Tidak | Milik sendiri | Sesuai tugas | Sesuai kewenangan | Ya, terbatas |
| Mengubah profil sendiri | Tidak | Terbatas | Tidak | Tidak | Ya |
| Kelola anggota | Tidak | Tidak | Ya | Ya | Ya |
| Kelola katalog | Tidak | Tidak | Ya | Ya | Ya |
| Kelola eksemplar | Tidak | Tidak | Ya | Ya | Ya |
| Proses pinjam/kembali | Tidak | Tidak* | Ya | Ya | Ya |
| Reservasi | Tidak | Milik sendiri | Atas bantuan anggota | Ya | Ya |
| Ubah kebijakan sirkulasi | Tidak | Tidak | Tidak | Usul/terbatas | Ya |
| Lihat laporan agregat | Tidak | Riwayat sendiri | Sesuai tugas | Ya | Ya |
| Lihat audit log | Tidak | Tidak | Terbatas | Ya | Ya |

`*` Peminjaman mandiri hanya diaktifkan bila institusi menyediakan perangkat dan prosedur self-checkout.

### 4.3 Aturan akses

- Tidak boleh menggunakan akun petugas bersama.
- Anggota hanya dapat melihat informasi akun dan transaksi miliknya.
- Petugas hanya dapat mengakses cabang yang ditugaskan, kecuali diberi cakupan lintas cabang.
- Perubahan kebijakan, penghapusan data, pembatalan transaksi, dan koreksi denda harus memiliki alasan.
- Data anak dan data kontak wali dilindungi dengan akses terbatas.
- Super Admin tidak boleh membaca data transaksi tenant tanpa dasar tugas dan pencatatan audit.

## 5. Kebutuhan fungsional

### 5.1 Autentikasi dan akun

| ID | Kebutuhan | Prioritas |
|---|---|---|
| AUT-01 | Pengguna dapat login menggunakan email/ID anggota/username sesuai konfigurasi | P0 |
| AUT-02 | Sistem menyediakan logout dan pengelolaan sesi | P0 |
| AUT-03 | Reset kata sandi melalui prosedur terverifikasi | P0 |
| AUT-04 | Admin dapat mengaktifkan, menonaktifkan, dan mengunci akun | P0 |
| AUT-05 | Hak akses diperiksa pada setiap endpoint di server | P0 |
| AUT-06 | MFA untuk akun dengan hak istimewa | P1 |
| AUT-07 | Akun anggota dapat dihubungkan dengan identitas siswa/mahasiswa/pegawai bila integrasi disetujui | P2 |

### 5.2 Pengaturan institusi dan cabang

| ID | Kebutuhan | Prioritas |
|---|---|---|
| INS-01 | Admin mengatur nama, alamat, logo, kontak, zona waktu, dan jenis institusi | P0 |
| INS-02 | Institusi dapat memiliki beberapa cabang | P1 |
| INS-03 | Setiap petugas dapat ditugaskan ke satu atau beberapa cabang | P1 |
| INS-04 | Jam layanan dan hari libur dapat dikonfigurasi | P1 |
| INS-05 | Pengaturan tenant tidak dapat dibaca atau diubah tenant lain | P0 |

### 5.3 Keanggotaan

| ID | Kebutuhan | Prioritas |
|---|---|---|
| ANG-01 | Petugas membuat, memperbarui, mengaktifkan, dan menonaktifkan anggota | P0 |
| ANG-02 | Data anggota mencakup nomor anggota, nama, tipe, status, tanggal daftar, dan masa berlaku bila digunakan | P0 |
| ANG-03 | Data tambahan seperti kelas, tingkat, program studi, unit, atau alamat bersifat opsional sesuai tipe institusi | P0 |
| ANG-04 | Sistem mendukung wali/penanggung jawab untuk anggota anak bila diperlukan | P1 |
| ANG-05 | Sistem mencegah nomor anggota ganda dalam satu institusi | P0 |
| ANG-06 | Anggota dapat melihat status pinjaman dan riwayatnya sendiri | P0 |
| ANG-07 | Kartu anggota dapat dicetak atau ditampilkan dalam bentuk digital | P1 |
| ANG-08 | Perpanjangan masa keanggotaan mengikuti kebijakan institusi | P1 |

Data pribadi dikumpulkan seminimal mungkin. NIK, agama, informasi kesehatan, dan data sensitif lain tidak menjadi kolom wajib sistem.

### 5.4 Katalog bibliografi

| ID | Kebutuhan | Prioritas |
|---|---|---|
| KAT-01 | Petugas membuat, mengubah, dan menonaktifkan rekaman bibliografi | P0 |
| KAT-02 | Metadata memuat judul, pengarang, penerbit, tahun, edisi, bahasa, ISBN/ISSN bila tersedia, deskripsi, dan subjek | P0 |
| KAT-03 | Mendukung lebih dari satu pengarang, subjek, dan penerbit terkait bila diperlukan | P1 |
| KAT-04 | ISBN dapat digunakan untuk membantu mendeteksi duplikasi, tetapi tidak diwajibkan untuk koleksi tanpa ISBN | P0 |
| KAT-05 | Kategori dan klasifikasi dapat disesuaikan institusi | P0 |
| KAT-06 | Sampul buku dapat diunggah dengan validasi tipe dan ukuran | P1 |
| KAT-07 | Rekaman bibliografi dapat memiliki banyak eksemplar fisik | P0 |
| KAT-08 | Perubahan metadata tidak menghapus riwayat sirkulasi eksemplar | P0 |

### 5.5 Inventaris dan eksemplar

Satu judul bibliografi dapat mempunyai banyak eksemplar. Setiap eksemplar memiliki barcode/nomor inventaris dan status sendiri.

| ID | Kebutuhan | Prioritas |
|---|---|---|
| INV-01 | Petugas menambah eksemplar dengan nomor inventaris unik | P0 |
| INV-02 | Eksemplar terhubung ke rekaman bibliografi, cabang, rak, dan lokasi | P0 |
| INV-03 | Status eksemplar: TERSEDIA, DIPINJAM, Dipesan/DIRESERVASI, REFERENSI, RUSAK, HILANG, DIPROSES, DIHAPUS | P0 |
| INV-04 | Perubahan status dicatat dalam riwayat inventaris | P0 |
| INV-05 | Petugas dapat mencetak label barcode/QR | P1 |
| INV-06 | Stock opname dapat membandingkan data sistem dengan hasil pemeriksaan | P1 |
| INV-07 | Penyiangan/penghapusan koleksi memerlukan alasan dan persetujuan sesuai kebijakan | P1 |
| INV-08 | Transfer eksemplar antar cabang memiliki status dan bukti serah terima | P1 |

### 5.6 OPAC dan pencarian

| ID | Kebutuhan | Prioritas |
|---|---|---|
| OPAC-01 | Pengunjung dapat mencari judul, pengarang, ISBN, subjek, kategori, dan kata kunci | P0 |
| OPAC-02 | Hasil menampilkan metadata ringkas, lokasi, dan ketersediaan | P0 |
| OPAC-03 | Filter berdasarkan kategori, tahun, bahasa, cabang, dan tipe media | P1 |
| OPAC-04 | Hasil pencarian tidak menampilkan data pribadi peminjam | P0 |
| OPAC-05 | Katalog dapat dibuka tanpa login bila diatur publik | P0 |
| OPAC-06 | Sistem menampilkan pesan bila tidak ada hasil dan memberi saran kata kunci | P1 |

### 5.7 Peminjaman

```mermaid
stateDiagram-v2
    [*] --> DIAJUKAN
    DIAJUKAN --> DIPINJAM: petugas menyelesaikan checkout
    DIAJUKAN --> DIBATALKAN: dibatalkan
    DIPINJAM --> DIKEMBALIKAN: pengembalian diterima
    DIPINJAM --> TERLAMBAT: melewati jatuh tempo
    TERLAMBAT --> DIKEMBALIKAN: pengembalian diterima
    DIPINJAM --> HILANG: dinyatakan hilang sesuai prosedur
    TERLAMBAT --> HILANG: dinyatakan hilang sesuai prosedur
```

| ID | Kebutuhan | Prioritas |
|---|---|---|
| PIN-01 | Petugas memilih anggota dan eksemplar yang tersedia | P0 |
| PIN-02 | Sistem memeriksa status anggota, batas pinjaman, blokir, dan kebijakan yang berlaku | P0 |
| PIN-03 | Sistem menentukan tanggal jatuh tempo berdasarkan kebijakan | P0 |
| PIN-04 | Satu eksemplar tidak boleh dipinjam oleh dua transaksi aktif | P0 |
| PIN-05 | Checkout mencatat petugas, cabang, waktu, anggota, dan eksemplar | P0 |
| PIN-06 | Petugas dapat membatalkan transaksi yang belum selesai dengan alasan | P0 |
| PIN-07 | Transaksi kelompok/kelas dapat dibantu petugas, tetapi setiap eksemplar tetap terhubung ke anggota yang bertanggung jawab | P1 |
| PIN-08 | Self-checkout hanya aktif jika disetujui institusi dan memiliki pengamanan yang sesuai | P2 |

### 5.8 Pengembalian dan perpanjangan

| ID | Kebutuhan | Prioritas |
|---|---|---|
| KEM-01 | Petugas memproses pengembalian melalui barcode/nomor inventaris atau pencarian transaksi | P0 |
| KEM-02 | Sistem mencatat tanggal dan petugas penerima | P0 |
| KEM-03 | Sistem menghitung keterlambatan berdasarkan kalender operasional dan kebijakan | P0 |
| KEM-04 | Petugas dapat mencatat kondisi buku saat kembali | P0 |
| KEM-05 | Perpanjangan hanya diizinkan jika memenuhi kebijakan dan tidak ada reservasi yang menghalangi | P1 |
| KEM-06 | Koreksi pengembalian memerlukan alasan dan audit log | P0 |
| KEM-07 | Pengembalian sebagian untuk transaksi multi-eksemplar didukung | P1 |

### 5.9 Reservasi

| ID | Kebutuhan | Prioritas |
|---|---|---|
| RSV-01 | Anggota dapat mengajukan reservasi atas judul yang memenuhi syarat | P1 |
| RSV-02 | Sistem membuat antrean berdasarkan waktu pengajuan atau aturan yang dikonfigurasi | P1 |
| RSV-03 | Petugas dapat menandai eksemplar siap diambil dan menetapkan batas pengambilan | P1 |
| RSV-04 | Reservasi kedaluwarsa otomatis setelah batas waktu sesuai kebijakan | P1 |
| RSV-05 | Anggota dapat membatalkan reservasi sendiri sebelum diproses | P1 |

### 5.10 Denda dan biaya

Denda tidak wajib bagi semua perpustakaan. Modul ini dapat dinonaktifkan.

| ID | Kebutuhan | Prioritas |
|---|---|---|
| DEN-01 | Admin mengatur tarif, masa tenggang, batas maksimum, dan pengecualian | P1 |
| DEN-02 | Sistem menghitung nominal berdasarkan kebijakan yang berlaku pada transaksi | P1 |
| DEN-03 | Petugas mencatat pembayaran atau pembebasan denda sesuai kewenangan | P1 |
| DEN-04 | Koreksi dan pembebasan memerlukan alasan serta audit | P1 |
| DEN-05 | Laporan denda tidak dianggap sebagai modul akuntansi | P1 |

### 5.11 Pengadaan dan pengolahan koleksi

| ID | Kebutuhan | Prioritas |
|---|---|---|
| PENG-01 | Petugas mencatat usulan kebutuhan koleksi | P1 |
| PENG-02 | Petugas mencatat sumber koleksi: pembelian, hibah, tukar, atau sumber lain | P1 |
| PENG-03 | Penerimaan dapat mencatat pemasok/donatur, tanggal, jumlah, dan dokumen pendukung | P1 |
| PENG-04 | Koleksi yang diterima diproses sebelum tersedia untuk dipinjam | P1 |
| PENG-05 | Sistem mencatat keputusan penerimaan/penolakan hibah | P2 |

### 5.12 Notifikasi

| ID | Kebutuhan | Prioritas |
|---|---|---|
| NOT-01 | Notifikasi jatuh tempo dan keterlambatan | P1 |
| NOT-02 | Notifikasi reservasi siap diambil atau kedaluwarsa | P1 |
| NOT-03 | Kanal notifikasi dapat berupa in-app dan email; kanal lain memerlukan integrasi terpisah | P1 |
| NOT-04 | Notifikasi tidak memuat data pribadi yang tidak perlu | P0 |

### 5.13 Laporan dan dashboard

| ID | Laporan | Isi |
|---|---|---|
| LAP-01 | Ringkasan koleksi | Jumlah judul, eksemplar, kategori, dan status |
| LAP-02 | Sirkulasi | Pinjaman, pengembalian, keterlambatan, perpanjangan |
| LAP-03 | Anggota | Anggota aktif/nonaktif dan statistik tipe anggota |
| LAP-04 | Koleksi populer | Judul dengan jumlah peminjaman tertinggi dalam periode |
| LAP-05 | Koleksi tidak aktif | Eksemplar tanpa transaksi dalam periode yang dipilih |
| LAP-06 | Inventaris | Rusak, hilang, diproses, dan hasil stock opname |
| LAP-07 | Denda | Denda tercatat, dibayar, dibebaskan bila modul aktif |
| LAP-08 | Aktivitas petugas | Ringkasan transaksi per petugas/cabang |
| LAP-09 | Pengadaan | Koleksi diterima berdasarkan sumber dan periode |

Semua laporan mendukung filter tanggal, cabang, kategori, dan tipe anggota bila relevan. Ekspor mengikuti hak akses dan dicatat dalam audit.

## 6. Kebijakan sirkulasi dan aturan bisnis

### 6.1 Kebijakan yang dapat dikonfigurasi

| Parameter | Contoh nilai awal | Catatan |
|---|---|---|
| Jumlah maksimal pinjaman | 3–5 eksemplar | [Usulan], berbeda menurut tipe anggota |
| Lama pinjam | 7–14 hari | [Usulan], dapat berbeda per kategori |
| Maksimal perpanjangan | 1 kali | [Usulan] |
| Masa tenggang | 0 hari | [Konfigurasi] |
| Denda harian | Nonaktif | [Konfigurasi], tidak semua institusi menerapkan |
| Reservasi | Aktif/nonaktif | [Konfigurasi] |
| Koleksi referensi | Tidak dapat dipinjam | [Konfigurasi] |
| Batas reservasi | 1–3 judul | [Usulan] |
| Hari operasional | Kalender cabang | [Konfigurasi] |

Angka contoh bukan aturan nasional dan tidak boleh diberlakukan tanpa persetujuan pengelola.

### 6.2 Aturan inti

1. Anggota harus berstatus aktif untuk meminjam, kecuali kebijakan khusus mengizinkan.
2. Eksemplar hanya dapat memiliki satu pinjaman aktif.
3. Eksemplar berstatus referensi, rusak, hilang, atau diproses tidak dapat dipinjam.
4. Batas dan masa pinjam ditentukan oleh kebijakan yang cocok dengan institusi, cabang, tipe anggota, dan kategori koleksi.
5. Perubahan kebijakan hanya memengaruhi transaksi baru, kecuali ada prosedur migrasi yang disetujui.
6. Tanggal jatuh tempo dihitung dengan zona waktu institusi dan kalender layanan.
7. Semua transaksi memiliki identitas unik dan tidak boleh dihapus secara fisik setelah selesai.
8. Koreksi dilakukan melalui pembatalan/koreksi tercatat, bukan mengubah sejarah tanpa jejak.

### 6.3 Prioritas pemilihan kebijakan

Sistem memilih kebijakan paling spesifik yang cocok: (1) cabang + tipe anggota + kategori koleksi, (2) tipe anggota + kategori koleksi, (3) tipe anggota, lalu (4) kebijakan institusi umum. Jika tidak ada kebijakan yang cocok, transaksi ditolak dengan pesan konfigurasi belum tersedia; sistem tidak menebak nilai.

## 7. Model data

### 7.1 Entitas utama

| Entitas | Fungsi |
|---|---|
| `tenant` | Institusi pemilik data |
| `branch` | Cabang perpustakaan |
| `user` | Akun login |
| `role` / `user_role` | Peran dan penugasan |
| `member` | Data anggota |
| `member_type` | Tipe anggota |
| `guardian_contact` | Kontak wali opsional untuk anggota anak |
| `bibliographic_record` | Metadata judul/bahan pustaka |
| `creator` | Pengarang, editor, ilustrator, penerjemah, dan peran lain |
| `subject` | Subjek/topik |
| `category` | Kategori koleksi |
| `item_copy` | Eksemplar fisik/digital yang dikelola |
| `shelf_location` | Lokasi/rak |
| `loan` | Header transaksi peminjaman |
| `loan_item` | Eksemplar dalam transaksi |
| `renewal` | Riwayat perpanjangan |
| `reservation` | Antrean reservasi |
| `fine` | Catatan denda bila aktif |
| `payment_record` | Catatan pembayaran denda bila aktif |
| `acquisition` | Pengadaan/penerimaan |
| `inventory_check` | Stock opname |
| `policy` | Kebijakan sirkulasi berversi |
| `notification` | Notifikasi |
| `audit_log` | Jejak tindakan penting |

### 7.2 Relasi

```mermaid
erDiagram
    TENANT ||--o{ BRANCH : memiliki
    TENANT ||--o{ MEMBER : mendaftarkan
    TENANT ||--o{ BIBLIOGRAPHIC_RECORD : mengelola
    TENANT ||--o{ USER : memiliki
    BIBLIOGRAPHIC_RECORD ||--o{ ITEM_COPY : mempunyai
    BRANCH ||--o{ ITEM_COPY : menyimpan
    MEMBER ||--o{ LOAN : melakukan
    LOAN ||--|{ LOAN_ITEM : berisi
    ITEM_COPY ||--o{ LOAN_ITEM : dipinjam
    MEMBER ||--o{ RESERVATION : membuat
    BIBLIOGRAPHIC_RECORD ||--o{ RESERVATION : dipesan
    TENANT ||--o{ POLICY : menetapkan
```

### 7.3 Contoh struktur dokumen

Contoh konseptual koleksi `item_copy`:

```json
{
  "_id": "copy_001",
  "tenantId": "tenant_001",
  "bibliographicRecordId": "bib_001",
  "branchId": "branch_001",
  "inventoryCode": "LIB-2026-0001",
  "barcode": "899000000001",
  "shelfLocationId": "shelf_01",
  "status": "TERSEDIA",
  "condition": "BAIK",
  "acquiredAt": "2026-01-10",
  "createdAt": "2026-01-10T08:00:00Z",
  "updatedAt": "2026-01-10T08:00:00Z"
}
```

Contoh hanya untuk menjelaskan struktur; ID dan data produksi dibuat oleh aplikasi.

### 7.4 Indeks dan integritas

- Unik: `(tenantId, inventoryCode)`.
- Unik bersyarat: `(tenantId, memberNumber)` untuk anggota yang belum diarsipkan sesuai aturan.
- Indeks pencarian: judul, pengarang, ISBN, subjek, dan kata kunci.
- Indeks transaksi: `(tenantId, memberId, status, dueAt)`.
- Indeks eksemplar: `(tenantId, itemCopyId, activeLoanFlag)` dengan mekanisme yang menjamin satu pinjaman aktif.
- Semua relasi memvalidasi `tenantId` agar data lintas institusi tidak tercampur.

### 7.5 Retensi dan penghapusan

Data transaksi disimpan sesuai kebijakan retensi institusi dan kewajiban yang berlaku. Penghapusan akun tidak otomatis menghapus transaksi historis yang perlu dipertahankan; identitas dapat dianonimkan bila dasar dan prosedurnya disetujui. Retensi final harus diputuskan pemilik data dan penanggung jawab privasi.

## 8. Arsitektur aplikasi

```mermaid
flowchart TB
    B[Browser / perangkat petugas] -->|HTTPS| RP[Reverse proxy]
    RP --> WEB[Web app Next.js]
    WEB --> API[Application services / API]
    API --> DB[(Database)]
    API --> FS[Object storage: sampul dan dokumen]
    API --> MSG[Email / notifikasi opsional]
    DB --> BK[Backup terenkripsi]
    API --> OBS[Log, metrics, monitoring]
```

### 8.1 Keputusan arsitektur

1. Aplikasi modular monolith untuk tahap awal; microservices tidak diperlukan untuk cakupan pertama.
2. API dan aturan bisnis berada di server.
3. Database menyimpan tenant, katalog, eksemplar, anggota, dan transaksi.
4. Berkas sampul/dokumen disimpan pada object storage, bukan sebagai blob besar di dokumen utama.
5. Integrasi eksternal dilakukan melalui adapter agar kegagalan layanan eksternal tidak merusak transaksi inti.
6. Transaksi sirkulasi memakai transaksi database atau conditional update untuk mencegah double-loan.
7. Pencarian dapat dimulai dari indeks database; mesin pencari terpisah baru ditambahkan bila volume dan kebutuhan relevan.

### 8.2 Stack teknologi yang disarankan

| Lapisan | Teknologi usulan | Catatan |
|---|---|---|
| Frontend | Next.js, React, TypeScript | Web responsif |
| Backend | Route handlers / service layer TypeScript | Validasi dan otorisasi server |
| Database | MongoDB replica set atau PostgreSQL | Pilih satu setelah validasi kebutuhan transaksi dan kemampuan tim |
| Validasi | Zod atau pustaka setara | Validasi input di server |
| UI | Komponen aksesibel dan design system sederhana | Konsisten lintas peran |
| Penyimpanan file | Object storage kompatibel S3 | Sampul dan dokumen |
| Pengujian | Vitest/Jest, Playwright | Unit, integrasi, E2E |
| Deployment | Docker dan reverse proxy | Lingkungan terpisah |
| Monitoring | Structured logs, metrics, alert | Hindari data pribadi dalam log |

**Keputusan database:** bila tim ingin mempertahankan teknologi awal MTS SIAKAD, MongoDB dapat dipakai dengan transaksi dan indeks yang tepat. PostgreSQL juga layak, khususnya bila relasi katalog dan transaksi menjadi dominan. Jangan menjalankan dua database utama pada versi pertama.

## 9. API

Base path: `/api/v1`. Format request/response JSON. Semua endpoint privat memerlukan sesi/token yang sah dan otorisasi server.

| Metode | Endpoint | Fungsi | Peran |
|---|---|---|---|
| POST | `/auth/login` | Login | Semua pengguna |
| POST | `/auth/logout` | Logout | Pengguna login |
| GET | `/me` | Profil pengguna aktif | Pengguna login |
| GET/POST | `/members` | Daftar/tambah anggota | Petugas/Admin |
| GET/PATCH | `/members/{id}` | Detail/perbarui anggota | Sesuai cakupan |
| GET/POST | `/catalog` | Cari/tambah bibliografi | Publik untuk GET; petugas untuk POST |
| GET/PATCH | `/catalog/{id}` | Detail/ubah bibliografi | Publik terbatas; petugas |
| GET/POST | `/copies` | Daftar/tambah eksemplar | Petugas |
| PATCH | `/copies/{id}` | Ubah lokasi/status sesuai aturan | Petugas |
| POST | `/loans/checkout` | Proses peminjaman | Petugas |
| POST | `/loans/{id}/return` | Proses pengembalian | Petugas |
| POST | `/loans/{id}/renew` | Perpanjangan | Petugas/anggota jika diaktifkan |
| GET | `/members/me/loans` | Riwayat pinjaman sendiri | Anggota |
| GET/POST | `/reservations` | Lihat/buat reservasi | Anggota/Petugas |
| POST | `/imports/preview` | Pratinjau impor | Admin/Petugas berwenang |
| POST | `/imports/commit` | Terapkan impor | Admin |
| GET | `/reports/{type}` | Laporan | Sesuai hak akses |
| GET | `/audit-logs` | Audit | Kepala/Admin/Auditor |

### 9.1 Format respons

Respons sukses mengembalikan `data` dan metadata seperlunya. Respons gagal memiliki kode yang stabil, pesan yang dapat dipahami, dan `requestId`. Jangan mengembalikan stack trace atau detail database ke pengguna.

Kode status umum:
- `400` input tidak valid;
- `401` belum login;
- `403` tidak memiliki izin untuk tindakan;
- `404` data tidak ditemukan atau tidak berada dalam cakupan pengguna;
- `409` konflik status/transaksi;
- `422` aturan bisnis tidak terpenuhi;
- `429` terlalu banyak permintaan;
- `500` kesalahan internal.

## 10. Keamanan, privasi, dan audit

### 10.1 Kontrol keamanan

- HTTPS wajib pada lingkungan produksi.
- Kata sandi disimpan dengan algoritma hashing yang sesuai (Argon2id atau bcrypt dengan parameter kuat).
- Cookie sesi memakai `HttpOnly`, `Secure`, dan `SameSite` yang sesuai.
- Proteksi CSRF untuk operasi berbasis cookie.
- Pembatasan percobaan login dan rate limiting.
- Validasi skema input; input pengguna tidak boleh diteruskan langsung sebagai filter database.
- Otorisasi berbasis peran, tenant, cabang, dan kepemilikan data.
- Rahasia disimpan di secret manager/environment aman, tidak di repository.
- Backup terenkripsi dan akses backup dibatasi.
- Audit untuk login penting, perubahan hak akses, perubahan kebijakan, transaksi sirkulasi, ekspor, dan penghapusan/arsip.
- Pengujian keamanan sebelum produksi dan setelah perubahan berisiko.

### 10.2 Privasi anggota

- Kumpulkan data seperlunya untuk layanan perpustakaan.
- Jangan tampilkan nama peminjam pada katalog publik.
- Riwayat bacaan/peminjaman anggota diperlakukan sebagai informasi privat.
- Data anak memerlukan perlindungan tambahan; akses wali hanya sesuai kebijakan dan dasar yang sah.
- Ekspor data anggota dibatasi dan dicatat.
- Kebijakan privasi harus menjelaskan tujuan, dasar pemrosesan, masa simpan, hak anggota, dan kontak pengelola.

### 10.3 Audit log

Setiap log minimal memuat:
`eventId`, `tenantId`, `actorUserId`, `action`, `entityType`, `entityId`, `timestamp`, `result`, `reason` bila diperlukan, dan metadata teknis yang tidak berlebihan.

Audit log bersifat append-only untuk akun aplikasi. Pengguna biasa tidak dapat mengubah atau menghapusnya.

## 11. Kebutuhan nonfungsional

| ID | Aspek | Target awal |
|---|---|---|
| NF-01 | Respons | p95 pencarian katalog ≤ 2 detik pada beban uji yang disepakati [Usulan] |
| NF-02 | Respons transaksi | p95 checkout/return ≤ 2 detik pada beban uji [Usulan] |
| NF-03 | Ketersediaan | Target awal 99,5% per bulan, tidak termasuk pemeliharaan terjadwal [Usulan] |
| NF-04 | RPO | Maksimal 24 jam; target lebih ketat dapat dipilih |
| NF-05 | RTO | Maksimal 4 jam [Usulan] |
| NF-06 | Perangkat | Mendukung layar mulai 360 px |
| NF-07 | Browser | Dua versi mayor terbaru browser utama |
| NF-08 | Aksesibilitas | Target WCAG 2.2 AA untuk alur utama [Usulan] |
| NF-09 | Bahasa | Bahasa Indonesia; struktur siap untuk bahasa lain |
| NF-10 | Skalabilitas | Dapat menambah cabang dan volume koleksi tanpa memisahkan tenant |
| NF-11 | Backup | Otomatis, terenkripsi, dan diuji pemulihannya |
| NF-12 | Observabilitas | Log terstruktur, metrik, dan alert untuk error penting |

Target harus diuji pada perangkat, jaringan, dan volume data yang mewakili institusi.

## 12. Antarmuka dan pengalaman pengguna

### 12.1 Halaman publik

- Beranda perpustakaan.
- Pencarian katalog/OPAC.
- Detail buku dan ketersediaan per cabang.
- Informasi jam layanan, aturan, dan kontak.

### 12.2 Portal anggota

- Ringkasan pinjaman aktif dan jatuh tempo.
- Riwayat peminjaman pribadi.
- Reservasi dan status antrean.
- Profil dan status keanggotaan.
- Notifikasi.

### 12.3 Panel petugas

- Dashboard sirkulasi.
- Checkout dan pengembalian cepat.
- Pencarian anggota dan koleksi.
- Pengelolaan katalog dan eksemplar.
- Inventaris dan stock opname.
- Laporan sesuai kewenangan.

### 12.4 Panel admin/kepala

- Pengaturan institusi/cabang.
- Akun dan hak akses.
- Kebijakan sirkulasi.
- Laporan dan statistik.
- Audit log.
- Pengaturan integrasi.

Antarmuka harus memakai istilah yang dapat disesuaikan. Contohnya, istilah “siswa”, “mahasiswa”, “warga”, atau “anggota” mengikuti jenis institusi, sementara struktur data inti tetap konsisten.

## 13. Impor, migrasi, dan data awal

### 13.1 Sumber data

- Spreadsheet katalog.
- Data anggota dari sekolah/kampus/organisasi bila tersedia dan diizinkan.
- Daftar inventaris fisik.
- Catatan transaksi aktif yang masih relevan.

### 13.2 Alur migrasi

1. Inventarisasi sumber dan pemilik data.
2. Petakan kolom ke skema SIMPUS.
3. Bersihkan duplikasi, format tanggal, dan kode.
4. Buat pratinjau dan laporan kesalahan.
5. Jalankan migrasi uji pada salinan data.
6. Rekonsiliasi jumlah judul, eksemplar, anggota, dan pinjaman aktif.
7. Dapatkan persetujuan pemilik data.
8. Jalankan migrasi produksi dan verifikasi.
9. Simpan rencana rollback.

### 13.3 Data contoh

Pengembangan awal wajib menggunakan data sintetis. Contoh dapat mencakup beberapa tipe anggota, kategori buku, cabang, eksemplar, dan transaksi. Jangan memasukkan data pribadi siswa/mahasiswa/anggota nyata ke lingkungan pengembangan.

## 14. Pengujian dan kriteria penerimaan

### 14.1 Jenis pengujian

- Unit test aturan kebijakan, tanggal jatuh tempo, dan perhitungan denda.
- Integration test database, transaksi, indeks, dan API.
- End-to-end test login, katalog, checkout, return, reservasi.
- Security test otorisasi tenant/cabang, sesi, input, dan ekspor.
- Performance test pencarian dan sirkulasi.
- Accessibility test alur utama.
- UAT dengan pustakawan dan perwakilan anggota.

### 14.2 Skenario penerimaan P0

1. Pengunjung dapat mencari koleksi publik tanpa melihat data pribadi anggota.
2. Petugas dapat menambahkan judul bibliografi dan beberapa eksemplar.
3. Nomor inventaris duplikat ditolak dalam institusi yang sama.
4. Anggota aktif dapat meminjam eksemplar tersedia sesuai kebijakan.
5. Anggota nonaktif atau melewati batas pinjaman ditolak dengan pesan yang jelas.
6. Eksemplar yang sedang dipinjam tidak dapat dipinjam oleh transaksi lain.
7. Pengembalian mengubah status eksemplar menjadi tersedia atau status kondisi yang sesuai.
8. Riwayat transaksi tetap tersedia setelah pengembalian.
9. Anggota hanya dapat melihat riwayat miliknya.
10. Petugas cabang A tidak dapat mengubah transaksi cabang B tanpa izin.
11. Laporan sesuai dengan data transaksi uji.
12. Audit log merekam perubahan kebijakan dan transaksi penting.

### 14.3 Kriteria rilis

Rilis tidak boleh dilakukan jika ada:
- kebocoran data lintas tenant;
- kemampuan meminjam satu eksemplar secara bersamaan;
- akses anggota terhadap riwayat anggota lain;
- kegagalan backup/pemulihan;
- kerentanan kritis yang belum ditangani;
- ketidaksesuaian rekonsiliasi data migrasi.

## 15. Implementasi dan tata kelola proyek

### 15.1 Paket pekerjaan

| Paket | Pekerjaan | Hasil |
|---|---|---|
| WP-01 Discovery | Wawancara, observasi, aturan perpustakaan | Proses bisnis dan kebutuhan disetujui |
| WP-02 UX & arsitektur | Wireframe, model data, keputusan teknologi | Desain dan ADR |
| WP-03 Fondasi | Repository, autentikasi, tenant, database | Aplikasi dasar |
| WP-04 Katalog & inventaris | Bibliografi, eksemplar, OPAC | Katalog berfungsi |
| WP-05 Keanggotaan | Anggota, tipe, kartu | Modul anggota |
| WP-06 Sirkulasi | Pinjam, kembali, perpanjang | Transaksi inti |
| WP-07 Layanan lanjutan | Reservasi, denda, notifikasi | Modul P1 |
| WP-08 Pelaporan | Dashboard dan ekspor | Laporan |
| WP-09 Keamanan & QA | Audit, uji, backup | Hasil pengujian |
| WP-10 Pilot & rollout | Pelatihan, migrasi, evaluasi | Sistem operasional |

### 15.2 Peran tim proyek

| Peran | Tanggung jawab |
|---|---|
| Sponsor/pemilik institusi | Anggaran dan keputusan utama |
| Product Owner | Prioritas fitur dan penerimaan hasil |
| Kepala perpustakaan | Validasi proses layanan dan kebijakan |
| Pustakawan perwakilan | UAT dan masukan operasional |
| Technical Lead | Arsitektur dan standar teknis |
| Backend/Full-stack Engineer | API, aturan bisnis, database |
| Frontend Engineer | UI dan aksesibilitas |
| QA Engineer | Rencana dan pelaksanaan pengujian |
| Security/Privacy Officer | Keamanan dan privasi |
| DevOps | Deployment, backup, monitoring |
| Data Migration Lead | Pemetaan dan rekonsiliasi |

### 15.3 Change control

Perubahan ruang lingkup setelah persetujuan baseline harus memiliki change request yang mencakup alasan, manfaat, dampak biaya/waktu, risiko keamanan/privasi, ketergantungan, dan persetujuan Product Owner serta sponsor. Perubahan kebijakan sirkulasi disetujui pengelola perpustakaan.

## 16. Operasional, backup, dan pemulihan

- Pisahkan lingkungan development, staging, dan production.
- Gunakan akun database dengan hak minimum.
- Jalankan backup otomatis dan enkripsi.
- Uji pemulihan secara berkala, bukan hanya memeriksa bahwa file backup ada.
- Pantau error API, kegagalan transaksi, kapasitas database, dan status backup.
- Sediakan prosedur gangguan: pencatatan manual sementara, nomor transaksi sementara, rekonsiliasi setelah sistem pulih, dan pemberitahuan kepada pengguna.
- Hindari menghapus transaksi yang sudah selesai; koreksi dilakukan dengan transaksi penyesuaian yang tercatat.

## 17. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Data katalog duplikat | Pencarian dan laporan tidak akurat | Aturan deduplikasi, validasi ISBN, review petugas |
| Barcode tidak terbaca | Checkout lambat | Pencarian manual dan pencetakan ulang label |
| Kebijakan berbeda antar institusi | Salah menghitung jatuh tempo/denda | Kebijakan berversi dan konfigurasi per tenant |
| Data anggota bocor | Pelanggaran privasi | RBAC, tenant isolation, audit, uji keamanan |
| Double-loan | Konflik inventaris | Transaksi database dan conditional update |
| Migrasi tidak akurat | Stok/riwayat salah | Dry run dan rekonsiliasi |
| Koneksi internet terputus | Layanan terganggu | Prosedur manual sementara dan pemulihan |
| Ketergantungan penyedia notifikasi | Pesan gagal terkirim | Retry, antrean, dan kanal alternatif |
| Petugas belum terbiasa | Adopsi rendah | Pelatihan, panduan, pilot bertahap |

## 18. Keputusan terbuka

| ID | Keputusan | Rekomendasi awal | Pemilik |
|---|---|---|---|
| DEC-01 | Satu institusi atau layanan SaaS multi-tenant | Rancang multi-tenant; rollout dapat satu institusi dahulu | Sponsor/IT |
| DEC-02 | Database utama | Pilih MongoDB atau PostgreSQL setelah proof of concept | Technical Lead |
| DEC-03 | Jenis perpustakaan pilot | Pilih satu perpustakaan representatif, tetapi jangan mengunci desain hanya untuk jenis itu | Sponsor |
| DEC-04 | Cabang | P0 satu cabang; P1 multi-cabang | Kepala perpustakaan |
| DEC-05 | Tipe anggota | Definisikan per institusi | Kepala perpustakaan |
| DEC-06 | Batas pinjam dan masa pinjam | Konfigurasi per tipe anggota/kategori | Kepala perpustakaan |
| DEC-07 | Denda | Nonaktif secara default sampai kebijakan disahkan | Sponsor |
| DEC-08 | Reservasi | P1, aturan antrean dikonfirmasi | Kepala perpustakaan |
| DEC-09 | Barcode/QR/RFID | Barcode/QR sebagai opsi awal; RFID P2 | IT |
| DEC-10 | Klasifikasi koleksi | Mendukung skema yang dipilih institusi | Pustakawan |
| DEC-11 | Integrasi data sekolah/kampus | Tidak di P0; API disiapkan | IT |
| DEC-12 | Notifikasi | In-app P1; email sesuai kesiapan | IT |
| DEC-13 | Retensi transaksi | Tetapkan melalui kebijakan dan ketentuan yang berlaku | Pemilik data |
| DEC-14 | Hosting dan lokasi data | Evaluasi keamanan, biaya, dan kewajiban | IT/Pengadaan |
| DEC-15 | SLA layanan | Tetapkan jam dukungan dan target ketersediaan | Sponsor |
| DEC-16 | Akses wali anggota anak | Tentukan dasar, ruang lingkup, dan persetujuan | Institusi/Privacy Officer |

## 19. Glosarium

| Istilah | Arti |
|---|---|
| Bibliografi | Rekaman deskriptif suatu judul/bahan pustaka |
| Eksemplar | Satu unit fisik/digital yang dapat dikelola secara terpisah |
| OPAC | Online Public Access Catalog, katalog yang dapat ditelusuri pengguna |
| Sirkulasi | Proses peminjaman, pengembalian, dan perpanjangan |
| Reservasi | Permintaan antrean untuk memperoleh koleksi |
| Stock opname | Pemeriksaan fisik dan pencocokan inventaris |
| Tenant | Ruang data satu institusi dalam aplikasi multi-institusi |
| Cabang | Lokasi layanan di bawah satu institusi |
| RBAC | Pengaturan akses berdasarkan peran |
| Audit log | Catatan aktivitas penting yang dapat ditelusuri |

## 20. Kesimpulan

SIMPUS dirancang sebagai sistem manajemen perpustakaan umum yang dapat diterapkan pada perpustakaan SD, SMP, SMA/SMK, madrasah, perguruan tinggi, perpustakaan umum, dan perpustakaan khusus. Perbedaan operasional ditangani melalui konfigurasi institusi, tipe anggota, cabang, kategori koleksi, serta kebijakan sirkulasi. Fondasi inti tetap sama: katalog, inventaris, keanggotaan, sirkulasi, pencarian, pelaporan, keamanan, dan audit.

Sebelum implementasi produksi, institusi pilot harus menyetujui kebijakan sirkulasi, struktur anggota, klasifikasi koleksi, retensi data, serta keputusan teknologi yang tercantum pada Bab 18. Dokumen ini menjadi baseline awal dan harus diperbarui berdasarkan hasil discovery serta UAT.
