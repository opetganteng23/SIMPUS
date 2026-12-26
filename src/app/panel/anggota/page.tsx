import Link from "next/link";
import { MemberFields } from "@/components/member-fields";
import { ActionForm } from "@/components/action-form";
import { Badge, Details, flat, Input, PageHead, Pager, pageNum, Select, Table, type SP } from "@/components/ui";
import { fmtDay } from "@/lib/labels";
import { getMasters } from "@/lib/services/admin";
import { getTenant } from "@/lib/services/common";
import { listMembers } from "@/lib/services/members";
import { requireStaff } from "@/lib/session";

export default async function Members({ searchParams }: { searchParams: SP }) {
  const actor = await requireStaff("member:read");
  const q = await flat(searchParams);
  const [t, m, r] = await Promise.all([getTenant(actor.tenantId), getMasters(actor.tenantId), listMembers(actor, { q: q.q, status: q.status, typeId: q.typeId, page: pageNum(q.page) })]);
  const types = new Map(m.memberTypes.map((x) => [x._id, x.name]));
  return (
    <>
      <PageHead title={t.memberTerm} />
      <div className="mb-4"><Details title={`Tambah ${t.memberTerm.toLowerCase()}`}>
        {m.memberTypes.some((x) => x.active) ? <ActionForm action="/api/v1/members" submit="Simpan" redirectTo="/panel/anggota/{_id}"><MemberFields types={m.memberTypes.filter((x) => x.active)} create /></ActionForm> : <p className="text-sm">Tambahkan tipe anggota di <Link className="link" href="/panel/pengaturan">Pengaturan</Link> terlebih dahulu.</p>}
      </Details></div>
      <form className="mb-4 flex flex-wrap gap-2">
        <div className="min-w-48 flex-1"><Input type="search" name="q" defaultValue={q.q} aria-label="Cari nama atau nomor" placeholder="Nama atau nomor" /></div>
        <div className="w-40"><Select name="typeId" aria-label="Tipe" empty="Semua tipe" defaultValue={q.typeId} options={m.memberTypes.map((x) => [x._id, x.name])} /></div>
        <div className="w-40"><Select name="status" aria-label="Status" empty="Semua status" defaultValue={q.status} options={[["AKTIF", "Aktif"], ["NONAKTIF", "Nonaktif"], ["DIBLOKIR", "Diblokir"]]} /></div>
        <button className="btn btn-plain">Cari</button>
      </form>
      <Table caption="Daftar anggota" head={["Nomor", "Nama", "Tipe", "Keterangan", "Berlaku sampai", "Status"]} empty="Tidak ada data yang cocok.">
        {r.rows.map((x) => <tr key={x._id}><td className="whitespace-nowrap">{x.memberNumber}</td><td><Link className="link" href={`/panel/anggota/${x._id}`}>{x.name}</Link></td><td>{types.get(x.memberTypeId) ?? "-"}</td><td>{Object.entries(x.extra).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(", ") || "-"}</td><td>{x.validUntil ? fmtDay(x.validUntil) : "Tanpa batas"}</td><td><Badge v={x.status} /></td></tr>)}
      </Table>
      <Pager base="/panel/anggota" params={{ q: q.q, status: q.status, typeId: q.typeId }} {...r} />
    </>
  );
}
