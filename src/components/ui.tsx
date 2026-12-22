import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { label } from "@/lib/labels";

export function PageHead({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-balance">{title}</h1>
        {sub && <p className="mt-1 text-sm text-soft">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
export function Card({ title, children, className = "" }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-line bg-white p-4 sm:p-5 ${className}`}>
      {title && <h2 className="mb-3 text-base font-bold">{title}</h2>}
      {children}
    </section>
  );
}
const TONE: Record<string, string> = {
  TERSEDIA: "bg-brand-tint text-brand-dark", AKTIF: "bg-brand-tint text-brand-dark", DIKEMBALIKAN: "bg-brand-tint text-brand-dark", SUKSES: "bg-brand-tint text-brand-dark",
  DIPINJAM: "bg-warn-tint text-warn", DIRESERVASI: "bg-warn-tint text-warn", DIAJUKAN: "bg-warn-tint text-warn", DIPROSES: "bg-warn-tint text-warn",
  TERLAMBAT: "bg-bad-tint text-bad", HILANG: "bg-bad-tint text-bad", RUSAK: "bg-bad-tint text-bad", DIBLOKIR: "bg-bad-tint text-bad", TERKUNCI: "bg-bad-tint text-bad", GAGAL: "bg-bad-tint text-bad",
};
export const Badge = ({ v }: { v: string }) => <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${TONE[v] ?? "bg-paper text-soft"}`}>{label(v)}</span>;

export function Field({ label: l, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block font-semibold">{l}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-soft">{hint}</span>}
    </label>
  );
}
export const Input = ({ className = "", ...p }: ComponentProps<"input">) => <input className={`input ${className}`} {...p} />;
export const Textarea = (p: ComponentProps<"textarea">) => <textarea rows={3} className="input" {...p} />;
export function Select({ options, empty, ...p }: ComponentProps<"select"> & { options: (readonly [string, string])[]; empty?: string }) {
  return (
    <select className="input" {...p}>
      {empty !== undefined && <option value="">{empty}</option>}
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
export function Check({ label: l, ...p }: ComponentProps<"input"> & { label: string }) {
  return <label className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" {...p} />{l}</label>;
}
export function Table({ head, children, empty, caption }: { head: string[]; children: ReactNode[]; empty: string; caption: string }) {
  if (!children.length) return <p className="rounded-lg border border-dashed border-line bg-white p-6 text-center text-sm text-soft">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-white" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full text-left text-sm [&_td]:px-3 [&_td]:py-2.5 [&_tr+tr]:border-t [&_tr]:border-line">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line bg-paper text-xs text-soft"><tr>{head.map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
        <tbody className="tabular-nums">{children}</tbody>
      </table>
    </div>
  );
}
export function Pager({ page, total, limit, params, base }: { page: number; total: number; limit: number; base: string; params: Record<string, string | undefined> }) {
  const last = Math.max(1, Math.ceil(total / limit));
  const href = (p: number) => `${base}?${new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter((e): e is [string, string] => !!e[1]))}`;
  return (
    <nav aria-label="Halaman" className="mt-3 flex items-center justify-between text-sm text-soft">
      <span>{total} data{last > 1 && `, halaman ${page} dari ${last}`}</span>
      {last > 1 && <span className="flex gap-2">{page > 1 && <Link className="btn btn-plain" href={href(page - 1)}>Sebelumnya</Link>}{page < last && <Link className="btn btn-plain" href={href(page + 1)}>Berikutnya</Link>}</span>}
    </nav>
  );
}
export function Stat({ label: l, value, href, bad }: { label: string; value: number; href?: string; bad?: boolean }) {
  const inner = <><span className="block text-sm text-soft">{l}</span><span className={`text-2xl font-bold tabular-nums ${bad && value ? "text-bad" : ""}`}>{value.toLocaleString("id-ID")}</span></>;
  const cls = "block rounded-lg border border-line bg-white p-4";
  return href ? <Link href={href} className={`${cls} hover:border-brand`}>{inner}</Link> : <div className={cls}>{inner}</div>;
}
export function Details({ title, children }: { title: string; children: ReactNode }) {
  return <details className="rounded-lg border border-line bg-white p-4 sm:p-5"><summary className="font-bold">{title}</summary><div className="mt-4">{children}</div></details>;
}
export type SP = Promise<Record<string, string | string[] | undefined>>;
export const flat = async (sp: SP) => Object.fromEntries(Object.entries(await sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])) as Record<string, string | undefined>;
export const pageNum = (v: string | undefined) => (v && /^\d{1,6}$/.test(v) ? +v : 1);
