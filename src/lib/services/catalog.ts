import type { z } from "zod";
import { cols, isDup, newId, withTx } from "../db";
import { badRequest, conflict, notFound, unprocessable } from "../errors";
import { branchFilter, can, requireBranch, requirePerm } from "../rbac";
import { compactIsbn, escapeRegex, formatCode, normalize, queryTokens, tokenize } from "../text";
import type { Actor, Bib, Copy, CopyEvent, CopyStatus } from "../types";
import { audit, changedFields, findOwned, getTenant, nextSeq, paging } from "./common";
import type { bibCreate, bibUpdate, copyCreate, copyUpdate } from "./schemas";

type BibFields = Pick<Bib, "title" | "subtitle" | "creators" | "publisher" | "isbn" | "issn" | "subjects" | "keywords" | "classification">;
const buildTokens = (b: BibFields, categoryName: string) =>
  tokenize([b.title, b.subtitle, b.creators.map((x) => x.name).join(" "), b.publisher, b.subjects.join(" "), b.keywords.join(" "), b.classification, categoryName].join(" "))
    .concat([b.isbn, b.issn].filter((x): x is string => !!x).map((x) => compactIsbn(x).toLowerCase()));

async function checkIsbn(actor: Actor, isbn: string | null | undefined, allow: boolean, exceptId?: string) {
  if (!isbn || allow) return;
  const dup = await (await cols()).bibs.findOne({ tenantId: actor.tenantId, isbn, ...(exceptId ? { _id: { $ne: exceptId } } : {}) });
  if (dup) throw conflict("ISBN_GANDA", `ISBN ini sudah dipakai oleh "${dup.title}". Tambahkan eksemplar pada judul itu, atau centang izinkan ISBN ganda.`, { bibId: dup._id });
}

export async function createBib(actor: Actor, input: z.output<typeof bibCreate>) {
  requirePerm(actor, "catalog:write");
  const cat = await findOwned((await cols()).categories, actor.tenantId, input.categoryId, "Kategori");
  const { allowDuplicateIsbn, ...f } = input;
  const isbn = f.isbn ? compactIsbn(f.isbn) : null;
  await checkIsbn(actor, isbn, allowDuplicateIsbn);
  const now = new Date();
  const base = {
    title: f.title, subtitle: f.subtitle ?? null, creators: f.creators, publisher: f.publisher ?? null, year: f.year ?? null, edition: f.edition ?? null,
    language: f.language ?? null, isbn, issn: f.issn ?? null, description: f.description ?? null, subjects: f.subjects, keywords: f.keywords,
    categoryId: f.categoryId, classification: f.classification ?? null, mediaType: f.mediaType,
  };
  const doc: Bib = { _id: newId(), tenantId: actor.tenantId, ...base, active: true, searchTokens: buildTokens(base, cat.name), titleSort: normalize(f.title), createdAt: now, updatedAt: now };
  await withTx(async (c, s) => {
    await c.bibs.insertOne(doc, { session: s });
    await audit(c, actor, actor.tenantId, { action: "TAMBAH_JUDUL", entityType: "bibliographic_record", entityId: doc._id, meta: { title: doc.title } }, s);
  });
  return doc;
}
export async function updateBib(actor: Actor, id: string, input: z.output<typeof bibUpdate>) {
  requirePerm(actor, "catalog:write");
  const c = await cols();
  const old = await findOwned(c.bibs, actor.tenantId, id, "Judul");
  const { allowDuplicateIsbn, ...f } = input;
  if (f.isbn) {
    f.isbn = compactIsbn(f.isbn);
    if (f.isbn !== old.isbn) await checkIsbn(actor, f.isbn, !!allowDuplicateIsbn, id);
  }
  const patch = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) as Partial<Bib>;
  const next = { ...old, ...patch };
  const cat = await findOwned(c.categories, actor.tenantId, next.categoryId, "Kategori");
  await withTx(async (cx, s) => {
    await cx.bibs.updateOne({ _id: id, tenantId: actor.tenantId }, { $set: { ...patch, searchTokens: buildTokens(next, cat.name), titleSort: normalize(next.title), updatedAt: new Date() } }, { session: s });
    await audit(cx, actor, actor.tenantId, { action: "UBAH_JUDUL", entityType: "bibliographic_record", entityId: id, meta: { fields: changedFields(patch) } }, s);
  });
  return findOwned(c.bibs, actor.tenantId, id, "Judul");
}

