"use client";
import { useState } from "react";
import { Field, Input, Select } from "./ui";

interface Value { name: string; memberTypeId: string; email: string | null; phone: string | null; validUntil: string | null; extra: Record<string, string> }
export function MemberFields({ types, create, value }: { types: { _id: string; name: string; extraFields: string[] }[]; create?: boolean; value?: Value }) {
  const [type, setType] = useState(value?.memberTypeId ?? types[0]?._id);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nama"><Input name="name" required maxLength={120} defaultValue={value?.name} /></Field>
      <Field label="Tipe"><Select name="memberTypeId" value={type} onChange={(e) => setType(e.target.value)} options={types.map((t) => [t._id, t.name])} /></Field>
      {create && <Field label="Nomor anggota" hint="Kosongkan agar dibuat otomatis"><Input name="memberNumber" maxLength={40} /></Field>}
      <Field label="Berlaku sampai" hint="Kosongkan bila tanpa batas"><Input name="validUntil" type="date" defaultValue={value?.validUntil ?? ""} /></Field>
      <Field label="Email (opsional)"><Input name="email" type="email" defaultValue={value?.email ?? ""} /></Field>
      <Field label="Telepon (opsional)"><Input name="phone" type="tel" maxLength={30} defaultValue={value?.phone ?? ""} /></Field>
      {types.find((t) => t._id === type)?.extraFields.map((f) => <Field key={type + f} label={`${f} (opsional)`}><Input name={`extra.${f}`} maxLength={200} defaultValue={value?.extra[f] ?? ""} /></Field>)}
    </div>
  );
}
