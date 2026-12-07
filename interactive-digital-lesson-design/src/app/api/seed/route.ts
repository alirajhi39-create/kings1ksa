import { NextResponse } from "next/server";
import { db } from "@/db";
import { attempts, competitionEntries, students } from "@/db/schema";
import { ensureControls } from "../controls/route";

const NAMES_A = [
  "محمد السبيعي",
  "عبدالله القحطاني",
  "فيصل الشمري",
  "سلطان العتيبي",
  "خالد المطيري",
  "ناصر الدوسري",
];
const NAMES_B = [
  "عمر الحربي",
  "يوسف الغامدي",
  "زياد الشهري",
  "راكان العنزي",
  "سعود الزهراني",
  "حمد الأسمري",
];
const ACTS = [
  { id: "saud-read", title: "قراءة إنجازات الملك سعود", type: "تعلم نشط", total: 5 },
  { id: "activity1", title: "نشاط ١: الملك سعود", type: "نشاط", total: 2 },
  { id: "fill-saud", title: "أكمل الفراغات: الملك سعود", type: "تقويم بنائي", total: 4 },
  { id: "faisal-read", title: "قراءة إنجازات الملك فيصل", type: "تعلم نشط", total: 6 },
  { id: "activity2", title: "نشاط ٢: الملك فيصل", type: "نشاط", total: 2 },
  { id: "fill-faisal", title: "أكمل الفراغات: الملك فيصل", type: "تقويم بنائي", total: 4 },
  { id: "matching", title: "لعبة المطابقة: ملك وإنجاز", type: "نشاط", total: 6 },
  { id: "timeline", title: "ترتيب الملوك على الخط الزمني", type: "نشاط", total: 6 },
  { id: "final-quiz", title: "التقويم الختامي", type: "تقويم ختامي", total: 10 },
];

export async function POST() {
  const controls = await ensureControls();

  // إزالة البيانات التجريبية القديمة لمنع التكرار ثم إعادة إدراجها نظيفة
  await db.delete(attempts);
  await db.delete(competitionEntries);

  const studentRows: (typeof students.$inferInsert)[] = [
    ...NAMES_A.map((n) => ({ studentName: n, classSection: "سادس أ", studentCode: "" })),
    ...NAMES_B.map((n) => ({ studentName: n, classSection: "سادس ب", studentCode: "" })),
  ];
  await db.insert(students).values(studentRows);

  const rows: (typeof attempts.$inferInsert)[] = [];
  const push = (names: string[], cls: string, offset: number) =>
    names.forEach((n, i) => {
      ACTS.forEach((a, j) => {
        if ((i + j + offset) % 5 === 4) return;
        const score = Math.max(1, a.total - ((i + j + offset) % 2));
        rows.push({
          studentName: n,
          classSection: cls,
          activityId: a.id,
          activityTitle: a.title,
          activityType: a.type,
          score,
          total: a.total,
          answers: { demo: true },
        });
      });
    });
  push(NAMES_A, "سادس أ", 0);
  push(NAMES_B, "سادس ب", 1);
  await db.insert(attempts).values(rows);

  const comp = [
    ...NAMES_A.slice(0, 5).map((n, i) => ({
      sessionId: controls.competitionSession,
      studentName: n,
      classSection: "سادس أ",
      score: 880 - i * 65,
      correct: 8 - (i % 3),
      total: 8,
      durationSec: 68 + i * 14,
    })),
    ...NAMES_B.slice(0, 5).map((n, i) => ({
      sessionId: controls.competitionSession,
      studentName: n,
      classSection: "سادس ب",
      score: 850 - i * 60,
      correct: 8 - (i % 2),
      total: 8,
      durationSec: 72 + i * 12,
    })),
  ];
  await db.insert(competitionEntries).values(comp);
  return NextResponse.json({ ok: true, attempts: rows.length, competition: comp.length });
}
