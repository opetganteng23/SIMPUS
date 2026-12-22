import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Badge, Card, Field, Input, PageHead, Select } from "@/components/ui";
import { fmtDate, fmtTime, label } from "@/lib/labels";
import { can } from "@/lib/rbac";
import { getLoan } from "@/lib/services/circulation";
import { getTenant } from "@/lib/services/common";
import { requireStaff } from "@/lib/session";

export default async function LoanDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff("loan:read");
  const { id } = await params;
  const [d, t] = await Promise.all([getLoan(actor, id).catch(() => notFound()), getTenant(actor.tenantId)]);
  const { loan, member, items } = d;
  const process = can(actor, "loan:process");
  const url = `/api/v1/loans/${id}`;
  const active = items.filter((i) => i.status === "DIPINJAM" || i.status === "TERLAMBAT");
  return (
    <>
      <PageHead title={`Transaksi ${loan.number}`} sub={`${d.branch.name}, ${fmtTime(loan.checkedOutAt ?? loan.createdAt, t.timezone)}, oleh ${d.staffName}`}><Badge v={loan.status} /></PageHead>
      <Card className="mb-4"><p className="text-sm">{t.memberTerm}: {can(actor, "member:read") ? <Link className="link" href={`/panel/anggota/${member._id}`}>{member.name}</Link> : <b>{member.name}</b>} <span className="text-soft">{member.memberNumber}</span></p>{loan.cancelReason && <p className="mt-2 text-sm">Dibatalkan: {loan.cancelReason}</p>}</Card>
      {process && loan.status === "DIAJUKAN" && (
        <Card title="Pengajuan ini belum selesai" className="mb-4"><div className="grid gap-6 md:grid-cols-2">
          <ActionForm action={`${url}/complete`} submit="Selesaikan peminjaman" success="Peminjaman selesai." />
          <ActionForm action={`${url}/cancel`} submit="Batalkan pengajuan" danger success="Pengajuan dibatalkan."><Field label="Alasan pembatalan"><Input name="reason" minLength={5} required /></Field></ActionForm>
        </div></Card>
      )}
      <div className="space-y-4">
        {items.map((i) => (
          <Card key={i.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="font-bold">{i.title}</p><p className="text-sm text-soft">{i.inventoryCode}</p></div><Badge v={i.status} />
            </div>
            <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <div><dt className="text-soft">Jatuh tempo</dt><dd>{fmtDate(i.dueAt, t.timezone)}</dd></div><div><dt className="text-soft">Perpanjangan</dt><dd>{i.renewals} dari {i.maxRenewals}</dd></div>
              {i.returnedAt && <><div><dt className="text-soft">Dikembalikan</dt><dd>{fmtTime(i.returnedAt, t.timezone)}</dd></div><div><dt className="text-soft">Kondisi</dt><dd>{label(i.returnCondition ?? "-")}</dd></div><div><dt className="text-soft">Terlambat</dt><dd>{i.lateDays} hari layanan</dd></div></>}
            </dl>
            {process && active.includes(i) && (
              <div className="mt-4 grid gap-6 border-t border-line pt-4 md:grid-cols-3">
                <ActionForm action={`${url}/return`} fixed={{ code: i.inventoryCode }} submit="Terima pengembalian" success="Buku diterima."><Field label="Kondisi saat kembali"><Select name="condition" options={[["BAIK", "Baik"], ["RUSAK_RINGAN", "Rusak ringan"], ["RUSAK_BERAT", "Rusak berat"]]} /></Field></ActionForm>
                <ActionForm action={`${url}/renew`} fixed={{ itemIds: [i.id] }} submit="Perpanjang" plain success="Diperpanjang." />
                <ActionForm action={`${url}/lost`} fixed={{ itemId: i.id }} submit="Nyatakan hilang" danger confirm={`Nyatakan ${i.inventoryCode} hilang?`} success="Eksemplar dicatat hilang."><Field label="Alasan"><Input name="reason" minLength={5} required /></Field></ActionForm>
              </div>
            )}
            {process && i.status === "DIKEMBALIKAN" && (
              <details className="mt-4 border-t border-line pt-3 text-sm"><summary className="font-semibold">Koreksi pengembalian</summary>
                <div className="mt-3 max-w-md"><p className="mb-3 text-soft">Pinjaman aktif kembali dengan jatuh tempo semula. Alasan tercatat di audit log.</p><ActionForm action={`${url}/correct-return`} fixed={{ itemId: i.id }} submit="Batalkan pengembalian" danger success="Pengembalian dikoreksi."><Field label="Alasan koreksi"><Input name="reason" minLength={5} required /></Field></ActionForm></div>
              </details>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
