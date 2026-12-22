import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell, SearchBox } from "@/components/public-shell";
import { flat, Pager, pageNum, Select, type SP } from "@/components/ui";
import { publicTenant } from "@/lib/public";
import { getMasters } from "@/lib/services/admin";
import { searchCatalog } from "@/lib/services/catalog";

export const metadata: Metadata = { title: "Katalog" };
export default async function Catalog({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { tenant, user } = await publicTenant((await params).slug, true);
  const q = await flat(searchParams);
  const [m, r] = await Promise.all([getMasters(tenant._id), searchCatalog(tenant._id, { q: q.q?.slice(0, 200), categoryId: q.categoryId, branchId: q.branchId, page: pageNum(q.page) })]);
  return (
    <PublicShell tenant={tenant} user={user}>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Katalog</h1>
      <SearchBox slug={tenant.slug} q={q.q} />
      <form className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        {q.q && <input type="hidden" name="q" value={q.q} />}
        <div className="w-44"><Select name="categoryId" aria-label="Kategori" empty="Semua kategori" defaultValue={q.categoryId} options={m.categories.map((c) => [c._id, c.name])} /></div>
        {m.branches.length > 1 && <div className="w-44"><Select name="branchId" aria-label="Cabang" empty="Semua cabang" defaultValue={q.branchId} options={m.branches.map((b) => [b._id, b.name])} /></div>}
        <button className="btn btn-plain">Terapkan</button>
      </form>
      {r.rows.length ? (
        <ul className="mt-6 divide-y divide-line rounded-lg border border-line bg-white">
          {r.rows.map((b) => (
            <li key={b.id} className="flex items-start justify-between gap-4 px-4 py-4">
              <div className="min-w-0">
                <Link className="link text-base" href={`/p/${tenant.slug}/katalog/${b.id}`}>{b.title}</Link>
                <p className="text-sm">{b.creators.map((c) => c.name).join(", ") || "Pengarang tidak dicatat"}</p>
                <p className="text-sm text-soft">{[b.publisher, b.year, b.category].filter(Boolean).join(", ")}</p>
              </div>
              <p className={`shrink-0 text-right text-sm font-semibold ${b.available ? "text-brand" : "text-soft"}`}>{b.available ? `${b.available} tersedia` : b.total ? "Tidak tersedia" : "Belum ada eksemplar"}<span className="block font-normal text-soft">dari {b.total} eksemplar</span></p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6 rounded-lg border border-dashed border-line bg-white p-8 text-center text-sm">
          <p className="font-semibold">Tidak ada koleksi yang cocok{q.q ? ` dengan “${q.q}”` : ""}.</p>
          <p className="mt-1 text-soft">Coba kata yang lebih pendek, nama pengarang saja, atau hapus filter.</p>
        </div>
      )}
      <Pager base={`/p/${tenant.slug}/katalog`} params={{ q: q.q, categoryId: q.categoryId, branchId: q.branchId }} {...r} />
    </PublicShell>
  );
}
