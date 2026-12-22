import { Badge, flat, PageHead, Pager, pageNum, Table, type SP } from "@/components/ui";
import { fmtTime } from "@/lib/labels";
import { listAudit } from "@/lib/services/admin";
import { getTenant } from "@/lib/services/common";
import { requireStaff } from "@/lib/session";

const words = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replaceAll("_", " ");
export default async function Audit({ searchParams }: { searchParams: SP }) {
  const actor = await requireStaff("audit:read");
  const q = await flat(searchParams);
  const [t, r] = await Promise.all([getTenant(actor.tenantId), listAudit(actor, { page: pageNum(q.page) })]);
  return (
    <>
      <PageHead title="Audit log" sub="Catatan ini hanya dapat ditambah oleh sistem." />
      <Table caption="Audit log" head={["Waktu", "Pelaku", "Tindakan", "Alasan", "Rincian", "Hasil"]} empty="Belum ada catatan.">
        {r.rows.map((a) => <tr key={a._id}><td className="whitespace-nowrap">{fmtTime(a.timestamp, t.timezone)}</td><td>{a.actorName}</td><td>{words(a.action)}</td><td>{a.reason ?? "-"}</td><td className="max-w-xs break-words font-mono text-xs text-soft">{JSON.stringify({ ...a.meta, requestId: undefined })}</td><td><Badge v={a.result} /></td></tr>)}
      </Table>
      <Pager base="/panel/audit" params={{}} {...r} />
    </>
  );
}
