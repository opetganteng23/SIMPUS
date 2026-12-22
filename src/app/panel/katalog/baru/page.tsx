import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { BibFields } from "@/components/bib-fields";
import { Card, PageHead } from "@/components/ui";
import { getMasters } from "@/lib/services/admin";
import { requireStaff } from "@/lib/session";

export default async function NewBib() {
  const actor = await requireStaff("catalog:write");
  const cats = (await getMasters(actor.tenantId)).categories.filter((c) => c.active);
  return (
    <>
      <PageHead title="Tambah judul" sub="Eksemplar ditambahkan setelah judul disimpan." />
      <Card>{cats.length ? <ActionForm action="/api/v1/catalog" submit="Simpan judul" redirectTo="/panel/katalog/{_id}"><BibFields categories={cats} /></ActionForm> : <p className="text-sm">Tambahkan kategori di <Link className="link" href="/panel/pengaturan">Pengaturan</Link> terlebih dahulu.</p>}</Card>
    </>
  );
}
