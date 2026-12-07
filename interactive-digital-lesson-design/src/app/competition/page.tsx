"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Crown,
  LogIn,
  Medal,
  PauseCircle,
  Play,
  RotateCcw,
  Timer,
  Trophy,
  Users,
  Zap,
  Flag,
  Printer,
  Radio,
} from "lucide-react";
import { COMPETITION_QUESTIONS, shuffle } from "@/lib/lesson-data";
import { getStudent, fetchControls, syncSoundFromControls, type Controls } from "@/lib/student";
import { playCorrect, playWrong, playCelebrate, playTick, playStart } from "@/lib/sounds";
import Confetti from "@/components/Confetti";

interface Entry {
  id: number;
  studentName: string;
  classSection: string;
  score: number;
  correct: number;
  total: number;
  durationSec: number;
  createdAt: string;
}
interface Q {
  id: string;
  question: string;
  options: string[];
  correct: string;
  explain: string;
  opts: string[];
}

type Phase = "ready" | "play" | "done";

export default function CompetitionPage() {
  const [student] = useState(getStudent());
  const [controls, setControls] = useState<Controls | null>(null);
  const [board, setBoard] = useState<Entry[]>([]);
  const [filter, setFilter] = useState<string>("الكل");
  const [phase, setPhase] = useState<Phase>("ready");
  const [notice, setNotice] = useState("");

  const perQ = controls?.competitionTimePerQ || 20;
  const mode = controls?.competitionMode || "self";
  const teacherQIdx = controls?.competitionQuestionIndex ?? 0;

  const [qs, setQs] = useState<Q[]>(() =>
    COMPETITION_QUESTIONS.map((q) => ({ ...q, opts: shuffle(q.options) }))
  );
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const [picked, setPicked] = useState<string | null>(null);
  const [displayScore, setDisplayScore] = useState(0);
  const [displayCorrect, setDisplayCorrect] = useState(0);
  const [finalEntry, setFinalEntry] = useState<Entry | null>(null);

  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const idxRef = useRef(0);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const startedAtRef = useRef(0);
  const sessionRef = useRef<string>("");
  const perQRef = useRef(20);

  useEffect(() => {
    perQRef.current = perQ;
  }, [perQ]);

  const status = controls?.competitionStatus ?? "closed";
  const isLive = status === "live";
  const allowedClass = controls?.competitionAllowedClass || "الكل";
  const classAllowed =
    !student || allowedClass === "الكل" || allowedClass === student.classSection;

  const loadBoard = useCallback(() => {
    fetch("/api/competition", { cache: "no-store" })
      .then((r) => r.json())
      .then((rows) => {
        if (Array.isArray(rows)) setBoard(rows);
      })
      .catch(() => {});
  }, []);

  const finish = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase("done");
    if (correctRef.current >= 6) playCelebrate();
    else playCorrect();
    const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    if (!student) return;
    try {
      const r = await fetch("/api/competition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: student.name,
          classSection: student.classSection,
          score: scoreRef.current,
          correct: correctRef.current,
          total: COMPETITION_QUESTIONS.length,
          durationSec: duration,
        }),
      });
      if (r.ok) setFinalEntry(await r.json());
      else {
        const d = await r.json().catch(() => ({}));
        setNotice(d.error || "لم تُحفظ النتيجة لأن المعلم أنهى الجولة");
      }
    } catch {}
    loadBoard();
  }, [student, loadBoard]);

  const loadControls = useCallback(async () => {
    const c = await fetchControls();
    if (c) {
      setControls(c);
      syncSoundFromControls(c);
      if (sessionRef.current && c.competitionSession !== sessionRef.current && phase !== "ready") {
        finishedRef.current = true;
        setPhase("ready");
        setFinalEntry(null);
        setNotice("بدأ المعلم جولة جديدة — استعد من جديد!");
      }
      // إذا أنهى المعلم الجولة بينما الطالب في وضع تحكم المعلم سؤالاً بسؤال، نحفظ نتيجته
      if (c.competitionStatus === "ended" && phase === "play" && !finishedRef.current) {
        void finish();
      }
      sessionRef.current = c.competitionSession;
    }
  }, [phase, finish]);

  useEffect(() => {
    loadBoard();
    void loadControls();
    const t1 = setInterval(loadBoard, 3500);
    const t2 = setInterval(loadControls, 2500);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, [loadBoard, loadControls]);

  // مزامنة رقم السؤال عندما يكون الوضع «تحكم المعلم سؤالاً بسؤال»
  useEffect(() => {
    if (phase === "play" && mode === "teacher" && teacherQIdx !== idxRef.current) {
      idxRef.current = teacherQIdx;
      setIdx(teacherQIdx);
      setPicked(null);
      lockedRef.current = false;
      setTimeLeft(perQRef.current);
    }
  }, [phase, mode, teacherQIdx]);

  const goNext = useCallback(() => {
    if (finishedRef.current) return;
    if (mode === "teacher") {
      // في وضع تحكم المعلم ينتظر الطالب انتقال المعلم للسؤال التالي أو إنهاء الجولة
      return;
    }
    if (idxRef.current + 1 >= qs.length) {
      void finish();
      return;
    }
    idxRef.current += 1;
    setIdx(idxRef.current);
    setPicked(null);
    lockedRef.current = false;
    setTimeLeft(perQRef.current);
  }, [qs.length, finish, mode]);

  // مؤقّت السؤال الحالي
  useEffect(() => {
    if (phase !== "play" || picked || status !== "live") return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          if (!lockedRef.current) {
            lockedRef.current = true;
            playWrong();
            setPicked("__timeout__");
            setTimeout(goNext, 900);
          }
          return 0;
        }
        if (prev <= 5) playTick();
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, idx, picked, status, goNext]);

  const alreadyPlayedInRound = useMemo(() => {
    if (!student || controls?.competitionAllowRetake !== false) return null;
    return (
      board.find(
        (b) => b.studentName === student.name && b.classSection === student.classSection
      ) || null
    );
  }, [board, student, controls?.competitionAllowRetake]);

  const start = () => {
    if (!student || !isLive || !classAllowed || alreadyPlayedInRound) return;
    const orderedBase =
      mode === "teacher" ? COMPETITION_QUESTIONS : shuffle(COMPETITION_QUESTIONS);
    setQs(orderedBase.map((q) => ({ ...q, opts: shuffle(q.options) })));
    const startIdx = mode === "teacher" ? teacherQIdx : 0;
    idxRef.current = startIdx;
    scoreRef.current = 0;
    correctRef.current = 0;
    lockedRef.current = false;
    finishedRef.current = false;
    setIdx(startIdx);
    setDisplayScore(0);
    setDisplayCorrect(0);
    setPicked(null);
    setTimeLeft(perQRef.current);
    setFinalEntry(null);
    setNotice("");
    startedAtRef.current = Date.now();
    sessionRef.current = controls?.competitionSession || sessionRef.current;
    setPhase("play");
    playStart();
  };

  const pick = (o: string) => {
    if (lockedRef.current || phase !== "play" || status !== "live") return;
    lockedRef.current = true;
    setPicked(o);
    const right = o === qs[idxRef.current]?.correct;
    if (right) {
      correctRef.current += 1;
      scoreRef.current += 100 + timeLeft * 2;
      setDisplayCorrect(correctRef.current);
      setDisplayScore(scoreRef.current);
      playCorrect();
    } else {
      playWrong();
    }
    setTimeout(goNext, 950);
  };

  const filtered = useMemo(
    () => (filter === "الكل" ? board : board.filter((b) => b.classSection === filter)),
    [board, filter]
  );
  const myRank = finalEntry ? board.findIndex((b) => b.id === finalEntry.id) + 1 : 0;
  const medal = ["🥇", "🥈", "🥉"];
  const currentQ = qs[idx];

  const statusBanner = {
    closed: {
      text: "المسابقة مغلقة الآن — انتظر حتى يبدأها المعلم من لوحته",
      cls: "bg-slate-700",
    },
    paused: {
      text: "المعلم أوقف المسابقة مؤقتًا — استعد، ستستأنف قريبًا",
      cls: "bg-amber-600",
    },
    ended: {
      text: "انتهت الجولة! هذه هي النتائج النهائية — أحسنتم يا أبطال",
      cls: "bg-emerald-700",
    },
    live: {
      text: `الجولة مباشرة الآن (${
        mode === "teacher" ? `تحكم المعلم: السؤال ${teacherQIdx + 1}` : "انطلاق حر"
      } • ${perQ} ثانية للسؤال) — بالتوفيق!`,
      cls: "bg-rose-600",
    },
  }[status];

  return (
    <div className="pattern-bg min-h-[80vh]">
      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-4">
        <div className="no-print overflow-hidden rounded-3xl bg-gradient-to-l from-amber-500 via-orange-500 to-rose-500 p-6 text-white shadow-xl sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-3xl font-black">
                <Trophy className="size-9" />{" "}
                {controls?.competitionTitle || "مسابقة ملوك المملكة الحية"}
              </h1>
              <p className="mt-1 font-bold text-white/85">
                ٨ أسئلة • {perQ} ثانية للسؤال • الإجابات تُخلط لكل طالب • التحكم الكامل من لوحة
                المعلم
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-center">
              <div className="rounded-2xl bg-white/20 px-4 py-2 backdrop-blur">
                <p className="text-2xl font-black">{board.length}</p>
                <p className="text-xs font-bold">مشارك في الجولة</p>
              </div>
              <div className="rounded-2xl bg-white/20 px-4 py-2 backdrop-blur">
                <p className="text-2xl font-black">
                  {isLive
                    ? "مباشرة"
                    : status === "paused"
                    ? "موقوفة"
                    : status === "ended"
                    ? "منتهية"
                    : "مغلقة"}
                </p>
                <p className="text-xs font-bold">حالة الجولة</p>
              </div>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-2xl bg-white px-4 py-3 text-sm font-black text-amber-950 shadow hover:bg-amber-50"
              >
                <Printer className="size-4" /> طباعة نتائج المسابقة
              </button>
            </div>
          </div>
        </div>

        <div
          className={`no-print mt-4 rounded-2xl p-3.5 text-center font-black text-white ${statusBanner.cls}`}
        >
          {statusBanner.text}
        </div>
        {notice && (
          <div className="no-print animate-pop mt-3 rounded-2xl bg-violet-700 p-3 text-center font-black text-white">
            {notice}
          </div>
        )}

        <div className="no-print mt-6 grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            {!student ? (
              <div className="animate-pop rounded-3xl bg-white p-8 text-center shadow-lg">
                <LogIn className="mx-auto size-12 text-emerald-700" />
                <h2 className="mt-3 text-xl font-black">
                  سجّل دخولك أولًا للمشاركة في المسابقة
                </h2>
                <Link
                  href="/login?next=/competition"
                  className="mt-4 inline-block rounded-2xl bg-emerald-700 px-6 py-3 font-black text-white"
                >
                  الذهاب لصفحة الدخول
                </Link>
              </div>
            ) : phase === "ready" ? (
              <div className="animate-pop rounded-3xl bg-white p-6 shadow-lg">
                <h2 className="flex items-center gap-2 text-xl font-black text-emerald-950">
                  <Users className="size-6 text-amber-500" /> بطاقة المتسابق
                </h2>
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[#f7f4ec] p-4">
                  <span className="grid size-12 place-items-center rounded-full bg-emerald-700 text-lg font-black text-white">
                    {student.name.slice(0, 1)}
                  </span>
                  <div className="flex-1">
                    <p className="font-black text-emerald-950">{student.name}</p>
                    <p className="text-sm font-bold text-slate-500">
                      شعبة {student.classSection}
                    </p>
                  </div>
                  <Link
                    href="/login"
                    className="rounded-full bg-white px-3 py-1.5 text-sm font-black text-emerald-700 shadow"
                  >
                    تبديل الطالب
                  </Link>
                </div>

                {!classAllowed && (
                  <p className="mt-4 rounded-2xl bg-rose-50 p-3.5 text-center font-black text-rose-700">
                    هذه الجولة مخصّصة حاليًا لشعبة {allowedClass} فقط بأمر المعلم.
                  </p>
                )}

                {alreadyPlayedInRound && (
                  <div className="mt-4 rounded-2xl bg-emerald-50 p-4 text-center font-black text-emerald-900">
                    لقد أنهيت مشاركتك في هذه الجولة بنجاح! نتيجتك:{" "}
                    {alreadyPlayedInRound.score} نقطة ({alreadyPlayedInRound.correct}/
                    {alreadyPlayedInRound.total} صحيحة).
                  </div>
                )}

                <ul className="mt-5 space-y-2 rounded-2xl bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">
                  <li>⚡ كل إجابة صحيحة = ١٠٠ نقطة + نقطتين عن كل ثانية متبقية.</li>
                  <li>
                    ⏱️ زمن كل سؤال: {perQ} ثانية —{" "}
                    {mode === "teacher"
                      ? "المعلم ينقل الأسئلة سؤالاً بسؤال لجميع الأجهزة معًا."
                      : "تنتقل تلقائيًا للسؤال التالي بعد الإجابة."}
                  </li>
                  <li>🎛️ يتحكم المعلم ببدء الجولة وإيقافها وإنهائها من لوحته مباشرة.</li>
                </ul>
                <button
                  onClick={start}
                  disabled={!isLive || !classAllowed || !!alreadyPlayedInRound}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-600 py-4 text-lg font-black text-white shadow disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {alreadyPlayedInRound ? (
                    <>
                      <Flag className="size-6" /> تم تسجيل نتيجتك في هذه الجولة
                    </>
                  ) : isLive ? (
                    <>
                      <Play className="size-6" /> ابدأ السباق الآن
                    </>
                  ) : status === "ended" ? (
                    <>
                      <Flag className="size-6" /> انتهت الجولة — شاهد النتائج
                    </>
                  ) : (
                    <>
                      <PauseCircle className="size-6" /> بانتظار بدء المعلم للجولة…
                    </>
                  )}
                </button>
              </div>
            ) : phase === "play" && currentQ ? (
              <div className="animate-pop rounded-3xl bg-white p-6 shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-black text-emerald-800">
                    السؤال {idx + 1} من {qs.length}
                  </span>
                  {mode === "teacher" && (
                    <span className="flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-800">
                      <Radio className="size-3.5 animate-pulse" /> متزامن مع المعلم
                    </span>
                  )}
                  <span
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-black ${
                      timeLeft <= 5
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    <Timer className="size-4" /> {timeLeft} ث
                  </span>
                  <span className="flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 font-black text-violet-800">
                    <Zap className="size-4" /> {displayScore} نقطة
                  </span>
                </div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all duration-1000 ${
                      timeLeft <= 5 ? "bg-rose-500" : "bg-amber-500"
                    }`}
                    style={{ width: `${(timeLeft / perQ) * 100}%` }}
                  />
                </div>
                <h2 className="mt-5 text-2xl font-black leading-10 text-emerald-950">
                  {currentQ.question}
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {currentQ.opts.map((o, i) => {
                    const isRight = picked && o === currentQ.correct;
                    const isWrong = picked === o && o !== currentQ.correct;
                    return (
                      <button
                        key={o}
                        onClick={() => pick(o)}
                        disabled={!!picked || status !== "live"}
                        className={`rounded-2xl border-2 p-4 text-right text-lg font-black transition ${
                          isRight
                            ? "scale-[1.02] border-emerald-600 bg-emerald-600 text-white"
                            : isWrong
                            ? "border-rose-500 bg-rose-500 text-white"
                            : "border-slate-200 bg-slate-50 hover:border-amber-400 hover:bg-amber-50"
                        }`}
                      >
                        <span className="ml-2 rounded-lg bg-black/10 px-2 py-0.5 text-sm">
                          {["أ", "ب", "ج", "د"][i]}
                        </span>
                        {o}
                      </button>
                    );
                  })}
                </div>
                {picked && (
                  <div className="animate-pop mt-4 space-y-2">
                    <p className="rounded-2xl bg-emerald-50 p-3 font-bold leading-7 text-emerald-900">
                      {picked === "__timeout__"
                        ? `⏰ انتهى الوقت! الإجابة الصحيحة: ${currentQ.correct} — `
                        : picked === currentQ.correct
                        ? "✅ إجابة صحيحة! "
                        : `❌ الإجابة الصحيحة: ${currentQ.correct} — `}
                      {currentQ.explain}
                    </p>
                    {mode === "teacher" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-50 p-3 text-sm font-black text-amber-900">
                        <span>
                          {idx + 1 < qs.length
                            ? "بانتظار انتقال المعلم للسؤال التالي…"
                            : "هذا هو السؤال الأخير! اضغط حفظ النتيجة أو انتظر إنهاء المعلم."}
                        </span>
                        {idx + 1 >= qs.length && (
                          <button
                            onClick={() => void finish()}
                            className="rounded-xl bg-emerald-700 px-4 py-2 text-white"
                          >
                            تسليم نتيجتي الآن
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : phase === "done" ? (
              <div className="animate-pop rounded-3xl bg-white p-6 text-center shadow-lg">
                <Confetti show={displayCorrect >= 6} />
                <span className="mx-auto grid size-20 place-items-center rounded-full bg-amber-100">
                  <Crown className="size-10 text-amber-600" />
                </span>
                <h2 className="mt-3 text-2xl font-black text-emerald-950">
                  انتهى السباق يا {student.name}!
                </h2>
                <div className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-[#f7f4ec] p-3">
                    <p className="text-2xl font-black text-emerald-800">{displayScore}</p>
                    <p className="text-xs font-bold text-slate-500">نقطة</p>
                  </div>
                  <div className="rounded-2xl bg-[#f7f4ec] p-3">
                    <p className="text-2xl font-black text-emerald-800">
                      {displayCorrect}/{qs.length || 8}
                    </p>
                    <p className="text-xs font-bold text-slate-500">إجابات صحيحة</p>
                  </div>
                  <div className="rounded-2xl bg-[#f7f4ec] p-3">
                    <p className="text-2xl font-black text-emerald-800">{myRank || "—"}</p>
                    <p className="text-xs font-bold text-slate-500">ترتيبك في الجولة</p>
                  </div>
                </div>
                <p className="mt-3 font-bold text-slate-500">
                  {displayCorrect >= 7
                    ? "أداء ملكي! 👑"
                    : displayCorrect >= 5
                    ? "أحسنت! راجع ما فاتك وعُد للصدارة في الجولة التالية"
                    : "راجع الدرس التفاعلي ثم انتظر جولة جديدة من المعلم"}
                </p>
                <button
                  onClick={() => {
                    setPhase("ready");
                    setFinalEntry(null);
                  }}
                  className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 font-black text-white shadow"
                >
                  <RotateCcw className="size-4" /> العودة لبطاقة المتسابق
                </button>
              </div>
            ) : null}
          </div>

          {/* لوحة الشرف */}
          <div className="lg:col-span-2">
            <div className="rounded-3xl bg-emerald-950 p-5 text-white shadow-lg">
              <h2 className="flex items-center gap-2 text-xl font-black">
                <Medal className="size-6 text-amber-400" /> لوحة شرف الجولة الحالية
              </h2>
              <div className="mt-3 flex gap-2">
                {["الكل", "سادس أ", "سادس ب"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`rounded-full px-3 py-1.5 text-sm font-black ${
                      filter === f ? "bg-amber-400 text-amber-950" : "bg-white/10"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="mt-4 space-y-2">
                {filtered.length === 0 && (
                  <p className="rounded-2xl bg-white/5 p-4 text-center font-bold text-emerald-200">
                    لا توجد نتائج في هذه الجولة بعد — كن أول الأبطال!
                  </p>
                )}
                {filtered.slice(0, 15).map((e, i) => (
                  <div
                    key={e.id}
                    className={`flex items-center gap-3 rounded-2xl p-3 ${
                      finalEntry?.id === e.id
                        ? "bg-amber-400 text-amber-950"
                        : i === 0
                        ? "bg-white/15"
                        : "bg-white/5"
                    }`}
                  >
                    <span className="w-8 text-center text-xl">
                      {medal[i] || <span className="font-black">{i + 1}</span>}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-black">{e.studentName}</p>
                      <p
                        className={`text-xs font-bold ${
                          finalEntry?.id === e.id ? "text-amber-800" : "text-emerald-300"
                        }`}
                      >
                        {e.classSection} • {e.correct}/{e.total} صحيحة • {e.durationSec} ث
                      </p>
                    </div>
                    <span
                      className="font-black text-amber-300"
                      style={finalEntry?.id === e.id ? { color: "#78350f" } : {}}
                    >
                      {e.score}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-center text-xs font-bold text-emerald-300">
                تتحدث تلقائيًا كل ٣ ثوانٍ — وتظهر النتائج نفسها في لوحة المعلم والسبورة
              </p>
            </div>
          </div>
        </div>

        {/* منطقة طباعة تقرير المسابقة */}
        <div className="print-area hidden rounded-3xl bg-white p-6">
          <div className="border-b-4 border-emerald-700 pb-4 text-center">
            <p className="text-sm font-bold text-slate-500">
              المملكة العربية السعودية • وزارة التعليم • الدراسات الاجتماعية — الصف السادس الابتدائي
            </p>
            <h1 className="mt-1 text-2xl font-black text-emerald-900">
              تقرير نتائج المسابقة الحية — {controls?.competitionTitle || "مسابقة ملوك المملكة"}
            </h1>
            <p className="mt-1 font-bold text-slate-600">
              الشعبة: {filter} • تاريخ التقرير: {new Date().toLocaleDateString("ar-SA")} • عدد
              المتسابقين: {filtered.length}
            </p>
          </div>
          <table className="mt-4 w-full">
            <thead>
              <tr>
                <th>المركز</th>
                <th>اسم الطالب</th>
                <th>الشعبة</th>
                <th>النقاط</th>
                <th>الإجابات الصحيحة</th>
                <th>النسبة</th>
                <th>الزمن</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b, i) => (
                <tr key={b.id}>
                  <td>{i + 1}</td>
                  <td>{b.studentName}</td>
                  <td>{b.classSection}</td>
                  <td>{b.score}</td>
                  <td>
                    {b.correct}/{b.total}
                  </td>
                  <td>{b.total ? Math.round((b.correct / b.total) * 100) : 0}٪</td>
                  <td>{b.durationSec} ثانية</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7}>لا توجد نتائج مسابقة مسجلة حتى الآن.</td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="mt-8 flex justify-between font-bold text-slate-600">
            <p>توقيع المعلم: …………………………</p>
            <p>توقيع مدير المدرسة: …………………………</p>
          </div>
        </div>
      </div>
    </div>
  );
}
