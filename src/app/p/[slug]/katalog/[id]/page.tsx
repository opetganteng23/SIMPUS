import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { Badge, Table } from "@/components/ui";
import { publicTenant } from "@/lib/public";
import { getCatalogDetail } from "@/lib/services/catalog";

export default async function CatalogDetail({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { tenant, user } = await publicTenant(slug, true);
  const d = await getCatalogDetail(tenant._id, id).catch(() => notFound());
  const b = d.bib;
  const facts: [string, string | number | null][] = [
    ["Penerbit", b.publisher], ["Tahun", b.year], ["Edisi", b.edition], ["Bahasa", b.language], ["ISBN", b.isbn], ["ISSN", b.issn], ["Kategori", d.category], ["Klasifikasi", b.classification], ["Media", b.mediaType], ["Subjek", b.subjects.join(", ")],
  ];
  return (
    <PublicShell tenant={tenant} user={user}>
      <p className="mb-4 text-sm"><Link className="link" href={`/p/${tenant.slug}/katalog`}>Kembali ke katalog</Link></p>
      <h1 className="text-2xl font-bold tracking-tight text-balance">{b.title}</h1>
      {b.subtitle && <p className="text-lg">{b.subtitle}</p>}
      <p className="mt-1 text-soft">{b.creators.map((c) => (c.role === "pengarang" ? c.name : `${c.name} (${c.role})`)).join(", ")}</p>
      {b.description && <p className="mt-4 max-w-2xl leading-relaxed">{b.description}</p>}
      <dl className="mt-6 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex gap-3"><dt className="w-24 shrink-0 text-soft">{k}</dt><dd>{v}</dd></div>)}</dl>
      <h2 className="mb-3 mt-8 text-lg font-bold">Ketersediaan</h2>
      <Table caption="Eksemplar" head={["Kode", "Cabang", "Rak", "Status"]} empty="Belum ada eksemplar untuk judul ini.">
        {d.copies.map((c) => <tr key={c.inventoryCode}><td>{c.inventoryCode}</td><td>{c.branch}</td><td>{c.shelf ?? "-"}</td><td><Badge v={c.status} /></td></tr>)}
      </Table>
    </PublicShell>
  );
}
