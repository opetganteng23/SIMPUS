export const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const tokenize = (s: string) => [...new Set(normalize(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean))];
export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const compactIsbn = (s: string) => s.replace(/[\s-]/g, "").toUpperCase();

export function isValidIsbn(raw: string): boolean {
  const s = compactIsbn(raw);
  if (/^\d{9}[\dX]$/.test(s)) return [...s].reduce((n, c, i) => n + (c === "X" ? 10 : +c) * (10 - i), 0) % 11 === 0;
  if (/^\d{13}$/.test(s)) return [...s].reduce((n, c, i) => n + +c * (i % 2 ? 3 : 1), 0) % 10 === 0;
  return false;
}
/** Kata kunci pencarian; ISBN bertanda hubung diperlakukan sebagai satu token. */
export function queryTokens(q: string): string[] {
  const c = compactIsbn(q);
  return /^(\d{9}[\dX]|\d{13})$/.test(c) ? [c.toLowerCase()] : tokenize(q).slice(0, 8);
}
/** Contoh format: "AGT-{YYYY}-{SEQ4}" */
export const formatCode = (fmt: string, seq: number, year: number) =>
  fmt.replace("{YYYY}", String(year)).replace(/\{SEQ(\d)\}/, (_, n) => String(seq).padStart(+n, "0"));
