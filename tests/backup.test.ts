import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { connection, ensureIndexes } from "@/lib/db";
import { checkout } from "@/lib/services/circulation";
import { restoreBackup, writeBackup } from "../scripts/backup-lib";
import { makeWorld, setupDb } from "./helpers";

setupDb();
const KEY = "kunci-uji-".repeat(4);

it("backup terenkripsi dapat dipulihkan utuh; berkas rusak dan target berisi ditolak", async () => {
  const w = await makeWorld();
  await w.policy({});
  const [m, b] = [await w.member({ name: "Nama Unik Backup" }), await w.book(2)];
  await checkout(w.admin, { memberId: m._id, codes: [b.copies[0].inventoryCode], draft: false });
  const { client, db } = await connection();
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), "simpus-")), "a.bak");
  const counts = await writeBackup(client, db, file, KEY);
  expect(counts).toMatchObject({ members: 1, item_copies: 2, loan_items: 1 });
  expect(readFileSync(file).includes("Nama Unik")).toBe(false);

  const target = client.db(`${db.databaseName}_r`);
  await expect(restoreBackup(target, file, "salah".repeat(8))).rejects.toThrow(/rusak|salah/);
  await restoreBackup(target, file, KEY);
  await ensureIndexes(target);
  for (const n of Object.keys(counts)) {
    const all = (d: typeof db) => d.collection(n).find().sort({ _id: 1 }).toArray();
    expect(await all(target)).toEqual(await all(db)); // termasuk tipe Date
  }
  await expect(restoreBackup(target, file, KEY)).rejects.toThrow(/tidak kosong/);
  await expect(restoreBackup(db, file, KEY)).rejects.toThrow(/tidak kosong/);
  const bytes = readFileSync(file);
  bytes[60] ^= 1;
  writeFileSync(`${file}2`, bytes);
  await expect(restoreBackup(client.db(`${db.databaseName}_x`), `${file}2`, KEY)).rejects.toThrow();
  await target.dropDatabase();
});
