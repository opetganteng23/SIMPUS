/** Server untuk uji E2E: MongoDB sekali pakai + data contoh + build produksi. Tidak menyentuh .mongodb/data. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { mongoBinary } from "./mongo-dev";

const rs = await MongoMemoryReplSet.create({ binary: mongoBinary, replSet: { count: 1, storageEngine: "wiredTiger", ip: "127.0.0.1" } });
const env = { ...process.env, MONGODB_URI: rs.getUri("simpus_e2e") };
// Harus asinkron: spawnSync akan memblokir pembacaan log mongod dan membuatnya macet.
const seed = spawn(process.execPath, ["--import", "tsx", "scripts/seed.ts"], { stdio: "inherit", env: { ...env, SIMPUS_SEED: "uji" } });
const [code] = await once(seed, "exit");
if (code !== 0) process.exit(1);
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3187"], { stdio: "inherit", env: { ...env, NODE_ENV: "production", COOKIE_SECURE: "false" } });
const stop = async () => { next.kill(); await rs.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
export {};
