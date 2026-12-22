import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { mongoBinary } from "../scripts/mongo-dev";
import type { TestProject } from "vitest/node";

/** MongoDB sekali pakai untuk pengujian; tidak menyentuh data pengembangan di .mongodb/data. */
export default async function setup(project: TestProject) {
  const rs = await MongoMemoryReplSet.create({
    binary: mongoBinary,
    replSet: { count: 1, storageEngine: "wiredTiger", ip: "127.0.0.1" },
  });
  project.provide("mongoUri", rs.getUri());
  return () => rs.stop();
}
declare module "vitest" { export interface ProvidedContext { mongoUri: string } }
