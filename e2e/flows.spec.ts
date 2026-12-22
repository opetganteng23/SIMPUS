import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "simpus-dev-2026"; // sama dengan DEV_PASSWORD di scripts/seed.ts
const year = new Date().getFullYear();
async function login(page: Page, user: string, password = PASSWORD) {
  await page.goto("/login?i=umum-contoh");
  await page.getByLabel("Nama pengguna, email, atau nomor anggota").fill(user);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

test("pengunjung mencari katalog tanpa login dan tanpa data peminjam", async ({ page }) => {
  await page.goto("/p/umum-contoh");
  await page.getByLabel("Cari katalog").fill("raka kota");
  await page.getByRole("button", { name: "Cari" }).click();
  await page.getByRole("link", { name: "Kota yang Lupa Tidur" }).click();
  await expect(page.getByRole("heading", { name: "Ketersediaan" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("AGT-");
  await page.goto("/p/umum-contoh/katalog?q=tidakadabukuini");
  await expect(page.getByText("Tidak ada koleksi yang cocok")).toBeVisible();
});

test("petugas menambah judul, meminjamkan, lalu menerima kembali", async ({ page }) => {
  await login(page, "petugas");
  await page.goto("/panel/katalog/baru");
  await page.getByLabel("Judul", { exact: true }).fill("Buku Uji Otomatis");
  await page.getByLabel("Pengarang").fill("Penulis Uji; Rina (penerjemah)");
  await page.getByRole("button", { name: "Simpan judul" }).click();
  await expect(page.getByRole("heading", { name: "Buku Uji Otomatis" })).toBeVisible();
  await page.getByText("Tambah eksemplar", { exact: true }).first().click();
  await page.getByLabel("Kode inventaris").fill("UJI-1");
  await page.getByRole("button", { name: "Tambah eksemplar" }).click();
  await expect(page.getByRole("link", { name: "UJI-1" })).toBeVisible();
  await page.getByRole("button", { name: "Tambah eksemplar" }).click();
  await expect(page.getByText("sudah dipakai di institusi ini")).toBeVisible();

  await page.goto("/panel/sirkulasi");
  await page.getByLabel("Nomor atau nama anggota").fill("Eka Contoh");
  await page.getByRole("button", { name: "Cari" }).click();
  await page.getByLabel(/^Buku dipinjam/).fill("UJI-1");
  await page.getByRole("button", { name: "Tambah", exact: true }).click();
  await page.getByRole("button", { name: "Pinjamkan 1" }).click();
  await expect(page.getByText("Peminjaman Eka Contoh selesai")).toBeVisible();
  await page.getByLabel(/^Buku kembali/).fill("UJI-1");
  await page.getByRole("button", { name: "Terima pengembalian" }).click();
  await expect(page.getByText("diterima dari Eka Contoh, tepat waktu")).toBeVisible();
  await page.getByRole("link", { name: /Lihat transaksi/ }).click();
  await expect(page.getByText("Dikembalikan").first()).toBeVisible();
});

test("anggota melihat pinjamannya sendiri dan tidak dapat membuka panel", async ({ page }) => {
  await login(page, `AGT-${year}-0001`);
  await expect(page.getByRole("heading", { name: "Halo, Ayu Contoh" })).toBeVisible();
  await page.goto("/panel/anggota");
  await expect(page).toHaveURL(/\/anggota$/);
  await expect(page.getByRole("heading", { name: "Halo, Ayu Contoh" })).toBeVisible();
  const r = await page.request.get("/api/v1/members");
  expect(r.status()).toBe(403);
});

test("admin menyimpan pengaturan dan kebijakan; perubahan masuk audit", async ({ page }) => {
  await login(page, "admin");
  for (const p of ["", "/pinjaman", "/anggota", "/katalog", "/eksemplar", "/laporan", "/laporan?jenis=koleksi", "/laporan?jenis=petugas", "/kebijakan", "/akun", "/pengaturan", "/audit"]) {
    const res = await page.goto(`/panel${p}`);
    expect(res!.status(), p).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Halaman gagal dimuat");
  }
  await page.goto("/panel/pengaturan");
  await page.getByLabel("Sebutan anggota").fill("Warga");
  await page.getByRole("button", { name: "Simpan pengaturan" }).click();
  await expect(page.getByText("Tersimpan.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Warga" })).toBeVisible();
  await page.getByText(/^Cabang \(/).click();
  await page.getByRole("list").getByText("Cabang Timur", { exact: true }).click();
  await page.getByLabel("Sabtu").locator("visible=true").first().check();
  await page.getByRole("button", { name: "Simpan", exact: true }).locator("visible=true").first().click();
  await expect(page.getByText("Tersimpan.").locator("visible=true").last()).toBeVisible();

  await page.goto("/panel/kebijakan");
  await page.getByLabel("Maksimal pinjaman").fill("4");
  await page.getByLabel("Lama pinjam (hari)").fill("10");
  await page.getByLabel("Maksimal perpanjangan").fill("2");
  await page.getByLabel("Alasan perubahan").fill("hasil rapat uji");
  await page.getByRole("button", { name: "Simpan kebijakan" }).click();
  await expect(page.getByRole("cell", { name: "10 hari" })).toBeVisible();
  await page.goto("/panel/audit");
  await expect(page.getByRole("cell", { name: "Ubah kebijakan" }).first()).toBeVisible();
  const csv = await page.request.get("/api/v1/reports/koleksi?format=csv");
  expect(await csv.text()).toContain("Kategori,Judul");
});

test("akun baru wajib mengganti sandi sementara; petugas Timur dibatasi cabangnya", async ({ page, browser }) => {
  await login(page, "admin");
  await page.goto("/panel/akun");
  await page.getByText("Tambah akun").click();
  await page.getByLabel("Nama lengkap").first().fill("Petugas Baru");
  await page.getByLabel("Nama pengguna").fill("baru");
  await page.getByLabel("Pustakawan").first().check();
  await page.getByLabel("Cabang Timur").first().check();
  await page.getByRole("button", { name: "Buat akun" }).click();
  const temp = (await page.locator("dd.font-mono").nth(1).textContent())!;
  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await login(p2, "baru", temp);
  await expect(p2).toHaveURL(/ganti-sandi/);
  expect((await p2.request.get("/api/v1/members")).status()).toBe(403);
  await p2.getByLabel("Kata sandi saat ini").fill(temp);
  await p2.getByLabel("Kata sandi baru").fill("sandi-baru-uji-1");
  await p2.getByRole("button", { name: "Ganti kata sandi" }).click();
  await expect(p2.getByText("Kata sandi sudah diganti")).toBeVisible();
  await login(p2, "baru", "sandi-baru-uji-1");
  const loans = await (await p2.request.get("/api/v1/loans")).json();
  expect(loans.data.total).toBe(0);
  await ctx.close();
});

test("CSRF, login salah, dan header keamanan", async ({ request }) => {
  const evil = await request.post("/api/v1/auth/login", { headers: { origin: "https://jahat.contoh" }, data: { identifier: "a", password: "b" } });
  expect(evil.status()).toBe(403);
  const bad = await request.post("/api/v1/auth/login", { data: { tenant: "umum-contoh", identifier: { $ne: null }, password: "x" } });
  expect(bad.status()).toBe(400);
  const no = await request.get("/api/v1/audit-logs");
  expect(no.status()).toBe(401);
  expect(no.headers()["x-frame-options"]).toBe("DENY");
});

test("tidak ada gulir menyamping pada layar 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await login(page, "admin");
  for (const p of ["/p/umum-contoh", "/p/umum-contoh/katalog", "/panel", "/panel/sirkulasi", "/panel/anggota", "/panel/laporan", "/panel/kebijakan", "/panel/akun", "/panel/pengaturan"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(360);
  }
});
