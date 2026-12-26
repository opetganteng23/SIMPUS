import { PublicShell, SearchBox } from "@/components/public-shell";
import { Logos } from "@/components/logos";
import { Card } from "@/components/ui";
import { DAYS } from "@/lib/labels";
import { publicTenant } from "@/lib/public";
import { getMasters } from "@/lib/services/admin";

export default async function LibraryHome({ params }: { params: Promise<{ slug: string }> }) {
  const { tenant, user } = await publicTenant((await params).slug);
  const branches = (await getMasters(tenant._id)).branches.filter((b) => b.active);
  return (
    <PublicShell tenant={tenant} user={user}>
      <div className="flex items-center justify-between gap-10 rounded-xl bg-brand px-5 py-8 text-white sm:px-10 sm:py-10">
        <div className="min-w-0 max-w-2xl flex-1">
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{tenant.name}</h1>
          {tenant.about && <p className="mt-3 text-white/90">{tenant.about}</p>}
          <div className="mt-6"><SearchBox slug={tenant.slug} big /></div>
        </div>
        <div className="hidden md:block"><Logos tenant={{ type: "UMUM", logoUrl: tenant.logoUrl }} className="h-52" /></div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card title="Lokasi dan jam layanan">
          <ul className="space-y-3 text-sm">
            {branches.map((b) => <li key={b._id}><b>{b.name}</b>{b.address && <p>{b.address}</p>}<p className="text-soft">{b.hours ?? "Jam layanan belum diisi"}</p>{b.closedWeekdays.length > 0 && <p className="text-soft">Tutup setiap {b.closedWeekdays.map((d) => DAYS[d - 1]).join(", ")}</p>}</li>)}
          </ul>
        </Card>
        <Card title="Kontak"><div className="space-y-1 text-sm">{[tenant.address, tenant.phone, tenant.email].filter(Boolean).map((x) => <p key={x}>{x}</p>)}{!tenant.address && !tenant.phone && !tenant.email && <p className="text-soft">Kontak belum diisi.</p>}</div></Card>
        {tenant.rules && <Card title="Aturan layanan" className="md:col-span-2"><p className="whitespace-pre-line text-sm leading-relaxed">{tenant.rules}</p></Card>}
      </div>
    </PublicShell>
  );
}
