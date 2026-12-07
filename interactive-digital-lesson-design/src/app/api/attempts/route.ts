import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, students } from "@/db/schema";
import { ensureDb } from "@/db/ensure";

export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const cls = url.searchParams.get("class");
  const rows = cls
    ? await db
        .select()
        .from(attempts)
        .where(eq(attempts.classSection, cls))
        .orderBy(desc(attempts.createdAt))
        .limit(500)
    : await db.select().from(attempts).orderBy(desc(attempts.createdAt)).limit(500);
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  await ensureDb();
  const body = await req.json();
  const studentName = String(body.studentName || "").trim().slice(0, 80);
  const classSection = String(body.classSection || "سادس أ").trim();
  const activityId = String(body.activityId || "").trim();
  if (!studentName || !activityId) {
    return NextResponse.json({ error: "بيانات ناقصة" }, { status: 400 });
  }

  const score = Number(body.score) || 0;
  const total = Number(body.total) || 0;
  const activityTitle = String(body.activityTitle || activityId);
  const activityType = String(body.activityType || "نشاط");
  const deviceInfo = body.deviceInfo ? String(body.deviceInfo).slice(0, 60) : undefined;
  const statusText = `أنجز: ${activityTitle} (${score}/${total})`;

  // تحديث سجل الطالب المباشر ليظهر عند المعلم من أي جهاز
  const existingStudent = await db
    .select()
    .from(students)
    .where(and(eq(students.studentName, studentName), eq(students.classSection, classSection)));
  if (existingStudent.length === 0) {
    await db.insert(students).values({
      studentName,
      classSection,
      studentCode: "",
      currentActivity: statusText,
      deviceInfo: deviceInfo || "متصفح ويب",
    });
  } else {
    await db
      .update(students)
      .set({
        lastLoginAt: new Date(),
        currentActivity: statusText,
        ...(deviceInfo ? { deviceInfo } : {}),
      })
      .where(eq(students.id, existingStudent[0].id));
  }

  // تحديث المحاولة لنفس النشاط إن وجدت أو إنشاء محاولة جديدة
  const existingAttempt = await db
    .select()
    .from(attempts)
    .where(
      and(
        eq(attempts.studentName, studentName),
        eq(attempts.classSection, classSection),
        eq(attempts.activityId, activityId)
      )
    );

  if (existingAttempt.length > 0) {
    const [updated] = await db
      .update(attempts)
      .set({
        activityTitle,
        activityType,
        score: Math.max(existingAttempt[0].score, score),
        total,
        answers: body.answers ?? existingAttempt[0].answers,
        createdAt: new Date(),
      })
      .where(eq(attempts.id, existingAttempt[0].id))
      .returning();
    return NextResponse.json(updated, { status: 200 });
  }

  const [row] = await db
    .insert(attempts)
    .values({
      studentName,
      classSection,
      activityId,
      activityTitle,
      activityType,
      score,
      total,
      answers: body.answers ?? null,
    })
    .returning();
  return NextResponse.json(row, { status: 201 });
}

export async function DELETE() {
  await ensureDb();
  await db.delete(attempts);
  return NextResponse.json({ ok: true });
}
