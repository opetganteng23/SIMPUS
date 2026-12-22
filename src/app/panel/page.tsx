import Link from "next/link";
import { Badge, flat, PageHead, Stat, Table, type SP } from "@/components/ui";
import { fmtDate } from "@/lib/labels";
import { can } from "@/lib/rbac";
import { listLoanItems } from "@/lib/services/circulation";
import { getTenant } from "@/lib/services/common";
import { dashboard } from "@/lib/services/reports";
import { requireStaff } from "@/lib/session";

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const actor = await requireStaff();
  const q = await flat(searchParams);
  const loans = can(actor, "loan:read");
  const [d, tenant, late] = await Promise.all([dashboard(actor), getTenant(actor.tenantId), loans ? listLoanItems(actor, { status: "TERLAMBAT", limit: 10 }) : null]);
  return (
    <>
      <PageHead title="Ringkasan">{can(actor, "loan:process") && <Link className="btn btn-primary" href="/panel/sirkulasi">Pinjam atau kembali</Link>}</PageHead>
      {q.akses && <p className="mb-4 rounded-md bg-warn-tint px-3 py-2 text-sm text-warn">Peran Anda tidak memiliki akses ke halaman tersebut.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Dipinjam hari ini" value={d.outToday} /><Stat label="Kembali hari ini" value={d.inToday} />
        <Stat label="Sedang dipinjam" value={d.active} href={loans ? "/panel/pinjaman?status=DIPINJAM" : undefined} /><Stat label="Terlambat" value={d.overdue} bad href={loans ? "/panel/pinjaman?status=TERLAMBAT" : undefined} />
        <Stat label="Judul" value={d.titles} /><Stat label="Eksemplar" value={d.copies} /><Stat label="Tersedia" value={d.available} /><Stat label={`${tenant.memberTerm} aktif`} value={d.members} />
      </div>
      {late && <>
        <h2 className="mb-3 mt-8 text-lg font-bold">Paling lama terlambat</h2>
        <Table caption="Pinjaman terlambat" head={["Judul", tenant.memberTerm, "Jatuh tempo", "Status"]} empty="Tidak ada pinjaman yang terlambat.">
          {late.rows.map((r) => <tr key={r.id}><td><Link className="link" href={`/panel/pinjaman/${r.loanId}`}>{r.title}</Link></td><td>{r.memberName}</td><td className="whitespace-nowrap">{fmtDate(r.dueAt, tenant.timezone)}</td><td><Badge v={r.status} /></td></tr>)}
        </Table>
      </>}
    </>
  );
}
