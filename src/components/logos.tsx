import type { Tenant } from "@/lib/types";

const SCHOOL: Tenant["type"][] = ["SD", "SMP", "SMA"];
/** Lambang Tut Wuri Handayani (khusus sekolah) dan logo institusi, berdampingan. */
export function Logos({ tenant, className = "h-12" }: { tenant: Pick<Tenant, "type" | "logoUrl">; className?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-2">
      {/* eslint-disable @next/next/no-img-element -- SVG lokal dan logo dari URL milik institusi */}
      {SCHOOL.includes(tenant.type) && <img src="/logo/tut-wuri-handayani.svg" alt="" className={`${className} w-auto`} />}
      {tenant.logoUrl && <img src={tenant.logoUrl} alt="" className={`${className} w-auto`} />}
      {/* eslint-enable @next/next/no-img-element */}
    </span>
  );
}
