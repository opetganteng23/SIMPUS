import type { ClientSession, Collection } from "mongodb";
import { cols, isDup, newId, type Cols } from "../db";
import { notFound } from "../errors";
import type { Actor, AuditLog, Tenant } from "../types";

export async function findOwned<D extends { _id: string; tenantId: string }>(
  col: Collection<D>, tenantId: string, id: string, label: string, session?: ClientSession,
): Promise<D> {
  // Setiap relasi divalidasi bersama tenantId agar data lintas institusi tidak tercampur.
  const doc = await col.findOne({ _id: id, tenantId } as never, { session });
  if (!doc) throw notFound(label);
  return doc as D;
}
export async function getTenant(tenantId: string, session?: ClientSession): Promise<Tenant> {
  const t = await (await cols()).tenants.findOne({ _id: tenantId }, { session });
  if (!t) throw notFound("Institusi");
  return t;
}

type AuditInput = {
  action: string; entityType: string; entityId?: string | null; branchId?: string | null;
  reason?: string | null; result?: "SUKSES" | "GAGAL"; meta?: Record<string, unknown>;
};
/** Audit log hanya pernah ditambah; tidak ada fungsi ubah/hapus di aplikasi. */
export async function audit(c: Cols, actor: Pick<Actor, "userId" | "name" | "tenantId" | "requestId"> | null, tenantId: string | null, a: AuditInput, session?: ClientSession) {
  const doc: AuditLog = {
    _id: newId(), tenantId, actorUserId: actor?.userId ?? null, actorName: actor?.name ?? "(tidak dikenal)",
    action: a.action, entityType: a.entityType, entityId: a.entityId ?? null, branchId: a.branchId ?? null,
    timestamp: new Date(), result: a.result ?? "SUKSES", reason: a.reason ?? null,
    meta: { ...a.meta, ...(actor?.requestId ? { requestId: actor.requestId } : {}) },
  };
  await c.audit.insertOne(doc, { session });
}

/** Nomor urut atomik. Sengaja di luar transaksi; celah nomor diperbolehkan. */
export async function nextSeq(key: string, by = 1): Promise<number> {
  const c = await cols();
  for (let i = 0; ; i++) {
    try {
      const r = await c.counters.findOneAndUpdate({ _id: key }, { $inc: { value: by } }, { upsert: true, returnDocument: "after" });
      return r!.value;
    } catch (e) {
      if (!isDup(e) || i > 3) throw e;
    }
  }
}
export const PAGE_SIZE = 25;
export const paging = (page?: number, limit?: number) => {
  const l = Math.min(Math.max(limit ?? PAGE_SIZE, 1), 100);
  const p = Math.max(page ?? 1, 1);
  return { page: p, limit: l, skip: (p - 1) * l };
};
/** Bidang yang berubah, untuk metadata audit. Hanya nama bidang, bukan isinya, agar log tidak memuat data pribadi. */
export const changedFields = (o: object) => Object.entries(o).filter(([, v]) => v !== undefined).map(([k]) => k);
