import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { MemberFields } from "@/components/member-fields";
import { Badge, Card, Details, Field, flat, Input, PageHead, Pager, pageNum, Select, Table, type SP } from "@/components/ui";
import { fmtDate, fmtDay, fmtTime } from "@/lib/labels";
import { can } from "@/lib/rbac";
import { getMasters } from "@/lib/services/admin";
import { listLoanItems } from "@/lib/services/circulation";
import { getTenant } from "@/lib/services/common";
import { getMember } from "@/lib/services/members";
import { requireStaff } from "@/lib/session";

export default async function MemberDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const actor = await requireStaff("member:read");
  const { id } = await params;
  const q = await flat(searchParams);
  const { member: m, type, account } = await getMember(actor, id).catch(() => notFound());
  const [t, masters, loans] = await Promise.all([getTenant(actor.tenantId), getMasters(actor.tenantId), listLoanItems(actor, { memberId: id, page: pageNum(q.page) })]);
  const acc = `/api/v1/members/${id}/account`;
  return (
    <>
      <PageHead title={m.name} sub={`${m.memberNumber}, ${type?.name ?? "-"}, terdaftar ${fmtDay(m.joinedAt)}`}><Badge v={m.status} /></PageHead>
      {m.statusReason && <p className="mb-4 rounded-md bg-warn-tint px-3 py-2 text-sm text-warn">{m.statusReason}</p>}
      <h2 className="mb-3 text-lg font-bold">Pinjaman</h2>
      <Table caption="Pinjaman anggota" head={["Nomor", "Judul", "Dipinjam", "Jatuh tempo", "Status"]} empty="Belum ada pinjaman di cabang Anda.">
        {loans.rows.map((x) => <tr key={x.id}><td className="whitespace-nowrap"><Link className="link" href={`/panel/pinjaman/${x.loanId}`}>{x.loanNumber}</Link></td><td>{x.title}</td><td className="whitespace-nowrap">{fmtDate(x.checkedOutAt, t.timezone)}</td><td className="whitespace-nowrap">{fmtDate(x.dueAt, t.timezone)}</td><td><Badge v={x.status} /></td></tr>)}
      </Table>
      <Pager base={`/panel/anggota/${id}`} params={{}} {...loans} />
      {can(actor, "member:write") && (
        <div className="mt-6 space-y-4">
          <Details title="Ubah data"><ActionForm method="PATCH" action={`/api/v1/members/${id}`} submit="Simpan perubahan"><MemberFields types={masters.memberTypes.filter((x) => x.active || x._id === m.memberTypeId)} value={m} /></ActionForm></Details>
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Status keanggotaan"><ActionForm method="PATCH" action={`/api/v1/members/${id}`} submit="Ubah status"><Field label="Status"><Select name="status" defaultValue={m.status} options={[["AKTIF", "Aktif"], ["NONAKTIF", "Nonaktif"], ["DIBLOKIR", "Diblokir"]]} /></Field><Field label="Alasan" hint="Wajib untuk nonaktif atau blokir"><Input name="reason" maxLength={500} /></Field></ActionForm></Card>
            <Card title="Akun masuk">
              {!account ? (
                <><p className="mb-4 text-sm text-soft">Belum ada akun. Akun dipakai untuk melihat pinjaman sendiri.</p><ActionForm action={acc} fixed={{ action: "create" }} submit="Buat akun" success="Akun dibuat." reveal={[["username", "Nama pengguna"], ["temporaryPassword", "Kata sandi sementara"]]} /></>
              ) : (
                <><p className="mb-4 text-sm">Nama pengguna <b>{account.username}</b> <Badge v={account.status} /></p>
                  <div className="space-y-4"><ActionForm action={acc} fixed={{ action: "reset" }} plain submit="Terbitkan kode reset" confirm="Sudah memeriksa identitas pemilik akun?" success="Kode reset berlaku 30 menit." reveal={[["code", "Kode reset"]]} />
                    <ActionForm action={acc} fixed={{ action: account.status === "AKTIF" ? "lock" : "unlock" }} plain submit={account.status === "AKTIF" ? "Kunci akun" : "Buka kunci akun"} success="Status akun diubah." /></div></>
              )}
            </Card>
          </div>
          <p className="text-xs text-soft">Terakhir diubah {fmtTime(m.updatedAt, t.timezone)}</p>
        </div>
      )}
    </>
  );
}
