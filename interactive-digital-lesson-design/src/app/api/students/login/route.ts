import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { students } from "@/db/schema";
import { ensureDb } from "@/db/ensure";

/** تسجيل دخول الطالب: إنشاء حسابه أو تحديث آخر دخول */
export async function POST(req: Request) {
  await ensureDb();
  const body = await req.json();
  const name = String(body.studentName || "").trim();
  const cls = String(body.classSection || "").trim();
  const code = String(body.studentCode || "").trim().slice(0, 12);
  if (name.length < 3 || !cls) {
    return NextResponse.json({ error: "اكتب اسمك الكامل واختر الشعبة" }, { status: 400 });
  }
  const existing = await db
    .select()
    .from(students)
    .where(and(eq(students.studentName, name), eq(students.classSection, cls)));
  if (existing.length) {
    const [row] = await db
      .update(students)
      .set({ lastLoginAt: new Date(), ...(code ? { studentCode: code } : {}) })
      .where(eq(students.id, existing[0].id))
      .returning();
    return NextResponse.json({ student: row, isNew: false });
  }
  const [row] = await db.insert(students).values({ studentName: name, classSection: cls, studentCode: code }).returning();
  return NextResponse.json({ student: row, isNew: true }, { status: 201 });
}

/** قائمة الطلاب المسجلين — للوحة المعلم */
export async function GET() {
  await ensureDb();
  const rows = await db.select().from(students).orderBy(desc(students.lastLoginAt)).limit(300);
  return NextResponse.json(rows);
}
