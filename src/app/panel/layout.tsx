import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/action-form";
import { Logos } from "@/components/logos";
import { PanelNav } from "@/components/panel-nav";
import { label } from "@/lib/labels";
import { can, type Permission } from "@/lib/rbac";
import { getTenant } from "@/lib/services/common";
import { requireStaff } from "@/lib/session";

export const metadata: Metadata = { title: "Panel petugas" };
const NAV: [string, string, Permission | null][] = [
  ["/panel", "Ringkasan", null], ["/panel/sirkulasi", "Pinjam dan kembali", "loan:process"], ["/panel/pinjaman", "Transaksi", "loan:read"], ["/panel/anggota", "", "member:read"],
  ["/panel/katalog", "Katalog", "copy:read"], ["/panel/eksemplar", "Eksemplar", "copy:read"], ["/panel/laporan", "Laporan", "report:read"], ["/panel/kebijakan", "Kebijakan", "policy:read"],
  ["/panel/akun", "Akun petugas", "user:manage"], ["/panel/pengaturan", "Pengaturan", "settings:write"], ["/panel/audit", "Audit log", "audit:read"],
];
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const actor = await requireStaff();
  const tenant = await getTenant(actor.tenantId);
  const items = NAV.filter(([, , p]) => !p || can(actor, p)).map(([h, t]) => [h, t || tenant.memberTerm] as [string, string]);
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="bg-brand text-white lg:pt-4">
        <Link href={`/p/${tenant.slug}`} className="flex items-center gap-3 px-5 pt-3 font-bold leading-snug lg:flex-col lg:items-start lg:pb-3"><Logos tenant={tenant} className="h-10 lg:h-16" /><span>{tenant.name}</span></Link>
        <PanelNav items={items} />
      </div>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-end gap-3 border-b border-line bg-white px-4 py-2 text-sm sm:px-6">
          <span><b>{actor.name}</b> <span className="text-soft">{actor.roles.map(label).join(", ")}</span></span>
          <Link className="link" href="/ganti-sandi">Kata sandi</Link><LogoutButton />
        </header>
        <main id="isi" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
