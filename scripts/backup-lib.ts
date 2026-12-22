import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { open, rename, stat } from "node:fs/promises";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import { BSON, type Db, type MongoClient } from "mongodb";

/**
 * Format berkas: MAGIC(8) | IV(12) | gzip(JSON Lines EJSON) terenkripsi AES-256-GCM | TAG(16).
 * Semua koleksi dibaca dari satu snapshot sehingga transaksi yang sedang berjalan tidak terpotong.
 */
const MAGIC = Buffer.from("SIMPUSB1");
const SKIP = new Set(["sessions", "login_attempts"]);
const key = (secret: string) => createHash("sha256").update(secret).digest();
export function backupKey() {
  const k = process.env.BACKUP_KEY;
  if (!k || k.length < 32) throw new Error("BACKUP_KEY belum diatur (minimal 32 karakter acak).");
  return k;
}

export async function writeBackup(client: MongoClient, db: Db, file: string, secret: string) {
  const counts: Record<string, number> = {};
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((x) => x.name).filter((n) => !SKIP.has(n) && !n.startsWith("system.")).sort();
  const session = client.startSession({ snapshot: true });
  async function* lines() {
    for (const n of names) {
      counts[n] = 0;
      for await (const d of db.collection(n).find({}, { session })) {
        counts[n]++;
        yield BSON.EJSON.stringify({ c: n, d }, { relaxed: false }) + "\n";
      }
    }
    yield JSON.stringify({ end: counts }) + "\n";
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const tmp = `${file}.sebagian`;
  const out = createWriteStream(tmp);
  out.write(Buffer.concat([MAGIC, iv]));
  try {
    await pipeline(Readable.from(lines()), createGzip(), cipher, out);
  } finally {
    await session.endSession();
  }
  const fh = await open(tmp, "a");
  await fh.write(cipher.getAuthTag());
  await fh.close();
  await rename(tmp, file); // nama akhir hanya muncul bila berkas lengkap
  return counts;
}

async function readLines(file: string, secret: string, onLine: (l: string) => Promise<void>) {
  const { size } = await stat(file);
  const fh = await open(file, "r");
  const head = Buffer.alloc(20);
  const tag = Buffer.alloc(16);
  await fh.read(head, 0, 20, 0);
  await fh.read(tag, 0, 16, size - 16);
  await fh.close();
  if (!head.subarray(0, 8).equals(MAGIC)) throw new Error("Berkas ini bukan backup SIMPUS.");
  const dec = createDecipheriv("aes-256-gcm", key(secret), head.subarray(8, 20));
  dec.setAuthTag(tag);
  const gun = createGunzip();
  const done = pipeline(createReadStream(file, { start: 20, end: size - 17 }), dec, gun);
  done.catch(() => {}); // galat dilempar ulang oleh await di bawah
  try {
    for await (const l of createInterface({ input: gun, crlfDelay: Infinity })) await onLine(l);
  } finally {
    await done.catch(() => { throw new Error("Backup rusak atau BACKUP_KEY salah."); });
  }
}

/** Seluruh berkas diverifikasi lebih dulu sebelum satu dokumen pun ditulis. Target wajib kosong. */
export async function restoreBackup(db: Db, file: string, secret: string) {
  let expected: Record<string, number> | null = null;
  await readLines(file, secret, async (l) => {
    if (l.startsWith('{"end"')) expected = JSON.parse(l).end;
  });
  if (!expected) throw new Error("Backup tidak lengkap.");
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray())
    if (await db.collection(name).findOne({})) throw new Error(`Database "${db.databaseName}" tidak kosong. Pulihkan ke database baru.`);
  let batch: { c: string; d: object }[] = [];
  const flush = async () => {
    const by = Map.groupBy(batch, (x) => x.c);
    for (const [n, docs] of by) await db.collection(n).insertMany(docs.map((x) => x.d));
    batch = [];
  };
  await readLines(file, secret, async (l) => {
    if (l.startsWith('{"end"')) return;
    batch.push(BSON.EJSON.parse(l, { relaxed: false }));
    if (batch.length >= 500) await flush();
  });
  await flush();
  for (const [n, want] of Object.entries(expected as Record<string, number>)) {
    const got = await db.collection(n).countDocuments();
    if (got !== want) throw new Error(`Jumlah ${n} tidak cocok: ${got} dari ${want}.`);
  }
  return expected as Record<string, number>;
}
