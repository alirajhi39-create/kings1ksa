import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, competitionEntries, students } from "@/db/schema";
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

/** تعديل اسم الطالب أو شعبته من لوحة المعلم (يحدّث جدول الطلاب + المحاولات + المسابقة) */
export async function PATCH(req: Request) {
  await ensureDb();
  const body = await req.json();
  const oldName = String(body.oldName || "").trim();
  const oldClass = String(body.oldClass || "").trim();
  const newName = String(body.newName || "").trim().slice(0, 80);
  const newClass = String(body.newClass || oldClass || "سادس أ").trim();

  if (!oldName || !oldClass || newName.length < 2) {
    return NextResponse.json(
      { error: "الرجاء كتابة الاسم الجديد بشكل صحيح" },
      { status: 400 }
    );
  }

  // ١) تحديث جميع محاولات الطالب في الأنشطة
  await db
    .update(attempts)
    .set({ studentName: newName, classSection: newClass })
    .where(and(eq(attempts.studentName, oldName), eq(attempts.classSection, oldClass)));

  // ٢) تحديث جميع مشاركات الطالب في المسابقة
  await db
    .update(competitionEntries)
    .set({ studentName: newName, classSection: newClass })
    .where(
      and(
        eq(competitionEntries.studentName, oldName),
        eq(competitionEntries.classSection, oldClass)
      )
    );

  // ٣) تحديث سجل الطالب في جدول الطلاب (أو دمجه إذا كان الاسم الجديد موجودًا)
  const existingTarget = await db
    .select()
    .from(students)
    .where(and(eq(students.studentName, newName), eq(students.classSection, newClass)));

  if (existingTarget.length > 0 && (oldName !== newName || oldClass !== newClass)) {
    await db
      .delete(students)
      .where(and(eq(students.studentName, oldName), eq(students.classSection, oldClass)));
  } else {
    const oldRows = await db
      .select()
      .from(students)
      .where(and(eq(students.studentName, oldName), eq(students.classSection, oldClass)));
    if (oldRows.length > 0) {
      await db
        .update(students)
        .set({
          studentName: newName,
          classSection: newClass,
          lastLoginAt: new Date(),
        })
        .where(eq(students.id, oldRows[0].id));
    } else {
      await db.insert(students).values({
        studentName: newName,
        classSection: newClass,
        studentCode: "",
        currentActivity: "تم تحديث بيانات الطالب",
        deviceInfo: "متصفح ويب",
      });
    }
  }

  return NextResponse.json({ ok: true, studentName: newName, classSection: newClass });
}

/**
 * حذف تقدم طالب معين (أو حذف الطالب بالكامل) من لوحة المعلم:
 * - mode=progress: يحذف محاولاته في الدرس ونتائجه في المسابقة مع إبقاء اسمه مسجلًا (تصفير التقدم)
 * - mode=student (الافتراضي): يحذف الطالب وجميع محاولاته ونتائجه في المسابقة نهائيًا
 */
export async function DELETE(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const studentName = (url.searchParams.get("studentName") || "").trim();
  const classSection = (url.searchParams.get("classSection") || "").trim();
  const mode = url.searchParams.get("mode") || "student"; // progress | student

  if (!studentName) {
    return NextResponse.json({ error: "اسم الطالب مطلوب" }, { status: 400 });
  }

  const attemptCond = classSection
    ? and(eq(attempts.studentName, studentName), eq(attempts.classSection, classSection))
    : eq(attempts.studentName, studentName);
  const compCond = classSection
    ? and(
        eq(competitionEntries.studentName, studentName),
        eq(competitionEntries.classSection, classSection)
      )
    : eq(competitionEntries.studentName, studentName);
  const studentCond = classSection
    ? and(eq(students.studentName, studentName), eq(students.classSection, classSection))
    : eq(students.studentName, studentName);

  await db.delete(attempts).where(attemptCond);
  await db.delete(competitionEntries).where(compCond);

  if (mode === "progress") {
    await db
      .update(students)
      .set({ currentActivity: "تم تصفير التقدم من المعلم", lastLoginAt: new Date() })
      .where(studentCond);
  } else {
    await db.delete(students).where(studentCond);
  }

  return NextResponse.json({ ok: true, mode });
}
