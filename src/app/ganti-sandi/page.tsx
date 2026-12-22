import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, LogoutButton } from "@/components/action-form";
import { Card, Field, Input } from "@/components/ui";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Ganti kata sandi" };
export default async function ChangePassword() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return (
    <main id="isi" className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-2 text-2xl font-bold tracking-tight">Ganti kata sandi</h1>
      <p className="mb-6 text-sm text-soft">{u.mustChangePassword ? "Kata sandi sementara harus diganti sebelum melanjutkan." : "Semua perangkat akan keluar setelah kata sandi diganti."}</p>
      <Card>
        <ActionForm action="/api/v1/auth/password" submit="Ganti kata sandi" redirectTo="/login?pesan=sandi">
          <Field label="Kata sandi saat ini"><Input name="currentPassword" type="password" autoComplete="current-password" required /></Field>
          <Field label="Kata sandi baru" hint="Minimal 10 karakter"><Input name="newPassword" type="password" minLength={10} autoComplete="new-password" required /></Field>
        </ActionForm>
      </Card>
      <div className="mt-4"><LogoutButton /></div>
    </main>
  );
}
