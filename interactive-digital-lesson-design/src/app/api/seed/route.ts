import { NextResponse } from "next/server";
import { db } from "@/db";
import { attempts, competitionEntries } from "@/db/schema";
import { ensureControls } from "../controls/route";

const NAMES_A = ["محمد السبيعي", "عبدالله القحطاني", "فيصل الشمري", "سلطان العتيبي", "خالد المطيري", "ناصر الدوسري"];
const NAMES_B = ["عمر الحربي", "يوسف الغامدي", "زياد الشهري", "راكان العنزي", "سعود الزهراني", "حمد الأسمري"];
const ACTS = [
  { id: "activity1", title: "نشاط ١: الملك سعود", type: "نشاط", total: 4 },
  { id: "fill-saud", title: "أكمل الفراغات: الملك سعود", type: "تقويم بنائي", total: 4 },
  { id: "activity2", title: "نشاط ٢: الملك فيصل", type: "نشاط", total: 4 },
  { id: "matching", title: "لعبة المطابقة: ملك وإنجاز", type: "نشاط", total: 6 },
  { id: "final-quiz", title: "التقويم الختامي", type: "تقويم ختامي", total: 10 },
];

export async function POST() {
  const rows: (typeof attempts.$inferInsert)[] = [];
  const push = (names: string[], cls: string, offset: number) =>
    names.forEach((n, i) => {
      ACTS.forEach((a, j) => {
        if ((i + j + offset) % 4 === 3) return; // بعض الطلاب لم يكملوا كل شيء
        const score = Math.max(1, a.total - ((i * 2 + j + offset) % 4));
        rows.push({ studentName: n, classSection: cls, activityId: a.id, activityTitle: a.title, activityType: a.type, score, total: a.total, answers: { demo: true } });
      });
    });
  push(NAMES_A, "سادس أ", 0);
  push(NAMES_B, "سادس ب", 1);
  await db.insert(attempts).values(rows);

  const controls = await ensureControls();
  const comp = [...NAMES_A.slice(0, 5).map((n, i) => ({ sessionId: controls.competitionSession, studentName: n, classSection: "سادس أ", score: 760 - i * 70, correct: 7 - (i % 3), total: 8, durationSec: 95 + i * 18 })),
    ...NAMES_B.slice(0, 5).map((n, i) => ({ sessionId: controls.competitionSession, studentName: n, classSection: "سادس ب", score: 720 - i * 65, correct: 7 - (i % 2), total: 8, durationSec: 102 + i * 15 }))];
  await db.insert(competitionEntries).values(comp);
  return NextResponse.json({ ok: true, attempts: rows.length, competition: comp.length });
}
