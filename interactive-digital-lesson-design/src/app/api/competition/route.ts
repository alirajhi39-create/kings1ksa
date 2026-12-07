import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { competitionEntries } from "@/db/schema";
import { ensureControls } from "../controls/route";

/** نتائج المسابقة: الجولة الحالية افتراضيًا، أو كل الجولات عند تمرير ?all=1 */
export async function GET(req: Request) {
  const controls = await ensureControls();
  const url = new URL(req.url);
  const all = url.searchParams.get("all") === "1";
  const rows = all
    ? await db
        .select()
        .from(competitionEntries)
        .orderBy(desc(competitionEntries.score), desc(competitionEntries.correct))
        .limit(300)
    : await db
        .select()
        .from(competitionEntries)
        .where(eq(competitionEntries.sessionId, controls.competitionSession))
        .orderBy(desc(competitionEntries.score), desc(competitionEntries.correct))
        .limit(200);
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
  if (controls.competitionStatus !== "live") {
    return NextResponse.json(
      { error: "المسابقة غير مفتوحة الآن — انتظر بدء المعلم للجولة" },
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

  // إذا منع المعلم إعادة المحاولة في نفس الجولة، نتحقق إن كان الطالب قد شارك سابقًا
  if (!controls.competitionAllowRetake) {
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
    if (existing.length > 0) {
      return NextResponse.json(existing[0], { status: 200 });
    }
  }

  const [row] = await db
    .insert(competitionEntries)
    .values({
      sessionId: controls.competitionSession,
      studentName,
      classSection,
      score: Number(body.score) || 0,
      correct: Number(body.correct) || 0,
      total: Number(body.total) || 0,
      durationSec: Number(body.durationSec) || 0,
    })
    .returning();
  return NextResponse.json(row, { status: 201 });
}

/** حذف نتيجة فردية (?id=...) أو نتائج الجولة الحالية أو كل النتائج (?all=1) من لوحة المعلم */
export async function DELETE(req: Request) {
  const controls = await ensureControls();
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (id) {
    await db.delete(competitionEntries).where(eq(competitionEntries.id, Number(id)));
  } else if (url.searchParams.get("all") === "1") {
    await db.delete(competitionEntries);
  } else {
    await db.delete(competitionEntries).where(eq(competitionEntries.sessionId, controls.competitionSession));
  }
  return NextResponse.json({ ok: true });
}
