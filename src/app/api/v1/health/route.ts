import { connection } from "@/lib/db";

export async function GET() {
  try {
    await (await connection()).db.command({ ping: 1 });
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "database tidak terhubung" }, { status: 503 });
  }
}
