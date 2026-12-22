import { ActionForm } from "@/components/action-form";
import { Card, Check, Details, Field, Input, PageHead, Select, Table } from "@/components/ui";
import { fmtDate } from "@/lib/labels";
import { can } from "@/lib/rbac";
import { getMasters, listPolicies } from "@/lib/services/admin";
import { getTenant } from "@/lib/services/common";
import { requireStaff } from "@/lib/session";
import type { Policy } from "@/lib/types";

export default async function Policies() {
  const actor = await requireStaff("policy:read");
  const [m, t, all] = await Promise.all([getMasters(actor.tenantId), getTenant(actor.tenantId), listPolicies(actor)]);
  const write = can(actor, "policy:write");
  const name = (l: { _id: string; name: string }[], id: string | null) => l.find((x) => x._id === id)?.name;
  const scope = (p: Policy) => [name(m.branches, p.branchId), name(m.memberTypes, p.memberTypeId), name(m.categories, p.categoryId)].filter(Boolean).join(" + ") || "Umum (semua)";
  const active = all.filter((p) => p.active);
  const old = all.filter((p) => !p.active);
  return (
    <>
      <PageHead title="Kebijakan sirkulasi" sub="Aturan paling spesifik yang dipakai. Tanpa aturan yang cocok, peminjaman ditolak. Perubahan hanya berlaku untuk transaksi baru." />
      <Table caption="Kebijakan aktif" head={["Berlaku untuk", "Maks. pinjam", "Lama", "Perpanjang", "Tenggang", "Blokir bila terlambat", "Versi", ""]} empty="Belum ada kebijakan aktif, jadi peminjaman belum dapat diproses.">
        {active.map((p) => (
          <tr key={p._id}><td className="font-semibold">{scope(p)}</td><td>{p.maxLoans}</td><td>{p.loanDays} hari</td><td>{p.maxRenewals} kali</td><td>{p.graceDays} hari</td><td>{p.blockIfOverdue ? "Ya" : "Tidak"}</td><td>{p.version}</td>
            <td>{write && <details><summary className="link">Nonaktifkan</summary><div className="mt-2 w-56"><ActionForm action={`/api/v1/policies/${p._id}/retire`} danger submit="Nonaktifkan" className="space-y-2"><Field label="Alasan"><Input name="reason" minLength={5} required /></Field></ActionForm></div></details>}</td></tr>
        ))}
      </Table>
      {write && (
        <Card title="Tetapkan kebijakan" className="mt-6">
          <p className="mb-4 text-sm text-soft">Bila cakupannya sama dengan kebijakan yang ada, versi baru menggantikannya. Cakupan yang didukung: umum, tipe, tipe + kategori, atau cabang + tipe + kategori.</p>
          <ActionForm action="/api/v1/policies" submit="Simpan kebijakan" success="Kebijakan berlaku untuk transaksi baru.">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Cabang"><Select name="branchId" empty="Semua cabang" options={m.branches.map((x) => [x._id, x.name])} /></Field>
              <Field label={`Tipe ${t.memberTerm.toLowerCase()}`}><Select name="memberTypeId" empty="Semua tipe" options={m.memberTypes.map((x) => [x._id, x.name])} /></Field>
              <Field label="Kategori"><Select name="categoryId" empty="Semua kategori" options={m.categories.map((x) => [x._id, x.name])} /></Field>
              <Field label="Maksimal pinjaman"><Input name="maxLoans" type="number" min={1} max={1000} required /></Field>
              <Field label="Lama pinjam (hari)"><Input name="loanDays" type="number" min={1} max={730} required /></Field>
              <Field label="Maksimal perpanjangan"><Input name="maxRenewals" type="number" min={0} max={50} required /></Field>
              <Field label="Masa tenggang (hari layanan)"><Input name="graceDays" type="number" min={0} max={60} defaultValue={0} required /></Field>
              <Field label="Alasan perubahan" className="sm:col-span-2"><Input name="reason" minLength={5} maxLength={500} required /></Field>
            </div>
            <Check name="blockIfOverdue" label="Tolak peminjaman baru bila masih ada yang terlambat" />
          </ActionForm>
        </Card>
      )}
      {old.length > 0 && <div className="mt-6"><Details title={`Riwayat kebijakan (${old.length})`}><Table caption="Kebijakan lama" head={["Berlaku untuk", "Versi", "Maks. pinjam", "Lama", "Berakhir", "Alasan saat dibuat"]} empty="">{old.map((p) => <tr key={p._id}><td>{scope(p)}</td><td>{p.version}</td><td>{p.maxLoans}</td><td>{p.loanDays} hari</td><td>{fmtDate(p.retiredAt, t.timezone)}</td><td>{p.reason}</td></tr>)}</Table></Details></div>}
    </>
  );
}
