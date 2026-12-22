import { ActionForm } from "@/components/action-form";
import { Badge, Card, Check, Details, Field, Input, PageHead, Select } from "@/components/ui";
import { label } from "@/lib/labels";
import { getMasters, listUsers } from "@/lib/services/admin";
import { requireStaff } from "@/lib/session";
import { STAFF_ROLES } from "@/lib/types";

export default async function Users() {
  const actor = await requireStaff("user:manage");
  const [users, { branches }] = await Promise.all([listUsers(actor), getMasters(actor.tenantId)]);
  const scope = (roles: string[], ids: string[] | null) => (
    <div className="grid gap-4 sm:grid-cols-2">
      <fieldset><legend className="mb-1 text-sm font-semibold">Peran</legend>{STAFF_ROLES.map((r) => <Check key={r} name="roles" value={r} data-array="" label={label(r)} defaultChecked={roles.includes(r)} />)}</fieldset>
      <fieldset><legend className="mb-1 text-sm font-semibold">Cakupan cabang</legend><Check name="allBranches" label="Semua cabang" defaultChecked={ids === null} />{branches.map((b) => <Check key={b._id} name="branchIds" value={b._id} data-array="" label={b.name} defaultChecked={ids?.includes(b._id)} />)}</fieldset>
    </div>
  );
  return (
    <>
      <PageHead title="Akun petugas" sub="Buat satu akun untuk setiap orang. Akun bersama tidak diperbolehkan." />
      <div className="mb-6"><Details title="Tambah akun">
        <ActionForm action="/api/v1/users" submit="Buat akun" success="Akun dibuat." reveal={[["username", "Nama pengguna"], ["temporaryPassword", "Kata sandi sementara"]]}>
          <div className="grid gap-4 sm:grid-cols-3"><Field label="Nama lengkap"><Input name="name" required maxLength={120} /></Field><Field label="Nama pengguna"><Input name="username" required minLength={3} maxLength={40} autoCapitalize="none" /></Field><Field label="Email (opsional)"><Input name="email" type="email" /></Field></div>
          {scope([], [])}
        </ActionForm>
      </Details></div>
      <div className="space-y-4">
        {users.map((u) => (
          <Card key={u.id}>
            <div className="flex flex-wrap items-center justify-between gap-2"><p><b>{u.name}</b> <span className="text-sm text-soft">{u.username}, {u.roles.map(label).join(", ")}</span></p><Badge v={u.status} /></div>
            <details className="mt-3 text-sm"><summary className="link">Kelola akun</summary>
              <div className="mt-4 space-y-6">
                <ActionForm method="PATCH" action={`/api/v1/users/${u.id}`} submit="Simpan">
                  <div className="grid gap-4 sm:grid-cols-2"><Field label="Nama lengkap"><Input name="name" required defaultValue={u.name} /></Field><Field label="Email"><Input name="email" type="email" defaultValue={u.email ?? ""} /></Field></div>
                  {scope(u.roles, u.branchIds)}
                  <div className="grid gap-4 sm:grid-cols-2"><Field label="Status"><Select name="status" defaultValue={u.status} options={[["AKTIF", "Aktif"], ["NONAKTIF", "Nonaktif"], ["TERKUNCI", "Terkunci"]]} /></Field><Field label="Alasan" hint="Wajib saat menonaktifkan atau mengunci"><Input name="reason" /></Field></div>
                </ActionForm>
                <ActionForm action={`/api/v1/users/${u.id}/reset-code`} plain submit="Terbitkan kode reset" confirm="Sudah memeriksa identitas pemilik akun? Semua sesinya akan dikeluarkan." success="Kode reset berlaku 30 menit." reveal={[["code", "Kode reset"]]} />
              </div>
            </details>
          </Card>
        ))}
      </div>
    </>
  );
}
