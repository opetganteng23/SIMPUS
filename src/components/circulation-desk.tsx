"use client";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { fmtDate } from "@/lib/labels";
import { send } from "./action-form";
import { Badge, Card, Field, Input, Select } from "./ui";

interface MemberHit { _id: string; name: string; memberNumber: string; status: string }
interface Held { id: string; title: string; inventoryCode: string; status: string; dueAt: string | null }
interface CopyHit { inventoryCode: string; barcode: string; title: string; status: string }
type Msg = { ok: boolean; text: string } | null;
const get = async <T,>(url: string): Promise<T | null> => {
  const r = await fetch(url).catch(() => null);
  return r?.ok ? (await r.json()).data : null;
};
const Note = ({ m }: { m: Msg }) => <div role="status" aria-live="polite">{m && <p className={`rounded-md px-3 py-2 text-sm ${m.ok ? "bg-brand-tint text-brand-dark" : "bg-bad-tint text-bad"}`}>{m.text}</p>}</div>;

export function CheckoutDesk({ term, tz }: { term: string; tz: string }) {
  const [hits, setHits] = useState<MemberHit[] | null>(null);
  const [member, setMember] = useState<MemberHit | null>(null);
  const [held, setHeld] = useState<Held[]>([]);
  const [basket, setBasket] = useState<CopyHit[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const [done, setDone] = useState<{ id: string; number: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  async function find(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q")).trim();
    if (!q) return;
    setMsg(null);
    const r = await get<{ rows: MemberHit[] }>(`/api/v1/members?limit=8&q=${encodeURIComponent(q)}`);
    if (!r) return setMsg({ ok: false, text: "Pencarian gagal. Coba lagi." });
    const exact = r.rows.find((x) => x.memberNumber === q);
    if (exact || r.rows.length === 1) return pick(exact ?? r.rows[0]);
    setHits(r.rows);
  }
  async function pick(m: MemberHit) {
    setMember(m);
    setHits(null);
    setDone(null);
    setHeld([]);
    setHeld((await get<{ rows: Held[] }>(`/api/v1/loans?status=DIPINJAM&memberId=${m._id}`))?.rows ?? []);
    codeRef.current?.focus();
  }
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const code = String(new FormData(form).get("code")).trim();
    if (!code) return;
    setMsg(null);
    const r = await get<{ rows: CopyHit[] }>(`/api/v1/copies?code=${encodeURIComponent(code)}`);
    const hit = r?.rows.find((x) => x.barcode === code || x.inventoryCode === code);
    form.reset();
    codeRef.current?.focus();
    if (!hit) return setMsg({ ok: false, text: `Kode ${code} tidak ditemukan di cabang Anda.` });
    if (hit.status !== "TERSEDIA") return setMsg({ ok: false, text: `${hit.title} (${hit.inventoryCode}) tidak tersedia.` });
    if (basket.some((x) => x.inventoryCode === hit.inventoryCode)) return setMsg({ ok: false, text: `${hit.inventoryCode} sudah ada di daftar.` });
    setBasket([...basket, hit]);
  }
  async function submit(draft: boolean) {
    if (!member) return;
    setBusy(true);
    setMsg(null);
    const r = await send("POST", "/api/v1/loans/checkout", { memberId: member._id, codes: basket.map((b) => b.inventoryCode), draft });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.message });
    const loan = r.data.loan as { _id: string; number: string };
    const items = r.data.items as { dueAt: string | null }[];
    setDone({ id: loan._id, number: loan.number });
    setMsg({ ok: true, text: draft ? "Pengajuan disimpan dan eksemplar ditahan." : `Peminjaman ${member.name} selesai. Jatuh tempo ${[...new Set(items.map((i) => fmtDate(i.dueAt, tz)))].join(", ")}.` });
    setBasket([]);
    setMember(null);
  }
  return (
    <Card title="Peminjaman">
      <div className="space-y-4">
        {!member ? (
          <>
            <form onSubmit={find} className="flex items-end gap-2">
              <Field label={`Nomor atau nama ${term.toLowerCase()}`} className="flex-1"><Input name="q" autoComplete="off" autoFocus /></Field>
              <button className="btn btn-primary">Cari</button>
            </form>
            {hits && (hits.length ? (
              <ul className="divide-y divide-line rounded-md border border-line">
                {hits.map((h) => <li key={h._id}><button className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-paper" onClick={() => pick(h)}><span><b>{h.name}</b> <span className="text-soft">{h.memberNumber}</span></span><Badge v={h.status} /></button></li>)}
              </ul>
            ) : <p className="text-sm text-soft">Tidak ditemukan. Periksa ejaan atau nomor.</p>)}
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 rounded-md bg-paper p-3 text-sm">
              <div><b>{member.name}</b> <span className="text-soft">{member.memberNumber}</span> <Badge v={member.status} /><p className="mt-1 text-soft">{held.length ? `${held.length} pinjaman aktif di cabang Anda` : "Tidak ada pinjaman aktif di cabang Anda"}</p></div>
              <button className="link" onClick={() => { setMember(null); setBasket([]); }}>Ganti</button>
            </div>
            {held.length > 0 && <ul className="space-y-1 text-sm text-soft">{held.map((h) => <li key={h.id}>{h.title}, {fmtDate(h.dueAt, tz)} {h.status === "TERLAMBAT" && <Badge v="TERLAMBAT" />}</li>)}</ul>}
            <form onSubmit={add} className="flex items-end gap-2">
              <Field label="Buku dipinjam: pindai barcode atau ketik kode" className="flex-1"><Input ref={codeRef} name="code" autoComplete="off" /></Field>
              <button className="btn btn-plain">Tambah</button>
            </form>
            {basket.length > 0 && (
              <ul className="divide-y divide-line rounded-md border border-line text-sm">
                {basket.map((b) => <li key={b.inventoryCode} className="flex items-center justify-between gap-3 px-3 py-2"><span>{b.title} <span className="text-soft">{b.inventoryCode}</span></span><button className="link" onClick={() => setBasket(basket.filter((x) => x !== b))} aria-label={`Hapus ${b.title} dari daftar`}>Hapus</button></li>)}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={busy || !basket.length} onClick={() => submit(false)}>{busy ? "Memproses…" : `Pinjamkan ${basket.length || ""}`}</button>
              <button className="btn btn-plain" disabled={busy || !basket.length} onClick={() => submit(true)}>Simpan sebagai pengajuan</button>
            </div>
          </>
        )}
        <Note m={msg} />
        {done && <Link className="link text-sm" href={`/panel/pinjaman/${done.id}`}>Lihat transaksi {done.number}</Link>}
      </div>
    </Card>
  );
}

interface Returned { itemId: string; loanId: string; title: string; inventoryCode: string; memberName: string; lateDays: number; copyStatus: string }
export function ReturnDesk() {
  const [log, setLog] = useState<Returned[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (!String(f.get("code")).trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await send("POST", "/api/v1/loans/return", { code: f.get("code"), condition: f.get("condition"), note: f.get("note") });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.message });
    const d = r.data as unknown as Returned;
    setLog([d, ...log].slice(0, 20));
    setMsg({ ok: true, text: `${d.title} diterima dari ${d.memberName}${d.lateDays ? `, terlambat ${d.lateDays} hari layanan` : ", tepat waktu"}.` });
    form.reset();
    form.querySelector<HTMLInputElement>("[name=code]")?.focus();
  }
  return (
    <Card title="Pengembalian">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Buku kembali: pindai barcode atau ketik kode"><Input name="code" autoComplete="off" required /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kondisi buku"><Select name="condition" options={[["BAIK", "Baik"], ["RUSAK_RINGAN", "Rusak ringan"], ["RUSAK_BERAT", "Rusak berat, tarik dari peredaran"]]} /></Field>
          <Field label="Catatan (opsional)"><Input name="note" maxLength={500} /></Field>
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Memproses…" : "Terima pengembalian"}</button>
        <Note m={msg} />
      </form>
      {log.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
          {log.map((r) => <li key={r.itemId + r.loanId} className="flex items-center justify-between gap-3 py-2"><span><Link className="link" href={`/panel/pinjaman/${r.loanId}`}>{r.title}</Link> <span className="text-soft">{r.inventoryCode}, {r.memberName}</span></span>{r.lateDays > 0 ? <span className="whitespace-nowrap font-semibold text-bad">{r.lateDays} hari</span> : <Badge v={r.copyStatus} />}</li>)}
        </ul>
      )}
    </Card>
  );
}
