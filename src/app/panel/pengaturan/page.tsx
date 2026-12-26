import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { Badge, Card, Check, Details, Field, Input, PageHead, Select, Textarea } from "@/components/ui";
import { DAYS, label } from "@/lib/labels";
import { getMasters } from "@/lib/services/admin";
import { getTenant } from "@/lib/services/common";
import { requireStaff } from "@/lib/session";
import { INSTITUTION_TYPES, type Branch } from "@/lib/types";

function Master({ title, api, items, create, edit }: { title: string; api: string; items: { _id: string; name: string; active: boolean; note?: string }[]; create: ReactNode; edit: (id: string) => ReactNode }) {
  return (
    <Details title={`${title} (${items.length})`}>
      <ul className="mb-4 divide-y divide-line text-sm">
        {items.map((i) => (
          <li key={i._id} className="py-2"><details><summary><b>{i.name}</b> {i.note && <span className="text-soft">{i.note}</span>} {!i.active && <Badge v="NONAKTIF" />}</summary>
            <div className="mt-3 rounded-md bg-paper p-4"><ActionForm method="PATCH" action={`/api/v1/${api}/${i._id}`} submit="Simpan">{edit(i._id)}<Check name="active" label="Aktif" defaultChecked={i.active} /></ActionForm></div></details></li>
        ))}
      </ul>
      <div className="border-t border-line pt-4"><p className="mb-3 text-sm font-bold">Tambah baru</p><ActionForm action={`/api/v1/${api}`} submit="Tambah" success="Ditambahkan." reset>{create}</ActionForm></div>
    </Details>
  );
}
const two = "grid gap-4 sm:grid-cols-2";
const CodeName = ({ v }: { v?: { code: string; name: string } }) => <div className={two}><Field label="Kode"><Input name="code" required maxLength={30} defaultValue={v?.code} /></Field><Field label="Nama"><Input name="name" required maxLength={100} defaultValue={v?.name} /></Field></div>;
const BranchFields = ({ v }: { v?: Branch }) => (
  <>
    <CodeName v={v} />
    <div className={two}><Field label="Alamat"><Input name="address" defaultValue={v?.address ?? ""} /></Field><Field label="Jam layanan"><Input name="hours" placeholder="Senin sampai Jumat, 08.00-16.00" defaultValue={v?.hours ?? ""} /></Field></div>
    <fieldset><legend className="mb-1 text-sm font-semibold">Tutup setiap</legend><div className="flex flex-wrap gap-x-4">{DAYS.map((d, i) => <Check key={d} name="closedWeekdays" value={i + 1} data-array="" data-number="" label={d} defaultChecked={v?.closedWeekdays.includes(i + 1)} />)}</div></fieldset>
    <Field label="Tanggal libur" hint="Satu tanggal per baris, format 2027-01-01"><Textarea name="holidays" defaultValue={v?.holidays.join("\n")} /></Field>
  </>
);

export default async function Settings() {
  const actor = await requireStaff("settings:write");
  const [t, m] = await Promise.all([getTenant(actor.tenantId), getMasters(actor.tenantId)]);
  const by = <T extends { _id: string }>(l: T[], id: string) => l.find((x) => x._id === id);
  const typeFields = (v?: { name: string; extraFields: string[] }) => <div className={two}><Field label="Nama tipe"><Input name="name" required maxLength={60} defaultValue={v?.name} /></Field><Field label="Kolom tambahan" hint="Pisahkan dengan titik koma: Kelas; Jurusan"><Input name="extraFields" defaultValue={v?.extraFields.join("; ")} /></Field></div>;
  return (
    <>
      <PageHead title="Pengaturan" />
      <div className="space-y-4">
        <Card title="Institusi">
          <ActionForm method="PATCH" action="/api/v1/tenant" submit="Simpan pengaturan">
            <div className={two}>
              <Field label="Nama"><Input name="name" required defaultValue={t.name} /></Field>
              <Field label="Jenis"><Select name="type" defaultValue={t.type} options={INSTITUTION_TYPES.map((x) => [x, label(x)])} /></Field>
              <Field label="Alamat"><Input name="address" defaultValue={t.address ?? ""} /></Field><Field label="Telepon"><Input name="phone" defaultValue={t.phone ?? ""} /></Field>
              <Field label="Email"><Input name="email" type="email" defaultValue={t.email ?? ""} /></Field><Field label="Logo" hint="Alamat gambar https, atau berkas di folder public/logo, misalnya /logo/sekolah.webp"><Input name="logoUrl" defaultValue={t.logoUrl ?? ""} /></Field>
              <Field label="Zona waktu"><Select name="timezone" defaultValue={t.timezone} options={[["Asia/Jakarta", "WIB (Jakarta)"], ["Asia/Makassar", "WITA (Makassar)"], ["Asia/Jayapura", "WIT (Jayapura)"], ...(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"].includes(t.timezone) ? [] : [[t.timezone, t.timezone] as const])]} /></Field>
              <Field label="Sebutan anggota" hint="Misalnya Siswa, Mahasiswa, atau Warga"><Input name="memberTerm" required maxLength={30} defaultValue={t.memberTerm} /></Field>
              <Field label="Format nomor anggota" hint="{YYYY} tahun, {SEQ4} urutan 4 digit"><Input name="memberNumberFormat" required defaultValue={t.memberNumberFormat} /></Field>
              <Field label="Format kode inventaris"><Input name="inventoryCodeFormat" required defaultValue={t.inventoryCodeFormat} /></Field>
              <Field label="Tentang perpustakaan"><Textarea name="about" defaultValue={t.about ?? ""} /></Field><Field label="Aturan layanan"><Textarea name="rules" defaultValue={t.rules ?? ""} /></Field>
            </div>
            <fieldset><legend className="mb-1 text-sm font-semibold">Pengguna dapat masuk dengan</legend><div className="flex flex-wrap gap-x-4">{([["username", "Nama pengguna"], ["email", "Email"], ["memberNumber", "Nomor anggota"]] as const).map(([k, l]) => <Check key={k} name="loginIdentifiers" value={k} data-array="" label={l} defaultChecked={t.loginIdentifiers.includes(k)} />)}</div></fieldset>
            <div><Check name="publicCatalog" label="Katalog dapat dibuka tanpa masuk" defaultChecked={t.publicCatalog} /><Check name="memberSelfRenew" label="Anggota boleh memperpanjang sendiri" defaultChecked={t.memberSelfRenew} /></div>
          </ActionForm>
        </Card>
        <Master title="Cabang" api="branches" items={m.branches} create={<BranchFields />} edit={(id) => <BranchFields v={by(m.branches, id)} />} />
        <Master title="Tipe anggota" api="member-types" items={m.memberTypes.map((x) => ({ ...x, note: x.extraFields.join(", ") }))} create={typeFields()} edit={(id) => typeFields(by(m.memberTypes, id))} />
        <Master title="Kategori" api="categories" items={m.categories.map((x) => ({ ...x, note: x.code }))} create={<CodeName />} edit={(id) => <CodeName v={by(m.categories, id)} />} />
        <Master title="Rak" api="shelves" items={m.shelves.map((x) => ({ ...x, note: `${x.code}, ${by(m.branches, x.branchId)?.name}` }))} create={<><Field label="Cabang"><Select name="branchId" options={m.branches.map((b) => [b._id, b.name])} /></Field><CodeName /></>} edit={(id) => <CodeName v={by(m.shelves, id)} />} />
      </div>
    </>
  );
}
