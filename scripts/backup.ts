/** npm run backup [folder]  Butuh BACKUP_KEY. Simpan kuncinya terpisah dari berkas backup. */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { connection, disconnect } from "../src/lib/db";
import { backupKey, writeBackup } from "./backup-lib";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const dir = path.resolve(process.argv[2] ?? "backups");
mkdirSync(dir, { recursive: true });
const secret = backupKey();
const { client, db } = await connection();
const file = path.join(dir, `simpus-${new Date().toISOString().replace(/[:.]/g, "-")}.bak`);
const counts = await writeBackup(client, db, file, secret);
console.log(`Backup selesai: ${file}\n${JSON.stringify(counts)}`);
await disconnect();
