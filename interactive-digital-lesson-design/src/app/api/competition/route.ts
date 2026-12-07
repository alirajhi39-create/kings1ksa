import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, competitionEntries, students } from "@/db/schema";
import { ensureControls } from "../controls/route";

/** نتائج المسابقة مرتبة حسب الأعلى نقاطًا ثم الأكثر إجابات صحيحة ثم الأسرع زمنًا */
export async function GET(req: Request) {
  const controls = await ensureControls();
  const url = new URL(req.url);
  const sessionOnly = url.searchParams.get("sessionOnly") === "1";
  const rows = sessionOnly
    ? await db
        .select()
        .from(competitionEntries)
        .where(eq(competitionEntries.sessionId, controls.competitionSession))
        .orderBy(
          desc(competitionEntries.score),
          desc(competitionEntries.correct),
          asc(competitionEntries.durationSec)
        )
        .limit(200)
    : await db
        .select()
        .from(competitionEntries)
        .orderBy(
          desc(competitionEntries.score),
          desc(competitionEntries.correct),
          asc(competitionEntries.durationSec)
        )
        .limit(300);
  return NextResponse.json(rows, {
    headers: {
      "x-competition-session": controls.competitionSession,
      "x-competition-status": controls.competitionStatus,
      "x-competition-title": encodeURIComponent(controls.competitionTitle),
    },
  });
}

export async function POST(req: Request) {
  const controls = await ensureControls();
  if (controls.competitionStatus === "closed" || controls.competitionStatus === "paused") {
    return NextResponse.json(
      { error: "المسابقة متوقفة حاليًا بأمر المعلم — انتظر فتح الجولة" },
      { status: 403 }
    );
  }
  const body = await req.json();
  const studentName = String(body.studentName || "").trim().slice(0, 80);
  const classSection = String(body.classSection || "سادس أ").trim();
  if (!studentName) return NextResponse.json({ error: "الاسم مطلوب" }, { status: 400 });

  if (
    controls.competitionAllowedClass !== "الكل" &&
    controls.competitionAllowedClass !== classSection
  ) {
    return NextResponse.json(
      { error: `هذه الجولة مخصصة لشعبة ${controls.competitionAllowedClass} فقط بأمر المعلم` },
      { status: 403 }
    );
  }

  const score = Number(body.score) || 0;
  const correct = Number(body.correct) || 0;
  const total = Number(body.total) || 8;
  const durationSec = Number(body.durationSec) || 0;
  const questionReached = body.questionReached ? Number(body.questionReached) : total;
  const deviceInfo = body.deviceInfo ? String(body.deviceInfo).slice(0, 60) : undefined;
  const isFinal = body.isFinal !== false;

  const activityLabel = isFinal
    ? `أنهى المسابقة: ${score} نقطة (${correct}/${total})`
    : `يتسابق الآن: س${questionReached}/${total} (${score} نقطة)`;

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
      currentActivity: activityLabel,
      deviceInfo: deviceInfo || "متصفح ويب",
    });
  } else {
    await db
      .update(students)
      .set({
        lastLoginAt: new Date(),
        currentActivity: activityLabel,
        ...(deviceInfo ? { deviceInfo } : {}),
      })
      .where(eq(students.id, existingStudent[0].id));
  }

  // البحث عن سجل الطالب في نفس الجولة لتحديثه مباشرة مع كل سؤال
  const existing = await db
    .select()
    .from(competitionEntries)
    .where(
      and(
        eq(competitionEntries.sessionId, controls.competitionSession),
        eq(competitionEntries.studentName, studentName),
        eq(competitionEntries.classSection, classSection)
      )
    );

  let savedEntry;
  if (existing.length > 0) {
    const newScore = isFinal ? Math.max(existing[0].score, score) : score;
    const newCorrect = isFinal ? Math.max(existing[0].correct, correct) : correct;
    const [updated] = await db
      .update(competitionEntries)
      .set({
        score: newScore,
        correct: newCorrect,
        total,
        durationSec: durationSec || existing[0].durationSec,
        createdAt: new Date(),
      })
      .where(eq(competitionEntries.id, existing[0].id))
      .returning();
    savedEntry = updated;
  } else {
    const [row] = await db
      .insert(competitionEntries)
      .values({
        sessionId: controls.competitionSession,
        studentName,
        classSection,
        score,
        correct,
        total,
        durationSec,
      })
      .returning();
    savedEntry = row;
  }

  // تسجيل مشاركة المسابقة ضمن تقدم محطات الطالب أيضًا
  const existingAttempt = await db
    .select()
    .from(attempts)
    .where(
      and(
        eq(attempts.studentName, studentName),
        eq(attempts.classSection, classSection),
        eq(attempts.activityId, "competition")
      )
    );
  if (existingAttempt.length > 0) {
    await db
      .update(attempts)
      .set({
        score: Math.max(existingAttempt[0].score, correct),
        total,
        createdAt: new Date(),
      })
      .where(eq(attempts.id, existingAttempt[0].id));
  } else {
    await db.insert(attempts).values({
      studentName,
      classSection,
      activityId: "competition",
      activityTitle: "المسابقة الحية",
      activityType: "مسابقة",
      score: correct,
      total,
      answers: { score, durationSec },
    });
  }

  return NextResponse.json(savedEntry, { status: 201 });
}

/** حذف نتيجة فردية (?id=...) أو تصفير نتائج المسابقة من لوحة المعلم */
export async function DELETE(req: Request) {
  await ensureControls();
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (id) {
    await db.delete(competitionEntries).where(eq(competitionEntries.id, Number(id)));
  } else {
    await db.delete(competitionEntries);
  }
  return NextResponse.json({ ok: true });
}
