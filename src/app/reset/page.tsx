import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Logos } from "@/components/logos";
import { Card, Field, Input, Select } from "@/components/ui";
import { cols } from "@/lib/db";

export const metadata: Metadata = { title: "Reset kata sandi" };
export const dynamic = "force-dynamic";
export default async function Reset() {
  const tenants = await (await cols()).tenants.find({ active: true }).sort({ name: 1 }).toArray();
  return (
    <main id="isi" className="mx-auto max-w-sm px-4 py-12">
      {tenants.length === 1 && <div className="mb-5"><Logos tenant={tenants[0]} className="h-24" /></div>}
      <h1 className="mb-2 text-2xl font-bold tracking-tight">Reset kata sandi</h1>
      <p className="mb-6 text-sm text-soft">Petugas memberikan kode setelah memeriksa identitas Anda. Kode berlaku 30 menit.</p>
      <Card>
        <ActionForm action="/api/v1/auth/reset" submit="Simpan kata sandi baru" redirectTo="/login?pesan=sandi">
          {tenants.length === 1 ? <input type="hidden" name="tenant" value={tenants[0].slug} /> : <Field label="Perpustakaan"><Select name="tenant" options={tenants.map((t) => [t.slug, t.name])} /></Field>}
          <Field label="Nama pengguna, email, atau nomor anggota"><Input name="identifier" autoComplete="username" autoCapitalize="none" required /></Field>
          <Field label="Kode reset"><Input name="code" autoComplete="one-time-code" autoCapitalize="none" required /></Field>
          <Field label="Kata sandi baru" hint="Minimal 10 karakter"><Input name="newPassword" type="password" minLength={10} autoComplete="new-password" required /></Field>
        </ActionForm>
      </Card>
    </main>
  );
}
