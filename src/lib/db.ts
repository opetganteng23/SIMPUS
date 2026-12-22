import { MongoClient, type ClientSession, type Db, type Collection } from "mongodb";
import type * as T from "./types";

const DEV_URI = "mongodb://127.0.0.1:27027/simpus?replicaSet=simpus";
interface Conn { client: MongoClient; db: Db }
const g = globalThis as unknown as { __simpus?: Promise<Conn> };

async function connect(uri: string, dbName?: string): Promise<Conn> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, ignoreUndefined: true });
  await client.connect();
  const db = client.db(dbName);
  await ensureIndexes(db);
  return { client, db };
}

/** Sambungan bersama. Uji otomatis dapat memanggilnya lebih dulu dengan URI sendiri. */
export function connection(uri?: string, dbName?: string): Promise<Conn> {
  if (!g.__simpus) {
    const target = uri ?? process.env.MONGODB_URI ?? (process.env.NODE_ENV === "production" ? "" : DEV_URI);
    if (!target) return Promise.reject(new Error("MONGODB_URI belum diatur."));
    g.__simpus = connect(target, dbName).catch((e) => {
      g.__simpus = undefined;
      throw e;
    });
  }
  return g.__simpus;
}
export async function disconnect() {
  const c = g.__simpus;
  g.__simpus = undefined;
  if (c) await (await c).client.close();
}

export interface Counter { _id: string; value: number }
export interface LoginAttempt { _id: string; count: number; expiresAt: Date }

export async function cols() {
  const { db } = await connection();
  return collections(db);
}
export function collections(db: Db) {
  const c = <D extends { _id: string }>(n: string): Collection<D> => db.collection<D>(n);
  return {
    tenants: c<T.Tenant>("tenants"),
    branches: c<T.Branch>("branches"),
    users: c<T.User>("users"),
    sessions: c<T.Session>("sessions"),
    memberTypes: c<T.MemberType>("member_types"),
    members: c<T.Member>("members"),
    categories: c<T.Category>("categories"),
    shelves: c<T.Shelf>("shelf_locations"),
    bibs: c<T.Bib>("bibliographic_records"),
    copies: c<T.Copy>("item_copies"),
    copyEvents: c<T.CopyEvent>("item_copy_events"),
    policies: c<T.Policy>("policies"),
    loans: c<T.Loan>("loans"),
    loanItems: c<T.LoanItem>("loan_items"),
    renewals: c<T.Renewal>("renewals"),
    audit: c<T.AuditLog>("audit_logs"),
    counters: c<Counter>("counters"),
    loginAttempts: c<LoginAttempt>("login_attempts"),
  };
}
export type Cols = ReturnType<typeof collections>;

export async function withTx<R>(fn: (c: Cols, session: ClientSession) => Promise<R>): Promise<R> {
  const { client, db } = await connection();
  const c = collections(db);
  return client.withSession((s) =>
    s.withTransaction(() => fn(c, s), { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } }),
  );
}

export async function ensureIndexes(db: Db) {
  const c = collections(db);
  await Promise.all([
    c.tenants.createIndex({ slug: 1 }, { unique: true }),
    c.branches.createIndex({ tenantId: 1, code: 1 }, { unique: true }),
    c.users.createIndex({ tenantId: 1, username: 1 }, { unique: true }),
    c.users.createIndex({ tenantId: 1, email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } }),
    c.users.createIndex({ tenantId: 1, memberId: 1 }, { unique: true, partialFilterExpression: { memberId: { $type: "string" } } }),
    c.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.sessions.createIndex({ userId: 1 }),
    c.loginAttempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.memberTypes.createIndex({ tenantId: 1, name: 1 }, { unique: true }),
    c.members.createIndex({ tenantId: 1, memberNumber: 1 }, { unique: true, partialFilterExpression: { archived: false } }),
    c.members.createIndex({ tenantId: 1, name: 1 }),
    c.categories.createIndex({ tenantId: 1, code: 1 }, { unique: true }),
    c.shelves.createIndex({ tenantId: 1, branchId: 1, code: 1 }, { unique: true }),
    c.bibs.createIndex({ tenantId: 1, searchTokens: 1 }),
    c.bibs.createIndex({ tenantId: 1, isbn: 1 }),
    c.bibs.createIndex({ tenantId: 1, titleSort: 1 }),
    c.copies.createIndex({ tenantId: 1, inventoryCode: 1 }, { unique: true }),
    c.copies.createIndex({ tenantId: 1, barcode: 1 }, { unique: true }),
    c.copies.createIndex({ tenantId: 1, bibId: 1, status: 1 }),
    c.copyEvents.createIndex({ tenantId: 1, copyId: 1, at: -1 }),
    c.policies.createIndex(
      { tenantId: 1, branchId: 1, memberTypeId: 1, categoryId: 1 },
      { unique: true, partialFilterExpression: { active: true } },
    ),
    c.loans.createIndex({ tenantId: 1, number: 1 }, { unique: true }),
    c.loans.createIndex({ tenantId: 1, branchId: 1, createdAt: -1 }),
    // Penjaga terakhir terhadap double-loan: hanya satu item aktif per eksemplar.
    c.loanItems.createIndex({ tenantId: 1, copyId: 1 }, { unique: true, partialFilterExpression: { active: true } }),
    c.loanItems.createIndex({ tenantId: 1, memberId: 1, status: 1, dueAt: 1 }),
    c.loanItems.createIndex({ tenantId: 1, loanId: 1 }),
    c.loanItems.createIndex({ tenantId: 1, checkedOutAt: 1 }),
    c.loanItems.createIndex({ tenantId: 1, returnedAt: 1 }),
    c.renewals.createIndex({ tenantId: 1, at: 1 }),
    c.audit.createIndex({ tenantId: 1, timestamp: -1 }),
  ]);
}

export const newId = () => crypto.randomUUID();
export const isDup = (e: unknown): boolean => typeof e === "object" && e !== null && (e as { code?: number }).code === 11000;