export interface CatalogQuery { q?: string; categoryId?: string; branchId?: string; language?: string; year?: number; page?: number; limit?: number }
const HIDDEN: CopyStatus[] = ["DIHAPUS", "HILANG"];

/** Pencarian publik. Hanya mengembalikan metadata dan ketersediaan, tidak pernah data peminjam. */
export async function searchCatalog(tenantId: string, q: CatalogQuery, opts: { includeInactive?: boolean } = {}) {
  const c = await cols();
  const tokens = q.q ? queryTokens(q.q) : [];
  if (q.q?.trim() && !tokens.length) return { rows: [], total: 0, page: 1, limit: paging().limit };
  const filter: Record<string, unknown> = { tenantId };
  if (!opts.includeInactive) filter.active = true;
  if (tokens.length) filter.$and = tokens.map((t) => ({ searchTokens: { $regex: `^${escapeRegex(t)}` } }));
  if (q.categoryId) filter.categoryId = q.categoryId;
  if (q.language) filter.language = q.language;
  if (q.year) filter.year = q.year;
  if (q.branchId) filter._id = { $in: await c.copies.distinct("bibId", { tenantId, branchId: q.branchId, status: { $nin: HIDDEN } }) };
  const pg = paging(q.page, q.limit);
  const [bibs, total] = await Promise.all([
    c.bibs.find(filter).sort({ titleSort: 1 }).skip(pg.skip).limit(pg.limit).toArray(), c.bibs.countDocuments(filter),
  ]);
  const [copies, categories] = await Promise.all([
    c.copies.aggregate<{ _id: string; total: number; available: number }>([
      { $match: { tenantId, bibId: { $in: bibs.map((b) => b._id) }, status: { $nin: HIDDEN } } },
      { $group: { _id: "$bibId", total: { $sum: 1 }, available: { $sum: { $cond: [{ $eq: ["$status", "TERSEDIA"] }, 1, 0] } } } },
    ]).toArray(),
    c.categories.find({ tenantId }).toArray(),
  ]);
  const count = new Map(copies.map((x) => [x._id, x]));
  const cat = new Map(categories.map((x) => [x._id, x.name]));
  return {
    rows: bibs.map((b) => ({
      id: b._id, title: b.title, subtitle: b.subtitle, creators: b.creators, publisher: b.publisher, year: b.year, language: b.language, isbn: b.isbn,
      mediaType: b.mediaType, category: cat.get(b.categoryId) ?? "-", classification: b.classification, active: b.active,
      total: count.get(b._id)?.total ?? 0, available: count.get(b._id)?.available ?? 0,
    })),
    total, page: pg.page, limit: pg.limit,
  };
}
export async function getCatalogDetail(tenantId: string, id: string, opts: { includeInactive?: boolean } = {}) {
  const c = await cols();
  const bib = await c.bibs.findOne({ _id: id, tenantId, ...(opts.includeInactive ? {} : { active: true }) });
  if (!bib) throw notFound("Judul");
  const [copies, branches, shelves, category] = await Promise.all([
    c.copies.find({ tenantId, bibId: id, status: { $nin: HIDDEN } }).sort({ inventoryCode: 1 }).toArray(),
    c.branches.find({ tenantId }).toArray(), c.shelves.find({ tenantId }).toArray(), c.categories.findOne({ _id: bib.categoryId, tenantId }),
  ]);
  const publicBib = { ...bib, tenantId: undefined, searchTokens: undefined, titleSort: undefined };
  return {
    bib: publicBib, category: category?.name ?? "-",
    // Eksemplar yang ditahan ditampilkan sebagai "DIPINJAM" pada katalog publik.
    copies: copies.map((k) => ({
      inventoryCode: k.inventoryCode, status: k.status === "DIRESERVASI" ? ("DIPINJAM" as const) : k.status,
      branch: branches.find((b) => b._id === k.branchId)?.name ?? "-", shelf: shelves.find((x) => x._id === k.shelfId)?.name ?? null,
    })),
  };
}

