import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { competitionEntries, lessonControls } from "@/db/schema";
import { ensureDb } from "@/db/ensure";

export interface SlideScriptOverride {
  title?: string;
  text?: string;
  audioData?: string | null;
}

export async function ensureControls() {
  await ensureDb();
  await db
    .insert(lessonControls)
    .values({
      id: 1,
      competitionOpen: true,
      competitionStatus: "live",
    })
    .onConflictDoNothing();
  const [row] = await db.select().from(lessonControls).where(eq(lessonControls.id, 1));
  return row;
}

export async function GET() {
  const row = await ensureControls();
  return NextResponse.json(row);
}

export async function POST(req: Request) {
  const body = await req.json();
  const current = await ensureControls();

  const patch: Partial<typeof lessonControls.$inferInsert> = { updatedAt: new Date() };

  // أوامر خاصة بالمسابقة من لوحة المعلم
  if (body.startCompetition) {
    patch.competitionStatus = "live";
    patch.competitionOpen = true;
    patch.competitionSession = `round-${Date.now()}`;
    patch.competitionQuestionIndex = 0;
    if (body.competitionTitle) patch.competitionTitle = String(body.competitionTitle).slice(0, 80);
    patch.boardSection = "competition";
    if (body.resetResults) {
      await db.delete(competitionEntries);
    }
  } else if (body.openCompetitionWithoutReset) {
    patch.competitionStatus = "live";
    patch.competitionOpen = true;
    patch.boardSection = "competition";
  } else if (body.pauseCompetition) {
    patch.competitionStatus = "paused";
    patch.competitionOpen = false;
  } else if (body.resumeCompetition) {
    patch.competitionStatus = "live";
    patch.competitionOpen = true;
  } else if (body.endCompetition) {
    patch.competitionStatus = "ended";
    patch.competitionOpen = false;
    patch.boardSection = "competition";
  } else if (body.closeCompetition) {
    patch.competitionStatus = "closed";
    patch.competitionOpen = false;
  }

  // إعدادات عامة وتحكم في الشرائح والصوت والمسابقة
  if (body.soundEnabled !== undefined) patch.soundEnabled = !!body.soundEnabled;
  if (body.competitionTitle !== undefined) patch.competitionTitle = String(body.competitionTitle).slice(0, 80);
  if (body.competitionTimePerQ !== undefined) {
    patch.competitionTimePerQ = Math.min(120, Math.max(5, Number(body.competitionTimePerQ) || 20));
  }
  if (body.competitionAllowedClass !== undefined) {
    patch.competitionAllowedClass = String(body.competitionAllowedClass);
  }
  if (body.competitionMode !== undefined) {
    patch.competitionMode = body.competitionMode === "teacher" ? "teacher" : "self";
  }
  if (body.competitionQuestionIndex !== undefined) {
    patch.competitionQuestionIndex = Math.max(0, Math.min(7, Number(body.competitionQuestionIndex) || 0));
  }
  if (body.competitionAllowRetake !== undefined) {
    patch.competitionAllowRetake = !!body.competitionAllowRetake;
  }
  if (body.activeClassSection !== undefined) {
    patch.activeClassSection = String(body.activeClassSection);
  }
  if (body.competitionStatus !== undefined && !body.startCompetition) {
    patch.competitionStatus = String(body.competitionStatus);
    patch.competitionOpen = body.competitionStatus === "live";
  }
  if (body.competitionOpen !== undefined && body.competitionStatus === undefined && !body.startCompetition) {
    patch.competitionOpen = !!body.competitionOpen;
    patch.competitionStatus = body.competitionOpen ? "live" : "closed";
  }
  if (body.announcement !== undefined) patch.announcement = String(body.announcement).slice(0, 300);
  if (body.boardSection !== undefined) patch.boardSection = String(body.boardSection);
  if (body.slideVoiceAutoPlay !== undefined) patch.slideVoiceAutoPlay = !!body.slideVoiceAutoPlay;
  if (body.slideVoiceShowBar !== undefined) patch.slideVoiceShowBar = !!body.slideVoiceShowBar;

  // حفظ أو تعديل أو استعادة التعليق الصوتي الأساسي لأي شريحة من الشرائح الثمان
  if (body.slideScripts !== undefined) {
    patch.slideScripts = body.slideScripts;
  } else if (body.updateSlideScript) {
    const { section, title, text, audioData, reset } = body.updateSlideScript as {
      section: string;
      title?: string;
      text?: string;
      audioData?: string | null;
      reset?: boolean;
    };
    const existingMap = {
      ...((current?.slideScripts as Record<string, SlideScriptOverride> | null) || {}),
    };
    if (reset) {
      delete existingMap[section];
    } else if (section) {
      existingMap[section] = {
        title: title !== undefined ? String(title).slice(0, 160) : existingMap[section]?.title,
        text: text !== undefined ? String(text).slice(0, 2000) : existingMap[section]?.text,
        audioData:
          audioData !== undefined ? (audioData ? String(audioData) : null) : existingMap[section]?.audioData,
      };
    }
    patch.slideScripts = existingMap;
  }

  if (body.voiceCommand !== undefined) {
    patch.voiceCommand = String(body.voiceCommand);
    patch.voiceCommandSection = String(body.voiceCommandSection || body.boardSection || "intro");
    patch.voiceCommandAt = String(Date.now());
  }

  const [row] = await db.update(lessonControls).set(patch).where(eq(lessonControls.id, 1)).returning();
  return NextResponse.json(row);
}
