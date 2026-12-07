import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts } from "@/db/schema";
import { ensureDb } from "@/db/ensure";

export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const cls = url.searchParams.get("class");
  const rows = cls
    ? await db.select().from(attempts).where(eq(attempts.classSection, cls)).orderBy(desc(attempts.createdAt)).limit(500)
    : await db.select().from(attempts).orderBy(desc(attempts.createdAt)).limit(500);
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  await ensureDb();
  const body = await req.json();
  if (!body.studentName || !body.activityId) {
    return NextResponse.json({ error: "بيانات ناقصة" }, { status: 400 });
  }
  const [row] = await db
    .insert(attempts)
    .values({
      studentName: String(body.studentName).slice(0, 80),
      classSection: String(body.classSection || "سادس أ"),
      activityId: String(body.activityId),
      activityTitle: String(body.activityTitle || body.activityId),
      activityType: String(body.activityType || "نشاط"),
      score: Number(body.score) || 0,
      total: Number(body.total) || 0,
      answers: body.answers ?? null,
    })
    .returning();
  return NextResponse.json(row, { status: 201 });
}

export async function DELETE() {
  await db.delete(attempts);
  return NextResponse.json({ ok: true });
}
