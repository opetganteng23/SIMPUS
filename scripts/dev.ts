/** `npm run dev`: menjalankan MongoDB lokal (bila MONGODB_URI tidak diatur) lalu Next.js. */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { startMongo } from "./mongo-dev";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const mongo = process.env.MONGODB_URI ? null : await startMongo();
if (mongo) console.log(`MongoDB siap: ${mongo.uri}`);
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", process.env.PORT ?? "3200", ...process.argv.slice(2)], {
  stdio: "inherit", env: { ...process.env, ...(mongo ? { MONGODB_URI: mongo.uri } : {}) },
});
let stopping = false;
const stop = async () => {
  if (stopping) return;
  stopping = true;
  next.kill();
  await mongo?.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
next.on("exit", stop);
export {};