// ---------- Eksemplar ----------
async function checkShelf(actor: Actor, shelfId: string | null | undefined, branchId: string) {
  if (!shelfId) return;
  const sh = await findOwned((await cols()).shelves, actor.tenantId, shelfId, "Rak");
  if (sh.branchId !== branchId) throw badRequest("Rak yang dipilih berada di cabang lain.");
}
const event = (actor: Actor, copy: Pick<Copy, "_id" | "branchId">, from: string | null, to: string, action: string, reason: string | null): CopyEvent =>
  ({ _id: newId(), tenantId: actor.tenantId, copyId: copy._id, branchId: copy.branchId, from, to, action, reason, actorUserId: actor.userId, at: new Date() });

export async function createCopies(actor: Actor, input: z.output<typeof copyCreate>) {
  requirePerm(actor, "copy:write");
  requireBranch(actor, input.branchId);
  const c = await cols();
  await Promise.all([findOwned(c.bibs, actor.tenantId, input.bibId, "Judul"), findOwned(c.branches, actor.tenantId, input.branchId, "Cabang"), checkShelf(actor, input.shelfId, input.branchId)]);
  if (input.count > 1 && (input.inventoryCode || input.barcode)) throw badRequest("Kode inventaris hanya dapat diisi manual untuk satu eksemplar.");
  let codes: string[];
  if (input.inventoryCode) codes = [input.inventoryCode];
  else {
    const t = await getTenant(actor.tenantId);
    const last = await nextSeq(`copy:${actor.tenantId}`, input.count);
    codes = Array.from({ length: input.count }, (_, i) => formatCode(t.inventoryCodeFormat, last - input.count + 1 + i, new Date().getFullYear()));
  }
  const now = new Date();
  const docs: Copy[] = codes.map((code) => ({
    _id: newId(), tenantId: actor.tenantId, bibId: input.bibId, branchId: input.branchId, shelfId: input.shelfId ?? null, inventoryCode: code,
    barcode: input.barcode ?? code, status: input.status, condition: input.condition, acquiredAt: input.acquiredAt ?? null, source: input.source ?? null, createdAt: now, updatedAt: now,
  }));
  const dup = conflict("NOMOR_INVENTARIS_GANDA", "Nomor inventaris atau barcode sudah dipakai di institusi ini.");
  try {
    await withTx(async (cx, s) => {
      // Barcode dan nomor inventaris dipakai bergantian saat memindai, jadi keduanya tidak boleh saling bertabrakan.
      const all = docs.flatMap((d) => [d.inventoryCode, d.barcode]);
      if (await cx.copies.findOne({ tenantId: actor.tenantId, $or: [{ inventoryCode: { $in: all } }, { barcode: { $in: all } }] }, { session: s })) throw dup;
      await cx.copies.insertMany(docs, { session: s });
      await cx.copyEvents.insertMany(docs.map((d) => event(actor, d, null, d.status, "PENDAFTARAN", null)), { session: s });
      await audit(cx, actor, actor.tenantId, { action: "TAMBAH_EKSEMPLAR", entityType: "bibliographic_record", entityId: input.bibId, branchId: input.branchId, meta: { codes } }, s);
    });
  } catch (e) {
    throw isDup(e) ? dup : e;
  }
  return docs;
}

