"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import {
  Crown,
  Home,
  Megaphone,
  Medal,
  Smartphone,
  Trophy,
  ChevronRight,
  ChevronLeft,
  Puzzle,
} from "lucide-react";
import { KINGS, SAUD, FAISAL, BOARD_SECTIONS } from "@/lib/lesson-data";
import { fetchControls, syncSoundFromControls, type Controls } from "@/lib/student";
import TeacherNotes from "@/components/TeacherNotes";

interface Entry {
  id: number;
  studentName: string;
  classSection: string;
  score: number;
  correct: number;
  total: number;
  durationSec: number;
}

export default function BoardPage() {
  const [controls, setControls] = useState<Controls | null>(null);
  const [board, setBoard] = useState<Entry[]>([]);
  const [now, setNow] = useState("");

  useEffect(() => {
    const load = async () => {
      const c = await fetchControls();
      setControls(c);
      syncSoundFromControls(c);
      fetch("/api/competition", { cache: "no-store" })
        .then((r) => r.json())
        .then((rows) => {
          if (Array.isArray(rows)) setBoard(rows);
        })
        .catch(() => {});
      setNow(new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }));
    };
    void load();
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, []);

  const section = controls?.boardSection || "intro";
  const currentIdx = Math.max(
    0,
    BOARD_SECTIONS.findIndex((s) => s.id === section)
  );
  const sectionLabel = BOARD_SECTIONS[currentIdx]?.label || BOARD_SECTIONS[0].label;
  const medal = ["🥇", "🥈", "🥉"];

  const switchSlide = async (id: string) => {
    const r = await fetch("/api/controls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ boardSection: id }),
    });
    if (r.ok) setControls(await r.json());
  };

  const KingBoard = ({
    data,
    color,
  }: {
    data: {
      name: string;
      reign: string;
      reignYears: number;
      bornPlace: string;
      bornYear: string;
      achievements: string[];
    };
    color: string;
  }) => (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <h2 className="text-4xl font-black sm:text-5xl" style={{ color }}>
          {data.name}
        </h2>
        <p className="mt-3 text-2xl font-bold text-emerald-100">
          تولّى الحكم {data.reign} • المدة {data.reignYears} سنة • وُلد في {data.bornPlace}{" "}
          {data.bornYear}
        </p>
        <div className="mt-6 space-y-3">
          {data.achievements.slice(0, 5).map((a, i) => (
            <p
              key={i}
              className="flex gap-3 rounded-2xl bg-white/8 p-4 text-xl leading-9 ring-1 ring-white/10"
            >
              <span
                className="grid size-9 shrink-0 place-items-center rounded-full font-black text-white"
                style={{ background: color }}
              >
                {i + 1}
              </span>
              {a}
            </p>
          ))}
        </div>
      </div>
      <div className="grid gap-4">
        <div className="relative min-h-64 overflow-hidden rounded-3xl shadow-lg">
          <SafeImage
            src={data === SAUD ? "/images/makkah.jpg" : "/images/irrigation.jpg"}
            alt={
              data === SAUD
                ? "توسعة الحرمين الشريفين في عهد الملك سعود"
                : "مشروع الري والصرف بالأحساء في عهد الملك فيصل"
            }
            fill
            className="object-cover"
            priority
          />
          <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-4 py-1.5 text-sm font-bold backdrop-blur">
            {data === SAUD
              ? "توسعة الحرمين الشريفين في عهده"
              : "مشروع الري والصرف بالأحساء في عهده"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="relative h-44 overflow-hidden rounded-2xl shadow">
            <SafeImage
              src={data === SAUD ? "/images/ksu-old.jpg" : "/images/jeddah-port.jpg"}
              alt={data === SAUD ? "مبنى جامعة الملك سعود قديمًا" : "ميناء جدة الإسلامي"}
              fill
              className="object-cover"
            />
            <span className="absolute inset-x-0 bottom-0 bg-black/65 py-1 text-center text-xs font-bold">
              {data === SAUD ? "مبنى جامعة الملك سعود قديمًا" : "افتتاح ميناء جدة الإسلامي"}
            </span>
          </div>
          <div className="relative h-44 overflow-hidden rounded-2xl shadow">
            <SafeImage
              src={data === SAUD ? "/images/ksu-modern.jpg" : "/images/palms.jpg"}
              alt={data === SAUD ? "مبنى جامعة الملك سعود حديثًا" : "تطوير الزراعة في الأحساء"}
              fill
              className="object-cover"
            />
            <span className="absolute inset-x-0 bottom-0 bg-black/65 py-1 text-center text-xs font-bold">
              {data === SAUD ? "مبنى جامعة الملك سعود حديثًا" : "تطوير الزراعة في الأحساء"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-emerald-950 text-white">
      <div className="pattern-dark fixed inset-0" />
      <div className="relative mx-auto flex min-h-screen max-w-[1500px] flex-col px-5 py-5 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-amber-400 text-amber-950">
              <Crown className="size-7" />
            </span>
            <div>
              <h1 className="text-xl font-black sm:text-2xl">
                ملوك المملكة العربية السعودية — الملك سعود والملك فيصل
              </h1>
              <p className="font-bold text-emerald-300">
                عرض الشرائح والسبورة الذكية • {sectionLabel} ({currentIdx + 1}/
                {BOARD_SECTIONS.length}) • {now}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                switchSlide(
                  BOARD_SECTIONS[
                    (currentIdx - 1 + BOARD_SECTIONS.length) % BOARD_SECTIONS.length
                  ].id
                )
              }
              className="flex items-center gap-1 rounded-full bg-white/10 px-3.5 py-2 text-sm font-black ring-1 ring-white/20 hover:bg-white/20"
            >
              <ChevronRight className="size-4" /> الشريحة السابقة
            </button>
            <button
              onClick={() =>
                switchSlide(BOARD_SECTIONS[(currentIdx + 1) % BOARD_SECTIONS.length].id)
              }
              className="flex items-center gap-1 rounded-full bg-amber-400 px-3.5 py-2 text-sm font-black text-amber-950 hover:bg-amber-300"
            >
              الشريحة التالية <ChevronLeft className="size-4" />
            </button>
            <Link
              href="/"
              className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-black ring-1 ring-white/25 hover:bg-white/20"
            >
              <Home className="size-4" /> الرئيسية
            </Link>
          </div>
        </header>

        {controls?.announcement && (
          <div className="mt-4 overflow-hidden rounded-2xl bg-amber-400 py-2.5 text-amber-950">
            <p className="animate-ticker flex items-center gap-2 whitespace-nowrap text-lg font-black">
              <Megaphone className="size-5 shrink-0" /> {controls.announcement}
            </p>
          </div>
        )}

        {/* شريط التعليق الصوتي المباشر على الشريحة الحالية */}
        <div className="mt-4">
          <TeacherNotes section={section} isBoardSlide />
        </div>

        <main className="flex flex-1 items-center py-6">
          {section === "intro" && (
            <div className="w-full">
              <h2 className="text-center text-4xl font-black sm:text-5xl">
                مَن تولّى الحكم بعد الملك المؤسس عبدالعزيز؟
              </h2>
              <p className="mt-3 text-center text-xl font-bold text-emerald-200">
                تولّى أبناؤه الحكم من بعده، فحملوا المسؤولية وواصلوا مسيرة العطاء والتقدم
                وخدمة الحرمين الشريفين
              </p>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
                {KINGS.map((k, i) => (
                  <div
                    key={k.id}
                    className={`rounded-3xl p-5 text-center ring-1 ring-white/10 ${
                      k.id === "saud" || k.id === "faisal"
                        ? "bg-white/15 ring-amber-400/60"
                        : "bg-white/5"
                    }`}
                  >
                    <span
                      className="mx-auto grid size-16 place-items-center rounded-full text-white"
                      style={{ background: k.color }}
                    >
                      <Crown className="size-8" />
                    </span>
                    <p className="mt-3 text-lg font-black leading-7">{k.shortName}</p>
                    <p className="mt-1 font-bold text-emerald-300">{k.periodLabel}</p>
                    <p className="mt-2 text-sm font-black text-amber-300">
                      {i + 1}
                      {k.id === "saud" || k.id === "faisal" ? " • نجم درس اليوم ⭐" : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "saud" && (
            <div className="w-full">
              <KingBoard data={SAUD} color="#34d399" />
            </div>
          )}
          {section === "faisal" && (
            <div className="w-full">
              <KingBoard data={FAISAL} color="#fbbf24" />
            </div>
          )}

          {(section === "activity1" ||
            section === "activity2" ||
            section === "games" ||
            section === "quiz") && (
            <div className="mx-auto w-full max-w-4xl text-center">
              <span className="mx-auto grid size-24 place-items-center rounded-full bg-amber-400 text-amber-950">
                {section === "games" ? (
                  <Puzzle className="size-12" />
                ) : (
                  <Smartphone className="size-12" />
                )}
              </span>
              <h2 className="mt-6 text-4xl font-black sm:text-5xl">{sectionLabel}</h2>
              <p className="mx-auto mt-4 max-w-2xl text-2xl leading-10 text-emerald-100">
                {section === "activity1" &&
                  "نشاط الكتاب (١): تزامن مولد الملك سعود مع حدث وطني مهم… افتح الدرس التفاعلي من جهازك واختر الإجابة المقترحة الصحيحة!"}
                {section === "activity2" &&
                  "نشاط الكتاب (٢): كم سنة دام حكم الملك فيصل؟ احسب: ١٣٩٥ − ١٣٨٤ ثم أجب من جهازك!"}
                {section === "games" &&
                  "ألعاب التعلم النشط: طابق كل ملك بإنجازه ورتّب الملوك على الخط الزمني في صفحة الدرس التفاعلي!"}
                {section === "quiz" &&
                  "حان وقت إثبات ما تعلمته! افتح «التقويم الختامي» في الدرس التفاعلي وأجب عن الأسئلة العشرة."}
              </p>
              <p className="mt-6 inline-block rounded-2xl bg-white/10 px-6 py-3 text-xl font-black ring-1 ring-white/20">
                من جوالك أو حاسبك: افتح الموقع ← الدرس التفاعلي ← {sectionLabel}
              </p>
            </div>
          )}

          {section === "competition" && (
            <div className="grid w-full gap-6 lg:grid-cols-3">
              <div className="flex flex-col items-center justify-center text-center">
                <span className="grid size-24 place-items-center rounded-full bg-amber-400 text-amber-950">
                  <Trophy className="size-12" />
                </span>
                <h2 className="mt-5 text-4xl font-black">
                  {controls?.competitionStatus === "ended"
                    ? "🏆 النتائج النهائية للمسابقة"
                    : controls?.competitionTitle || "مسابقة الملوك الحية"}
                </h2>
                <p className="mt-3 text-xl leading-9 text-emerald-100">
                  {controls?.competitionStatus === "live"
                    ? "الجولة مباشرة الآن! من جوالك: افتح «المسابقة الحية» وابدأ السباق"
                    : controls?.competitionStatus === "paused"
                    ? "المعلم أوقف الجولة مؤقتًا — ترقّبوا الاستئناف"
                    : controls?.competitionStatus === "ended"
                    ? "انتهت الجولة — مبروك للأبطال! راجعوا النتائج النهائية"
                    : "بانتظار أن يبدأ المعلم الجولة من لوحته…"}
                </p>
                <p className="mt-4 rounded-2xl bg-white/10 px-5 py-3 font-black ring-1 ring-white/20">
                  {board.length} بطلًا شارك في هذه الجولة
                </p>
              </div>
              <div className="rounded-3xl bg-white/5 p-5 ring-1 ring-white/10 lg:col-span-2">
                <h3 className="flex items-center gap-2 text-2xl font-black">
                  <Medal className="size-7 text-amber-400" /> لوحة الشرف المباشرة
                </h3>
                <div className="mt-4 grid gap-2 md:grid-cols-2">
                  {board.slice(0, 10).map((e, i) => (
                    <div
                      key={e.id}
                      className={`flex items-center gap-3 rounded-2xl p-3.5 ${
                        i === 0 ? "bg-amber-400 text-amber-950" : "bg-white/8"
                      }`}
                    >
                      <span className="w-9 text-center text-2xl">
                        {medal[i] || <span className="font-black">{i + 1}</span>}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-black">{e.studentName}</p>
                        <p
                          className={`text-sm font-bold ${
                            i === 0 ? "text-amber-800" : "text-emerald-300"
                          }`}
                        >
                          {e.classSection} • {e.correct}/{e.total} صحيحة • {e.durationSec} ث
                        </p>
                      </div>
                      <span className="text-xl font-black">{e.score}</span>
                    </div>
                  ))}
                  {board.length === 0 && (
                    <p className="p-6 text-center text-xl font-bold text-emerald-200 md:col-span-2">
                      بانتظار أول الأبطال… 🏁
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        <footer className="border-t border-white/10 pt-4 text-center font-bold text-emerald-300">
          الدراسات الاجتماعية • الصف السادس • شعبتا سادس أ وسادس ب — يتحكم المعلم بالشرائح
          والتعليق الصوتي عليها مباشرة من لوحته
        </footer>
      </div>
    </div>
  );
}
