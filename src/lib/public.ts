import "server-only";
import { notFound, redirect } from "next/navigation";
import { cols } from "./db";
import { currentUser } from "./session";

/** Institusi untuk halaman publik. Katalog tertutup hanya dapat dibuka pengguna institusi itu. */
export async function publicTenant(slug: string, needsCatalog = false) {
  const t = await (await cols()).tenants.findOne({ slug: slug.toLowerCase(), active: true });
  if (!t) notFound();
  const user = await currentUser();
  if (needsCatalog && !t.publicCatalog && user?.tenantId !== t._id) redirect(`/login?i=${t.slug}`);
  return { tenant: t, user };
}
