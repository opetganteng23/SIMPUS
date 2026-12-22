import Link from "next/link";
import { redirect } from "next/navigation";
import { cols } from "@/lib/db";
import { label } from "@/lib/labels";

export const dynamic = "force-dynamic";
export default async function Home() {
  const tenants = await (await cols()).tenants.find({ active: true }).sort({ name: 1 }).toArray();
  if (tenants.length === 1) redirect(`/p/${tenants[0].slug}`);
  return (
    <main id="isi" className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">SIMPUS</h1>
      <p className="mt-2 text-soft">Pilih perpustakaan untuk membuka katalognya.</p>
      <ul className="mt-8 divide-y divide-line rounded-lg border border-line bg-white">
        {tenants.map((t) => <li key={t._id}><Link className="flex items-center justify-between gap-4 px-4 py-4 hover:bg-brand-tint" href={`/p/${t.slug}`}><b>{t.name}</b><span className="text-sm text-soft">{label(t.type)}</span></Link></li>)}
      </ul>
      {!tenants.length && <p className="mt-4 text-sm text-soft">Belum ada institusi terdaftar.</p>}
      <p className="mt-6 text-sm"><Link className="link" href="/login">Masuk</Link></p>
    </main>
  );
}
