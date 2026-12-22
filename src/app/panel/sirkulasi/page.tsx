import { CheckoutDesk, ReturnDesk } from "@/components/circulation-desk";
import { PageHead } from "@/components/ui";
import { getTenant } from "@/lib/services/common";
import { requireStaff } from "@/lib/session";

export default async function Desk() {
  const actor = await requireStaff("loan:process");
  const t = await getTenant(actor.tenantId);
  return <><PageHead title="Pinjam dan kembali" /><div className="grid items-start gap-4 lg:grid-cols-2"><CheckoutDesk term={t.memberTerm} tz={t.timezone} /><ReturnDesk /></div></>;
}
