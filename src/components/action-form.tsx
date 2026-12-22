"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";

export async function send(method: string, url: string, body?: unknown): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; message: string }> {
  try {
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const j = await r.json();
    if (r.ok) return { ok: true, data: j.data ?? {} };
    if (r.status === 401 && j.error.code === "BELUM_LOGIN") window.location.assign("/login");
    return { ok: false, message: j.error.message };
  } catch {
    return { ok: false, message: "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi." };
  }
}
/** Kotak centang tunggal menjadi boolean; data-array menjadi daftar; "extra.X" menjadi objek bersarang. */
function serialize(form: HTMLFormElement) {
  const out: Record<string, unknown> = {};
  const set = (name: string, v: unknown) => {
    const [a, ...rest] = name.split(".");
    if (rest.length) out[a] = { ...(out[a] as object), [rest.join(".")]: v };
    else out[a] = v;
  };
  for (const el of form.elements) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) || !el.name || el.disabled) continue;
    if (el instanceof HTMLInputElement && el.type === "checkbox") {
      if (el.dataset.array !== undefined) {
        const list = (out[el.name] as unknown[]) ?? [];
        out[el.name] = el.checked ? [...list, el.dataset.number !== undefined ? Number(el.value) : el.value] : list;
      } else set(el.name, el.checked);
    } else if (!(el instanceof HTMLInputElement && el.type === "radio" && !el.checked)) set(el.name, el.value);
  }
  return out;
}

interface Props {
  method?: "POST" | "PATCH"; action: string; submit: string; children?: ReactNode; className?: string; danger?: boolean; plain?: boolean;
  success?: string; confirm?: string; fixed?: Record<string, unknown>; reset?: boolean;
  /** Pindah halaman setelah berhasil; "{_id}" diganti dengan nilai dari jawaban server. */
  redirectTo?: string;
  /** Kolom jawaban yang ditampilkan satu kali, mis. kata sandi sementara. */
  reveal?: [string, string][];
}
export function ActionForm({ method = "POST", action, submit, children, className = "space-y-4", danger, plain, success = "Tersimpan.", confirm, fixed, reset, redirectTo, reveal }: Props) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [shown, setShown] = useState<[string, string][] | null>(null);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true);
    setMsg(null);
    setShown(null);
    const r = await send(method, action, { ...serialize(e.currentTarget), ...fixed });
    if (!r.ok) {
      setBusy(false);
      return setMsg({ ok: false, text: r.message });
    }
    const to = r.data.redirect ?? redirectTo?.replace(/\{(\w+)\}/g, (_, k) => String(r.data[k]));
    if (typeof to === "string") return window.location.assign(to);
    setBusy(false);
    setMsg({ ok: true, text: success });
    if (reveal) setShown(reveal.filter(([k]) => r.data[k]).map(([k, l]) => [l, String(r.data[k])]));
    if (reset) ref.current?.reset();
    router.refresh();
  }
  return (
    <form ref={ref} onSubmit={onSubmit} className={className} noValidate={false}>
      {children}
      <button disabled={busy} className={`btn ${danger ? "btn-danger" : plain ? "btn-plain" : "btn-primary"}`}>{busy ? "Memproses…" : submit}</button>
      <div role="status" aria-live="polite" className="empty:hidden">
        {msg && <p className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-brand-tint text-brand-dark" : "bg-bad-tint text-bad"}`}>{msg.text}</p>}
        {shown?.length ? (
          <dl className="mt-2 rounded-md border border-brand p-3 text-sm">
            {shown.map(([l, v]) => <div key={l} className="flex flex-wrap gap-x-2"><dt className="text-soft">{l}:</dt><dd className="select-all break-all font-mono font-bold">{v}</dd></div>)}
            <p className="mt-2 text-xs text-soft">Catat sekarang. Informasi ini hanya ditampilkan satu kali.</p>
          </dl>
        ) : null}
      </div>
    </form>
  );
}
export function LogoutButton() {
  return <button className="btn btn-plain" onClick={async () => { await send("POST", "/api/v1/auth/logout"); window.location.assign("/"); }}>Keluar</button>;
}
