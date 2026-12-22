import Link from "next/link";
import type { ReactNode } from "react";
import type { SessionUser } from "@/lib/services/auth";
import { homeFor } from "@/lib/session";
import type { Tenant } from "@/lib/types";

export function PublicShell({ tenant, user, children }: { tenant: Tenant; user: SessionUser | null; children: ReactNode }) {
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <Link href={`/p/${tenant.slug}`} className="flex items-center gap-3 font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo berasal dari URL milik institusi */}
            {tenant.logoUrl && <img src={tenant.logoUrl} alt="" className="h-8 w-auto" />}
            {tenant.name}
          </Link>
          <nav aria-label="Utama" className="flex items-center gap-4 text-sm">
            <Link className="hover:underline" href={`/p/${tenant.slug}/katalog`}>Katalog</Link>
            <Link className="btn btn-plain" href={user ? homeFor(user) : `/login?i=${tenant.slug}`}>{user ? "Akun saya" : "Masuk"}</Link>
          </nav>
        </div>
      </header>
      <main id="isi" className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </>
  );
}
export function SearchBox({ slug, q, big }: { slug: string; q?: string; big?: boolean }) {
  return (
    <form action={`/p/${slug}/katalog`} role="search" className="flex gap-2">
      <input type="search" name="q" defaultValue={q} aria-label="Cari katalog" placeholder="Judul, pengarang, subjek, atau ISBN" className={`input flex-1 ${big ? "min-h-12 text-base" : ""}`} />
      <button className="btn btn-primary">Cari</button>
    </form>
  );
}
