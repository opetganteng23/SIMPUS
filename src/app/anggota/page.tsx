import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, LogoutButton } from "@/components/action-form";
import { PublicShell } from "@/components/public-shell";
import { Badge, Card, Field, flat, Input, PageHead, Pager, pageNum, Table, type SP } from "@/components/ui";
import { fmtDate, fmtDay } from "@/lib/labels";
import { myLoans } from "@/lib/services/circulation";
import { getTenant } from "@/lib/services/common";
import { getMember } from "@/lib/services/members";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "Akun saya" };
export default async function MemberPortal({ searchParams }: { searchParams: SP }) {
  const actor = await requireMember();
  const q = await flat(searchParams);
  const [tenant, { member, type }, active, history] = await Promise.all([getTenant(actor.tenantId), getMember(actor, actor.memberId!), myLoans(actor, { active: true }), myLoans(actor, { active: false, page: pageNum(q.page) })]);
  const tz = tenant.timezone;
  return (
    <PublicShell tenant={tenant} user={actor}>
      <PageHead title={`Halo, ${member.name}`} sub={`${member.memberNumber}, ${type?.name ?? "-"}`}><Link className="btn btn-plain" href="/ganti-sandi">Ganti kata sandi</Link><LogoutButton /></PageHead>
      <h2 className="mb-3 text-lg font-bold">Sedang dipinjam</h2>
      <Table caption="Pinjaman aktif" head={["Judul", "Jatuh tempo", "Status", "Perpanjangan", ""]} empty="Anda tidak sedang meminjam buku.">
        {active.rows.map((r) => (
          <tr key={r.id}>
            <td><Link className="link" href={`/p/${tenant.slug}/katalog/${r.bibId}`}>{r.title}</Link></td><td className="whitespace-nowrap">{fmtDate(r.dueAt, tz)}</td><td><Badge v={r.status} /></td><td>{r.renewals} dari {r.maxRenewals}</td>
            <td>{tenant.memberSelfRenew && r.status === "DIPINJAM" && r.renewals < r.maxRenewals && <ActionForm className="space-y-2" plain action={`/api/v1/loans/${r.loanId}/renew`} fixed={{ itemIds: [r.id] }} submit="Perpanjang" success="Diperpanjang." />}</td>
          </tr>
        ))}
      </Table>
      <h2 className="mb-3 mt-8 text-lg font-bold">Riwayat</h2>
      <Table caption="Riwayat pinjaman" head={["Judul", "Dipinjam", "Dikembalikan", "Status"]} empty="Belum ada riwayat peminjaman.">
        {history.rows.map((r) => <tr key={r.id}><td>{r.title}</td><td className="whitespace-nowrap">{fmtDate(r.checkedOutAt, tz)}</td><td className="whitespace-nowrap">{fmtDate(r.returnedAt, tz)}</td><td><Badge v={r.status} /></td></tr>)}
      </Table>
      <Pager base="/anggota" params={{}} {...history} />
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Card title="Keanggotaan"><dl className="space-y-2 text-sm"><div className="flex gap-3"><dt className="w-28 text-soft">Status</dt><dd><Badge v={member.status} /></dd></div><div className="flex gap-3"><dt className="w-28 text-soft">Terdaftar</dt><dd>{fmtDay(member.joinedAt)}</dd></div><div className="flex gap-3"><dt className="w-28 text-soft">Berlaku sampai</dt><dd>{member.validUntil ? fmtDay(member.validUntil) : "Tanpa batas"}</dd></div></dl></Card>
        <Card title="Kontak saya"><ActionForm method="PATCH" action="/api/v1/me" submit="Simpan"><Field label="Email"><Input name="email" type="email" defaultValue={member.email ?? ""} /></Field><Field label="Telepon"><Input name="phone" type="tel" defaultValue={member.phone ?? ""} /></Field></ActionForm></Card>
      </div>
    </PublicShell>
  );
}
