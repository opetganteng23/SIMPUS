import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Card, Field, flat, Input, Select, type SP } from "@/components/ui";
import { cols } from "@/lib/db";
import { currentUser, homeFor } from "@/lib/session";

export const metadata: Metadata = { title: "Masuk" };
export default async function Login({ searchParams }: { searchParams: SP }) {
  const u = await currentUser();
  if (u) redirect(homeFor(u));
  const q = await flat(searchParams);
  const tenants = await (await cols()).tenants.find({ active: true }).sort({ name: 1 }).toArray();
  return (
    <main id="isi" className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Masuk ke SIMPUS</h1>
      {q.pesan === "sandi" && <p className="mb-4 rounded-md bg-brand-tint px-3 py-2 text-sm text-brand-dark">Kata sandi sudah diganti. Masuk dengan kata sandi baru.</p>}
      <Card>
        <ActionForm action="/api/v1/auth/login" submit="Masuk">
          <Field label="Perpustakaan"><Select name="tenant" defaultValue={q.i ?? tenants[0]?.slug ?? ""} options={[...tenants.map((t) => [t.slug, t.name] as const), ["", "Pengelola platform"]]} /></Field>
          <Field label="Nama pengguna, email, atau nomor anggota"><Input name="identifier" autoComplete="username" autoCapitalize="none" required /></Field>
          <Field label="Kata sandi"><Input name="password" type="password" autoComplete="current-password" required /></Field>
        </ActionForm>
      </Card>
      <p className="mt-4 text-sm text-soft">Lupa kata sandi? Minta kode reset kepada petugas, lalu <Link className="link" href="/reset">buat kata sandi baru</Link>.</p>
    </main>
  );
}
