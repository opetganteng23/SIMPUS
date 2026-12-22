import Link from "next/link";
import { Badge, flat, PageHead, Pager, pageNum, Select, Table, type SP } from "@/components/ui";
import { fmtDate, label } from "@/lib/labels";
import { listLoanItems } from "@/lib/services/circulation";
import { getTenant } from "@/lib/services/common";
import { requireStaff } from "@/lib/session";

const STATUSES = ["DIPINJAM", "TERLAMBAT", "DIAJUKAN", "DIKEMBALIKAN", "HILANG", "DIBATALKAN"];
export default async function Loans({ searchParams }: { searchParams: SP }) {
  const actor = await requireStaff("loan:read");
  const q = await flat(searchParams);
  const status = STATUSES.includes(q.status ?? "") ? q.status : undefined;
  const [t, r] = await Promise.all([getTenant(actor.tenantId), listLoanItems(actor, { status, page: pageNum(q.page) })]);
  return (
    <>
      <PageHead title="Transaksi" sub="Satu baris untuk setiap eksemplar." />
      <form className="mb-4 flex items-center gap-2"><div className="w-48"><Select name="status" aria-label="Status" empty="Semua status" defaultValue={status} options={STATUSES.map((s) => [s, label(s)])} /></div><button className="btn btn-plain">Terapkan</button></form>
      <Table caption="Daftar transaksi" head={["Nomor", "Judul", t.memberTerm, "Dipinjam", "Jatuh tempo", "Status"]} empty="Belum ada transaksi dengan status ini.">
        {r.rows.map((x) => <tr key={x.id}><td className="whitespace-nowrap"><Link className="link" href={`/panel/pinjaman/${x.loanId}`}>{x.loanNumber}</Link></td><td>{x.title} <span className="text-soft">{x.inventoryCode}</span></td><td>{x.memberName}</td><td className="whitespace-nowrap">{fmtDate(x.checkedOutAt, t.timezone)}</td><td className="whitespace-nowrap">{fmtDate(x.dueAt, t.timezone)}</td><td><Badge v={x.status} /></td></tr>)}
      </Table>
      <Pager base="/panel/pinjaman" params={{ status }} {...r} />
    </>
  );
}
