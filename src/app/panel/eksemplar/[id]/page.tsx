import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Badge, Card, Field, Input, PageHead, Select, Table } from "@/components/ui";
import { fmtTime, label } from "@/lib/labels";
import { can } from "@/lib/rbac";
import { getMasters } from "@/lib/services/admin";
import { getCopy } from "@/lib/services/catalog";
import { getTenant } from "@/lib/services/common";
import { requireStaff } from "@/lib/session";
import { CONDITIONS } from "@/lib/types";

const ACTIONS: Record<string, string> = { PENDAFTARAN: "Didaftarkan", PEMINJAMAN: "Dipinjamkan", PENGAJUAN: "Ditahan untuk pengajuan", PEMBATALAN: "Pengajuan dibatalkan", PENGEMBALIAN: "Dikembalikan", KOREKSI_PENGEMBALIAN: "Pengembalian dikoreksi", DINYATAKAN_HILANG: "Dinyatakan hilang", UBAH_STATUS: "Status diubah" };
export default async function CopyDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff("copy:read");
  const { id } = await params;
  const { copy, bib, events } = await getCopy(actor, id).catch(() => notFound());
  const [m, t] = await Promise.all([getMasters(actor.tenantId), getTenant(actor.tenantId)]);
  const onLoan = copy.status === "DIPINJAM" || copy.status === "DIRESERVASI";
  const targets = ["TERSEDIA", "REFERENSI", "DIPROSES", "RUSAK", "HILANG", ...(can(actor, "copy:dispose") ? ["DIHAPUS"] : [])].filter((s) => s !== copy.status);
  return (
    <>
      <PageHead title={copy.inventoryCode} sub={<Link className="link" href={`/panel/katalog/${bib._id}`}>{bib.title}</Link>}><Badge v={copy.status} /></PageHead>
      {can(actor, "copy:write") && (
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          <Card title="Data eksemplar"><ActionForm method="PATCH" action={`/api/v1/copies/${id}`} submit="Simpan">
            <Field label="Rak"><Select name="shelfId" empty="Belum ditentukan" defaultValue={copy.shelfId ?? ""} options={m.shelves.filter((s) => s.branchId === copy.branchId).map((s) => [s._id, s.name])} /></Field>
            <Field label="Barcode"><Input name="barcode" required maxLength={60} defaultValue={copy.barcode} /></Field>
            <Field label="Kondisi"><Select name="condition" defaultValue={copy.condition} options={CONDITIONS.map((c) => [c, label(c)])} /></Field>
          </ActionForm></Card>
          <Card title="Ubah status">{onLoan ? <p className="text-sm text-soft">Status eksemplar yang sedang dipinjam berubah lewat pengembalian atau dari halaman transaksinya.</p> : (
            <ActionForm method="PATCH" action={`/api/v1/copies/${id}`} submit="Ubah status"><Field label="Status baru"><Select name="status" options={targets.map((s) => [s, label(s)])} /></Field><Field label="Alasan"><Input name="reason" minLength={5} maxLength={500} required /></Field></ActionForm>
          )}</Card>
        </div>
      )}
      <h2 className="mb-3 text-lg font-bold">Riwayat eksemplar</h2>
      <Table caption="Riwayat eksemplar" head={["Waktu", "Kejadian", "Status", "Alasan", "Petugas"]} empty="Belum ada riwayat.">
        {events.map((e) => <tr key={e._id}><td className="whitespace-nowrap">{fmtTime(e.at, t.timezone)}</td><td>{ACTIONS[e.action] ?? e.action}</td><td><Badge v={e.to} /></td><td>{e.reason ?? "-"}</td><td>{e.actorName}</td></tr>)}
      </Table>
    </>
  );
}
