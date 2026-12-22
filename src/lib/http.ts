import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, badRequest, forbidden, unauthorized } from "./errors";
import { resolveSession, type SessionUser } from "./services/auth";
import { COOKIE } from "./session";
import type { Actor } from "./types";

type Params = Record<string, string>;
interface Base<B> { req: NextRequest; params: Params; body: B; query: Record<string, string>; ip: string; requestId: string }
type Access = "public" | "session" | "tenant";
type ActorFor<A extends Access> = A extends "public" ? SessionUser | null : A extends "session" ? SessionUser : Actor;

/** Di belakang reverse proxy, entri terakhir X-Forwarded-For ditulis oleh proxy itu sendiri. */
const clientIp = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "lokal";

const hits = new Map<string, { n: number; until: number }>();
function rateLimit(key: string, max = 300) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.until < now) hits.set(key, { n: 1, until: now + 60_000 });
  else if (++h.n > max) throw new AppError(429, "TERLALU_BANYAK_PERMINTAAN", "Terlalu banyak permintaan. Coba lagi sebentar.");
}
/** Proteksi CSRF: browser selalu mengirim Origin pada permintaan yang mengubah data. */
function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  if (!origin) {
    if (site && site !== "same-origin") throw forbidden("Permintaan lintas situs ditolak.");
    return;
  }
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!URL.canParse(origin) || new URL(origin).host !== host) throw forbidden("Permintaan lintas situs ditolak.");
}

export function api<A extends Access, S extends z.ZodType = z.ZodUndefined>(
  access: A, schema: S | null, fn: (ctx: Base<z.output<S>> & { actor: ActorFor<A> }) => Promise<unknown>, opts: { allowPasswordChange?: boolean } = {},
) {
  return async (req: NextRequest, ctx: { params: Promise<Params> }): Promise<Response> => {
    const requestId = crypto.randomUUID();
    try {
      const ip = clientIp(req);
      const token = req.cookies.get(COOKIE)?.value;
      rateLimit(`ip:${ip}`, 1500); // longgar karena satu perpustakaan sering berbagi satu IP
      rateLimit(token ? `s:${token}` : `anon:${ip}`);
      if (req.method !== "GET") assertSameOrigin(req);
      const actor = await resolveSession(token);
      if (access !== "public") {
        if (!actor) throw unauthorized();
        if (actor.mustChangePassword && !opts.allowPasswordChange) throw new AppError(403, "WAJIB_GANTI_SANDI", "Ganti kata sandi sementara terlebih dahulu.");
        if (access === "tenant" && !actor.tenantId) throw forbidden();
        actor.requestId = requestId;
      }
      let body: unknown;
      if (schema) {
        if (!req.headers.get("content-type")?.includes("application/json")) throw badRequest("Isi permintaan harus berformat JSON.");
        const raw = await req.json().catch(() => { throw badRequest("JSON tidak valid."); });
        const r = schema.safeParse(raw);
        if (!r.success) {
          const issues = r.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
          throw badRequest(issues.map((i) => `${i.field ? `${i.field}: ` : ""}${i.message}`).join("; "), issues);
        }
        body = r.data;
      }
      const result = await fn({ req, params: await ctx.params, body: body as z.output<S>, query: Object.fromEntries(req.nextUrl.searchParams), ip, requestId, actor: actor as ActorFor<A> });
      if (result instanceof Response) return result;
      return Response.json({ data: result ?? null, meta: { requestId } }, { status: req.method === "POST" ? 201 : 200, headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof AppError) return Response.json({ error: { code: e.code, message: e.message, details: e.details }, requestId }, { status: e.status });
      // Hanya jenis galat dan requestId yang dicatat; isi permintaan dapat memuat data pribadi.
      console.error(JSON.stringify({ level: "error", requestId, method: req.method, path: req.nextUrl.pathname, error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }));
      return Response.json({ error: { code: "KESALAHAN_INTERNAL", message: "Terjadi kesalahan di server. Coba lagi." }, requestId }, { status: 500 });
    }
  };
}
export const num = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
