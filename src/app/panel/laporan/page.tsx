import Link from "next/link";
import { Field, flat, Input, PageHead, Select, Stat, Table, type SP } from "@/components/ui";
import { label } from "@/lib/labels";
import { AppError } from "@/lib/errors";
import { getMasters } from "@/lib/services/admin";
import { getTenant } from "@/lib/services/common";
import { isReport, REPORTS, runReport, type ReportType } from "@/lib/services/reports";
import { requireStaff } from "@/lib/session";

export default async function Reports({ searchParams }: { searchParams: SP }) {
  const actor = await requireStaff("report:read");
  const q = await flat(searchParams);
  const type: ReportType = q.jenis && isReport(q.jenis) ? q.jenis : "sirkulasi";
  const f = { from: q.from, to: q.to, branchId: q.branchId || undefined, categoryId: q.categoryId || undefined, memberTypeId: q.memberTypeId || undefined };
  const [m, t, result] = await Promise.all([getMasters(actor.tenantId), getTenant(actor.tenantId), runReport(actor, type, f).catch((e) => { if (e instanceof AppError) return e.message; throw e; })]);
  const filters: readonly string[] = REPORTS[type].filters;
  const r = typeof result === "string" ? null : result;
  const branches = m.branches.filter((b) => actor.branchIds === null || actor.branchIds.includes(b._id));
  const csv = `/api/v1/reports/${type}?${new URLSearchParams([...Object.entries(f).filter((e): e is [string, string] => !!e[1]), ["format", "csv"]])}`;
  return (
    <>
      <PageHead title="Laporan">{r && <a className="btn btn-plain" href={csv} download>Unduh CSV</a>}</PageHead>
      <nav aria-label="Jenis laporan" className="mb-4 flex flex-wrap gap-2">
        {Object.entries(REPORTS).map(([k, v]) => <Link key={k} href={`/panel/laporan?jenis=${k}`} aria-current={k === type ? "page" : undefined} className={`rounded-md border px-3 py-2 text-sm font-semibold ${k === type ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`}>{v.title}</Link>)}
      </nav>
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <input type="hidden" name="jenis" value={type} />
        {filters.includes("date") && <><Field label="Dari"><Input name="from" type="date" defaultValue={r?.from ?? q.from} /></Field><Field label="Sampai"><Input name="to" type="date" defaultValue={r?.to ?? q.to} /></Field></>}
        {filters.includes("branch") && branches.length > 1 && <Field label="Cabang"><Select name="branchId" empty="Semua" defaultValue={q.branchId} options={branches.map((b) => [b._id, b.name])} /></Field>}
        {filters.includes("category") && <Field label="Kategori"><Select name="categoryId" empty="Semua" defaultValue={q.categoryId} options={m.categories.map((c) => [c._id, c.name])} /></Field>}
        {filters.includes("type") && <Field label={`Tipe ${t.memberTerm.toLowerCase()}`}><Select name="memberTypeId" empty="Semua" defaultValue={q.memberTypeId} options={m.memberTypes.map((c) => [c._id, c.name])} /></Field>}
        <button className="btn btn-primary">Tampilkan</button>
      </form>
      {!r ? <p className="rounded-md bg-bad-tint px-3 py-2 text-sm text-bad">{result as string}</p> : <>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">{r.summary.map((s) => <Stat key={s.label} {...s} />)}</div>
        <Table caption={r.title} head={r.columns} empty="Tidak ada data pada rentang dan filter ini.">
          {r.rows.map((row, i) => <tr key={i}>{row.map((c, j) => <td key={j}>{typeof c === "number" ? c.toLocaleString("id-ID") : /^[A-Z_]{4,}$/.test(c) ? label(c) : c}</td>)}</tr>)}
        </Table>
      </>}
    </>
  );
}
