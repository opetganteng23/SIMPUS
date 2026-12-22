import Link from "next/link";
import { Badge, flat, Input, PageHead, Pager, pageNum, Select, Table, type SP } from "@/components/ui";
import { label } from "@/lib/labels";
import { getMasters } from "@/lib/services/admin";
import { listCopies } from "@/lib/services/catalog";
import { requireStaff } from "@/lib/session";
import { COPY_STATUSES } from "@/lib/types";

export default async function Copies({ searchParams }: { searchParams: SP }) {
  const actor = await requireStaff("copy:read");
  const q = await flat(searchParams);
  const m = await getMasters(actor.tenantId);
  const branches = m.branches.filter((b) => actor.branchIds === null || actor.branchIds.includes(b._id));
  const branchId = branches.find((b) => b._id === q.branchId)?._id;
  const r = await listCopies(actor, { code: q.code, status: q.status, branchId, page: pageNum(q.page) });
  return (
    <>
      <PageHead title="Eksemplar" sub="Tambah eksemplar baru dari halaman judulnya di Katalog." />
      <form className="mb-4 flex flex-wrap gap-2">
        <div className="min-w-48 flex-1"><Input type="search" name="code" defaultValue={q.code} aria-label="Kode inventaris atau barcode" placeholder="Kode inventaris atau barcode" /></div>
        <div className="w-40"><Select name="status" aria-label="Status" empty="Semua status" defaultValue={q.status} options={COPY_STATUSES.map((s) => [s, label(s)])} /></div>
        {branches.length > 1 && <div className="w-40"><Select name="branchId" aria-label="Cabang" empty="Semua cabang" defaultValue={branchId} options={branches.map((b) => [b._id, b.name])} /></div>}
        <button className="btn btn-plain">Cari</button>
      </form>
      <Table caption="Daftar eksemplar" head={["Kode", "Judul", "Cabang", "Kondisi", "Status"]} empty="Tidak ada eksemplar yang cocok.">
        {r.rows.map((c) => <tr key={c._id}><td className="whitespace-nowrap"><Link className="link" href={`/panel/eksemplar/${c._id}`}>{c.inventoryCode}</Link></td><td>{c.title}</td><td>{m.branches.find((b) => b._id === c.branchId)?.name}</td><td>{label(c.condition)}</td><td><Badge v={c.status} /></td></tr>)}
      </Table>
      <Pager base="/panel/eksemplar" params={{ code: q.code, status: q.status, branchId }} {...r} />
    </>
  );
}
