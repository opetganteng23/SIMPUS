import type { Bib } from "@/lib/types";
import { Check, Field, Input, Select, Textarea } from "./ui";

export function BibFields({ categories, value: v }: { categories: { _id: string; name: string }[]; value?: Omit<Bib, "tenantId" | "searchTokens" | "titleSort"> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Judul" className="sm:col-span-2"><Input name="title" required maxLength={400} defaultValue={v?.title} /></Field>
      <Field label="Anak judul" className="sm:col-span-2"><Input name="subtitle" maxLength={400} defaultValue={v?.subtitle ?? ""} /></Field>
      <Field label="Pengarang" hint="Pisahkan dengan titik koma. Peran lain ditulis dalam kurung: Sari (penerjemah)" className="sm:col-span-2"><Input name="creators" defaultValue={v?.creators.map((c) => (c.role === "pengarang" ? c.name : `${c.name} (${c.role})`)).join("; ")} /></Field>
      <Field label="Kategori"><Select name="categoryId" required defaultValue={v?.categoryId} options={categories.map((c) => [c._id, c.name])} /></Field>
      <Field label="Nomor klasifikasi"><Input name="classification" maxLength={60} defaultValue={v?.classification ?? ""} /></Field>
      <Field label="Penerbit"><Input name="publisher" maxLength={200} defaultValue={v?.publisher ?? ""} /></Field>
      <Field label="Tahun terbit"><Input name="year" type="number" min={1000} max={2100} defaultValue={v?.year ?? ""} /></Field>
      <Field label="Edisi"><Input name="edition" maxLength={80} defaultValue={v?.edition ?? ""} /></Field>
      <Field label="Bahasa"><Input name="language" maxLength={40} defaultValue={v?.language ?? "Indonesia"} /></Field>
      <Field label="ISBN" hint="Kosongkan bila tidak ada"><Input name="isbn" defaultValue={v?.isbn ?? ""} /></Field>
      <Field label="ISSN"><Input name="issn" defaultValue={v?.issn ?? ""} /></Field>
      <Field label="Subjek" hint="Pisahkan dengan titik koma"><Input name="subjects" defaultValue={v?.subjects.join("; ")} /></Field>
      <Field label="Kata kunci" hint="Pisahkan dengan titik koma"><Input name="keywords" defaultValue={v?.keywords.join("; ")} /></Field>
      <Field label="Jenis media"><Input name="mediaType" required maxLength={40} defaultValue={v?.mediaType ?? "Buku"} /></Field>
      <Field label="Deskripsi" className="sm:col-span-2"><Textarea name="description" maxLength={4000} defaultValue={v?.description ?? ""} /></Field>
      <Check name="allowDuplicateIsbn" label="Izinkan ISBN yang sudah dipakai judul lain" />
    </div>
  );
}
