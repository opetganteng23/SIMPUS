import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { BibFields } from "@/components/bib-fields";
import { Badge, Details, Field, Input, PageHead, Pager, Select, Table, flat, pageNum, type SP } from "@/components/ui";
import { label } from "@/lib/labels";
import { can } from "@/lib/rbac";
import { getMasters } from "@/lib/services/admin";
import { getCatalogDetail, listCopies } from "@/lib/services/catalog";
import { requireStaff } from "@/lib/session";

export default async function BibDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const actor = await requireStaff("copy:read");
  const { id } = await params;
  const q = await flat(searchParams);
  const { bib, category } = await getCatalogDetail(actor.tenantId, id, { includeInactive: true }).catch(() => notFound());
  const [m, copies] = await Promise.all([getMasters(actor.tenantId), listCopies(actor, { bibId: id, page: pageNum(q.page) })]);
  const name = (list: { _id: string; name: string }[], x: string | null) => list.find((i) => i._id === x)?.name ?? "-";
  const branches = m.branches.filter((b) => b.active && (actor.branchIds === null || actor.branchIds.includes(b._id)));
  const shelves = m.shelves.filter((s) => s.active && branches.some((b) => b._id === s.branchId));
  return (
    <>
      <PageHead title={bib.title} sub={[bib.creators.map((c) => c.name).join(", "), category, bib.isbn && `ISBN ${bib.isbn}`].filter(Boolean).join(", ")}><Badge v={bib.active ? "AKTIF" : "NONAKTIF"} /></PageHead>
      <h2 className="mb-3 text-lg font-bold">Eksemplar</h2>
      <Table caption="Eksemplar judul ini" head={["Kode inventaris", "Cabang", "Rak", "Kondisi", "Status"]} empty="Belum ada eksemplar di cabang Anda. Tambahkan agar judul ini dapat dipinjam.">
        {copies.rows.map((c) => <tr key={c._id}><td><Link className="link" href={`/panel/eksemplar/${c._id}`}>{c.inventoryCode}</Link></td><td>{name(m.branches, c.branchId)}</td><td>{name(m.shelves, c.shelfId)}</td><td>{label(c.condition)}</td><td><Badge v={c.status} /></td></tr>)}
      </Table>
      <Pager base={`/panel/katalog/${id}`} params={{}} {...copies} />
      <div className="mt-6 space-y-4">
        {can(actor, "copy:write") && (
          <Details title="Tambah eksemplar">
            <ActionForm action="/api/v1/copies" fixed={{ bibId: id }} submit="Tambah eksemplar" success="Eksemplar ditambahkan.">
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                <Field label="Jumlah"><Input name="count" type="number" min={1} max={100} defaultValue={1} required /></Field>
                <Field label="Cabang"><Select name="branchId" options={branches.map((b) => [b._id, b.name])} /></Field>
                <Field label="Rak"><Select name="shelfId" empty="Belum ditentukan" options={shelves.map((s) => [s._id, branches.length > 1 ? `${s.name} (${name(branches, s.branchId)})` : s.name])} /></Field>
                <Field label="Kode inventaris" hint="Kosongkan agar dibuat otomatis"><Input name="inventoryCode" maxLength={60} /></Field>
                <Field label="Barcode" hint="Kosongkan bila sama dengan kode"><Input name="barcode" maxLength={60} /></Field>
                <Field label="Status awal"><Select name="status" options={[["TERSEDIA", "Tersedia"], ["REFERENSI", "Baca di tempat"], ["DIPROSES", "Diproses"]]} /></Field>
                <Field label="Tanggal diterima"><Input name="acquiredAt" type="date" /></Field>
                <Field label="Sumber"><Input name="source" maxLength={120} placeholder="Pembelian, hibah" /></Field>
              </div>
            </ActionForm>
          </Details>
        )}
        {can(actor, "catalog:write") && <>
          <Details title="Ubah data judul"><ActionForm method="PATCH" action={`/api/v1/catalog/${id}`} submit="Simpan perubahan"><BibFields categories={m.categories.filter((c) => c.active || c._id === bib.categoryId)} value={bib} /></ActionForm></Details>
          <ActionForm method="PATCH" action={`/api/v1/catalog/${id}`} fixed={{ active: !bib.active }} plain={!bib.active} danger={bib.active} submit={bib.active ? "Nonaktifkan judul" : "Aktifkan judul"} confirm={bib.active ? "Judul akan hilang dari katalog publik dan tidak dapat dipinjam. Lanjutkan?" : undefined} success="Status judul diubah." />
        </>}
      </div>
    </>
  );
}
