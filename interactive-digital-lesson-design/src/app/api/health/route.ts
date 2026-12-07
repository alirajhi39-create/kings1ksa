import { db, isNeon, isVercel } from "@/db";
import { sql } from "drizzle-orm";
import { ensureDb } from "@/db/ensure";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDb();
    await db.execute(sql`select 1`);
    return Response.json({
      ok: true,
      database: isNeon ? "Neon PostgreSQL" : "PostgreSQL",
      hosting: isVercel ? "Vercel" : "local",
      tablesReady: true,
    });
  } catch {
    return Response.json({ ok: false, hint: "تحقق من DATABASE_URL (Neon connection string)" }, { status: 500 });
  }
}