export async function updateCopy(actor: Actor, id: string, input: z.output<typeof copyUpdate>) {
  requirePerm(actor, "copy:write");
  const c = await cols();
  const copy = await findOwned(c.copies, actor.tenantId, id, "Eksemplar");
  requireBranch(actor, copy.branchId);
  await checkShelf(actor, input.shelfId, copy.branchId);
  const { status, reason, ...rest } = input;
  const moving = status !== undefined && status !== copy.status;
  if (moving) {
    if (status === "DIPINJAM" || status === "DIRESERVASI") throw unprocessable("STATUS_DARI_TRANSAKSI", "Status dipinjam hanya dapat berubah melalui peminjaman.");
    if (copy.status === "DIPINJAM" || copy.status === "DIRESERVASI") throw conflict("SEDANG_DIPINJAM", "Eksemplar sedang dipinjam. Proses pengembalian atau nyatakan hilang dari transaksinya.");
    if (!reason || reason.length < 5) throw badRequest("Alasan perubahan status wajib diisi (minimal 5 karakter).");
    if ((status === "DIHAPUS" || copy.status === "DIHAPUS") && !can(actor, "copy:dispose")) throw unprocessable("PERLU_PERSETUJUAN", "Penghapusan koleksi hanya dapat dilakukan kepala perpustakaan atau admin.");
  }
  try {
    await withTx(async (cx, s) => {
      if (rest.barcode && rest.barcode !== copy.barcode && (await cx.copies.findOne({ tenantId: actor.tenantId, _id: { $ne: id }, $or: [{ inventoryCode: rest.barcode }, { barcode: rest.barcode }] }, { session: s })))
        throw conflict("BARCODE_GANDA", "Barcode sudah dipakai eksemplar lain.");
      const r = await cx.copies.updateOne({ _id: id, tenantId: actor.tenantId, status: copy.status }, { $set: { ...rest, ...(moving ? { status } : {}), updatedAt: new Date() } as Partial<Copy> }, { session: s });
      if (!r.matchedCount) throw conflict("EKSEMPLAR_BERUBAH", "Status eksemplar baru saja berubah. Muat ulang lalu coba lagi.");
      if (moving) await cx.copyEvents.insertOne(event(actor, copy, copy.status, status, "UBAH_STATUS", reason ?? null), { session: s });
      await audit(cx, actor, actor.tenantId, { action: moving ? "UBAH_STATUS_EKSEMPLAR" : "UBAH_EKSEMPLAR", entityType: "item_copy", entityId: id, branchId: copy.branchId, reason: reason || null, meta: { inventoryCode: copy.inventoryCode, fields: changedFields(rest), ...(moving ? { from: copy.status, to: status } : {}) } }, s);
    });
  } catch (e) {
    throw isDup(e) ? conflict("BARCODE_GANDA", "Barcode sudah dipakai eksemplar lain.") : e;
  }
  return findOwned(c.copies, actor.tenantId, id, "Eksemplar");
}
export async function listCopies(actor: Actor, q: { bibId?: string; branchId?: string; status?: string; code?: string; page?: number; limit?: number }) {
  requirePerm(actor, "copy:read");
  const c = await cols();
  const filter = {
    tenantId: actor.tenantId, ...branchFilter(actor, q.branchId), ...(q.bibId ? { bibId: q.bibId } : {}), ...(q.status ? { status: q.status as CopyStatus } : {}),
    ...(q.code?.trim() ? { $or: [{ inventoryCode: { $regex: `^${escapeRegex(q.code.trim())}` } }, { barcode: { $regex: `^${escapeRegex(q.code.trim())}` } }] } : {}),
  };
  const pg = paging(q.page, q.limit);
  const [rows, total] = await Promise.all([c.copies.find(filter).sort({ inventoryCode: 1 }).skip(pg.skip).limit(pg.limit).toArray(), c.copies.countDocuments(filter)]);
  const bibs = new Map((await c.bibs.find({ tenantId: actor.tenantId, _id: { $in: rows.map((r) => r.bibId) } }).project<{ _id: string; title: string }>({ title: 1 }).toArray()).map((b) => [b._id, b.title]));
  return { rows: rows.map((r) => ({ ...r, title: bibs.get(r.bibId) ?? "-" })), total, page: pg.page, limit: pg.limit };
}
export async function getCopy(actor: Actor, id: string) {
  requirePerm(actor, "copy:read");
  const c = await cols();
  const copy = await c.copies.findOne({ _id: id, tenantId: actor.tenantId, ...branchFilter(actor) });
  if (!copy) throw notFound("Eksemplar");
  const [bib, events] = await Promise.all([
    findOwned(c.bibs, actor.tenantId, copy.bibId, "Judul"), c.copyEvents.find({ tenantId: actor.tenantId, copyId: id }).sort({ at: -1 }).limit(100).toArray(),
  ]);
  const users = new Map((await c.users.find({ tenantId: actor.tenantId, _id: { $in: events.map((e) => e.actorUserId) } }).project<{ _id: string; name: string }>({ name: 1 }).toArray()).map((u) => [u._id, u.name]));
  return { copy, bib, events: events.map((e) => ({ ...e, actorName: users.get(e.actorUserId) ?? "-" })) };
}
