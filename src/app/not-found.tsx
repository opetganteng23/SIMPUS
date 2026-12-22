import Link from "next/link";
export default function NotFound() {
  return <main id="isi" className="mx-auto max-w-lg px-4 py-20"><h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1><p className="mt-2 text-soft">Alamat ini salah, atau datanya di luar akses Anda.</p><p className="mt-6"><Link className="link" href="/">Ke beranda</Link></p></main>;
}
