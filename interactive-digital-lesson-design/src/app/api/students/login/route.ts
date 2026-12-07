import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { students } from "@/db/schema";
import { ensureDb } from "@/db/ensure";

/** تسجيل دخول الطالب أو تحديث نشاطه المباشر وجهازه لمتابعة المعلم من أي جهاز */
export async function POST(req: Request) {
  await ensureDb();
  const body = await req.json();
  const name = String(body.studentName || "").trim().slice(0, 80);
  const cls = String(body.classSection || "سادس أ").trim();
  const currentActivity = body.currentActivity
    ? String(body.currentActivity).slice(0, 140)
    : undefined;
  const deviceInfo = body.deviceInfo ? String(body.deviceInfo).slice(0, 60) : undefined;

  if (name.length < 2 || !cls) {
    return NextResponse.json({ error: "اكتب اسمك واختر الشعبة" }, { status: 400 });
  }
  const existing = await db
    .select()
    .from(students)
    .where(and(eq(students.studentName, name), eq(students.classSection, cls)));
  if (existing.length) {
    const [row] = await db
      .update(students)
      .set({
        lastLoginAt: new Date(),
        ...(currentActivity ? { currentActivity } : {}),
        ...(deviceInfo ? { deviceInfo } : {}),
      })
      .where(eq(students.id, existing[0].id))
      .returning();
    return NextResponse.json({ student: row, isNew: false });
  }
  const [row] = await db
    .insert(students)
    .values({
      studentName: name,
      classSection: cls,
      studentCode: "",
      currentActivity: currentActivity || "دخل الدرس التفاعلي",
      deviceInfo: deviceInfo || "متصفح ويب",
    })
    .returning();
  return NextResponse.json({ student: row, isNew: true }, { status: 201 });
}

/** قائمة الطلاب المسجلين وحالتهم الحية — للوحة المعلم من أي جهاز */
export async function GET() {
  await ensureDb();
  const rows = await db.select().from(students).orderBy(desc(students.lastLoginAt)).limit(300);
  return NextResponse.json(rows);
}
