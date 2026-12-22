/** npm run restore -- <berkas> <nama-database-baru>  Tidak pernah menimpa database yang berisi. */
import { existsSync } from "node:fs";
import { connection, disconnect, ensureIndexes } from "../src/lib/db";
import { backupKey, restoreBackup } from "./backup-lib";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const [file, name] = process.argv.slice(2);
if (!file || !name) throw new Error("Pemakaian: npm run restore -- <berkas> <nama-database-baru>");
const { client } = await connection();
const db = client.db(name);
const counts = await restoreBackup(db, file, backupKey());
await ensureIndexes(db);
console.log(`Pemulihan ke "${name}" selesai dan jumlah dokumen cocok.\n${JSON.stringify(counts)}`);
await disconnect();
