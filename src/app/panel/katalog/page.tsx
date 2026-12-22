import Link from "next/link";
import { Badge, flat, Input, PageHead, Pager, pageNum, Select, Table, type SP } from "@/components/ui";
import { can } from "@/lib/rbac";
import { getMasters } from "@/lib/services/admin";
import { searchCatalog } from "@/lib/services/catalog";
import { requireStaff } from "@/lib/session";

export default async function StaffCatalog({ searchParams }: { searchParams: SP }) {
  const actor = await requireStaff("copy:read");
  const q = await flat(searchParams);
  const [m, r] = await Promise.all([getMasters(actor.tenantId), searchCatalog(actor.tenantId, { q: q.q?.slice(0, 200), categoryId: q.categoryId, page: pageNum(q.page) }, { includeInactive: true })]);
  return (
    <>
      <PageHead title="Katalog">{can(actor, "catalog:write") && <Link className="btn btn-primary" href="/panel/katalog/baru">Tambah judul</Link>}</PageHead>
      <form className="mb-4 flex flex-wrap gap-2">
        <div className="min-w-48 flex-1"><Input type="search" name="q" defaultValue={q.q} aria-label="Cari judul" placeholder="Judul, pengarang, subjek, atau ISBN" /></div>
        <div className="w-44"><Select name="categoryId" aria-label="Kategori" empty="Semua kategori" defaultValue={q.categoryId} options={m.categories.map((c) => [c._id, c.name])} /></div>
        <button className="btn btn-plain">Cari</button>
      </form>
      <Table caption="Daftar judul" head={["Judul", "Pengarang", "Kategori", "Tahun", "Tersedia"]} empty="Tidak ada judul yang cocok.">
        {r.rows.map((b) => <tr key={b.id}><td><Link className="link" href={`/panel/katalog/${b.id}`}>{b.title}</Link> {!b.active && <Badge v="NONAKTIF" />}</td><td>{b.creators.map((c) => c.name).join(", ") || "-"}</td><td>{b.category}</td><td>{b.year ?? "-"}</td><td className="whitespace-nowrap">{b.available} dari {b.total}</td></tr>)}
      </Table>
      <Pager base="/panel/katalog" params={{ q: q.q, categoryId: q.categoryId }} {...r} />
    </>
  );
}
