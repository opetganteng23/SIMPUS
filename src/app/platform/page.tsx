import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, LogoutButton } from "@/components/action-form";
import { Badge, Card, Field, Input, PageHead, Select } from "@/components/ui";
import { label } from "@/lib/labels";
import { listTenants } from "@/lib/services/admin";
import { homeFor, requireUser } from "@/lib/session";
import { INSTITUTION_TYPES } from "@/lib/types";

export const metadata: Metadata = { title: "Pengelola platform" };
export default async function Platform() {
  const u = await requireUser();
  if (!u.roles.includes("SUPER_ADMIN")) redirect(homeFor(u));
  const tenants = await listTenants(u);
  return (
    <main id="isi" className="mx-auto max-w-4xl px-4 py-8">
      <PageHead title="Institusi" sub="Akun ini tidak dapat membuka anggota atau transaksi milik institusi."><LogoutButton /></PageHead>
      <div className="space-y-4">
        {tenants.map((t) => (
          <Card key={t._id}><div className="flex items-center justify-between gap-3"><p><b>{t.name}</b> <span className="text-sm text-soft">{t.slug}, {label(t.type)}</span></p><Badge v={t.active ? "AKTIF" : "NONAKTIF"} /></div>
            <details className="mt-2 text-sm"><summary className="link">{t.active ? "Nonaktifkan" : "Aktifkan"}</summary><div className="mt-3 max-w-md"><ActionForm method="PATCH" action={`/api/v1/tenants/${t._id}`} fixed={{ active: !t.active }} danger={t.active} submit={t.active ? "Nonaktifkan institusi" : "Aktifkan institusi"}><Field label="Alasan"><Input name="reason" minLength={5} required /></Field></ActionForm></div></details></Card>
        ))}
        <Card title="Tambah institusi">
          <ActionForm action="/api/v1/tenants" submit="Buat institusi" success="Institusi dibuat." reveal={[["slug", "Kode institusi"], ["adminUsername", "Nama pengguna admin"], ["temporaryPassword", "Kata sandi sementara"]]}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama institusi"><Input name="name" required /></Field><Field label="Kode" hint="Dipakai di alamat web, misalnya smp-harapan"><Input name="slug" required pattern="[a-z0-9\-]{3,40}" /></Field>
              <Field label="Jenis"><Select name="type" options={INSTITUTION_TYPES.map((x) => [x, label(x)])} /></Field><Field label="Nama cabang pertama"><Input name="branchName" required defaultValue="Pusat" /></Field>
              <Field label="Nama admin"><Input name="adminName" required /></Field><Field label="Nama pengguna admin"><Input name="adminUsername" required defaultValue="admin" /></Field>
            </div>
          </ActionForm>
        </Card>
      </div>
    </main>
  );
}
