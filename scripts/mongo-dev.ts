/**
 * MongoDB lokal tanpa Docker dan tanpa instalasi sistem.
 * Biner resmi disimpan di .mongodb/bin (diunduh sekali, sekitar 740 MB), data di .mongodb/data.
 * Dijalankan sebagai replica set satu node karena transaksi memerlukannya.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

const ROOT = path.resolve(import.meta.dirname, "..", ".mongodb");
export const mongoBinary = { version: "8.0.4", downloadDir: path.join(ROOT, "bin") };

export async function startMongo() {
  const dbPath = path.join(ROOT, "data");
  mkdirSync(dbPath, { recursive: true });
  const rs = await MongoMemoryReplSet.create({
    binary: mongoBinary,
    instanceOpts: [{ port: Number(process.env.MONGO_PORT ?? 27027), dbPath, storageEngine: "wiredTiger" }],
    replSet: { name: "simpus", count: 1, storageEngine: "wiredTiger", ip: "127.0.0.1" },
  });
  return { uri: rs.getUri("simpus"), stop: () => rs.stop({ doCleanup: false }) }; // data tidak dihapus
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  startMongo().then(({ uri, stop }) => {
    console.log(`MongoDB siap: ${uri}`);
    const bye = () => void stop().then(() => process.exit(0));
    process.on("SIGINT", bye);
    process.on("SIGTERM", bye);
    if (process.argv.includes("--check")) bye();
  }).catch((e) => {
    console.error("MongoDB gagal dijalankan:", e.message);
    process.exit(1);
  });
}
