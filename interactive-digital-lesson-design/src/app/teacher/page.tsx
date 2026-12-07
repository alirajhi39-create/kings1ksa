"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Crown,
  LayoutDashboard,
  Megaphone,
  Mic,
  MonitorPlay,
  Play,
  Printer,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  DatabaseZap,
  Eye,
  EyeOff,
  Pause,
  Flag,
  LogIn,
  Lock,
  Unlock,
  ChevronRight,
  ChevronLeft,
  Medal,
  Sliders,
  Upload,
  Sparkles,
} from "lucide-react";
import {
  BOARD_SECTIONS,
  CLASS_SECTIONS,
  COMPETITION_QUESTIONS,
  SLIDE_VOICE_SCRIPTS,
} from "@/lib/lesson-data";
import {
  fmtDate,
  normalizeDigits,
  TEACHER_AUTH_KEY,
  TEACHER_PASSWORD,
} from "@/lib/student";
import { speakArabic, stopSpeaking, playClick, playCorrect, playWrong } from "@/lib/sounds";
import type { VoiceNote } from "@/components/TeacherNotes";

interface Attempt {
  id: number;
  studentName: string;
  classSection: string;
  activityId: string;
  activityTitle: string;
  activityType: string;
  score: number;
  total: number;
  createdAt: string;
}
interface Entry {
  id: number;
  sessionId: string;
  studentName: string;
  classSection: string;
  score: number;
  correct: number;
  total: number;
  durationSec: number;
  createdAt: string;
}
interface Controls {
  soundEnabled: boolean;
  competitionOpen: boolean;
  competitionStatus: string;
  competitionSession: string;
  competitionTitle: string;
  competitionTimePerQ: number;
  competitionAllowedClass: string;
  competitionMode: "self" | "teacher";
  competitionQuestionIndex: number;
  competitionAllowRetake: boolean;
  activeClassSection: string;
  announcement: string;
  boardSection: string;
  slideVoiceAutoPlay: boolean;
  slideVoiceShowBar: boolean;
  voiceCommand: string;
  voiceCommandSection: string;
  voiceCommandAt: string;
}
interface RegisteredStudent {
  id: number;
  studentName: string;
  classSection: string;
  lastLoginAt: string;
}

const ALL_ACTIVITIES = [
  "activity1",
  "fill-saud",
  "activity2",
  "fill-faisal",
  "matching",
  "timeline",
  "final-quiz",
  "exit",
];

function gradeLabel(pct: number) {
  if (pct >= 90) return "ممتاز متفوق 🌟";
  if (pct >= 80) return "جيد جدًا مرتفع";
  if (pct >= 70) return "جيد جدًا";
  if (pct >= 60) return "جيد";
  return "يحتاج للمتابعة";
}

export default function TeacherPage() {
  // بوابة كلمة مرور المعلم (139613)
  const [unlocked, setUnlocked] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [pwd, setPwd] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [showPwd, setShowPwd] = useState(false);

  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [board, setBoard] = useState<Entry[]>([]);
  const [allCompEntries, setAllCompEntries] = useState<Entry[]>([]);
  const [showAllRounds, setShowAllRounds] = useState(false);
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [controls, setControls] = useState<Controls | null>(null);
  const [registered, setRegistered] = useState<RegisteredStudent[]>([]);
  const [compTitle, setCompTitle] = useState("مسابقة ملوك المملكة");
  const [clsFilter, setClsFilter] = useState<string>("الكل");
  const [compClsFilter, setCompClsFilter] = useState<string>("الكل");
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [printMode, setPrintMode] = useState<"all" | "competition">("all");

  // نموذج التعليق الصوتي على الشرائح
  const [nSection, setNSection] = useState("intro");
  const [nTitle, setNTitle] = useState("");
  const [nBody, setNBody] = useState("");
  const [nAudio, setNAudio] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const saved = window.localStorage.getItem(TEACHER_AUTH_KEY);
    if (saved === TEACHER_PASSWORD) setUnlocked(true);
    setAuthChecked(true);
  }, []);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeDigits(pwd);
    if (clean === TEACHER_PASSWORD) {
      window.localStorage.setItem(TEACHER_AUTH_KEY, TEACHER_PASSWORD);
      setUnlocked(true);
      setPwdError("");
      playCorrect();
    } else {
      setPwdError("كلمة المرور غير صحيحة — أدخل الرقم المعتمد للمعلم");
      playWrong();
    }
  };

  const handleLock = () => {
    window.localStorage.removeItem(TEACHER_AUTH_KEY);
    setUnlocked(false);
    setPwd("");
    playClick();
  };

  const load = useCallback(async () => {
    try {
      const [a, b, bAll, n, c, s] = await Promise.all([
        fetch("/api/attempts", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/competition", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/competition?all=1", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/voice-notes", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/controls", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/students/login", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (Array.isArray(a)) setAttempts(a);
      if (Array.isArray(b)) setBoard(b);
      if (Array.isArray(bAll)) setAllCompEntries(bAll);
      if (Array.isArray(n)) setNotes(n);
      if (c) {
        setControls(c);
        setAnnouncement(c.announcement || "");
        if (c.competitionTitle) setCompTitle(c.competitionTitle);
      }
      if (Array.isArray(s)) setRegistered(s);
    } catch {}
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    void load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [unlocked, load]);

  const flash = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(""), 3500);
  };

  const updateControls = async (patch: Record<string, unknown>, customMsg?: string) => {
    const r = await fetch("/api/controls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (r.ok) {
      setControls(await r.json());
      flash(customMsg || "تم تطبيق التحكم فورًا على السبورة وأجهزة الطلاب");
      void load();
    }
  };

  const triggerPrint = (mode: "all" | "competition") => {
    setPrintMode(mode);
    setTimeout(() => window.print(), 120);
  };

  const students = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        cls: string;
        attempts: number;
        pctSum: number;
        done: Set<string>;
        last: string;
        quizBest: number;
      }
    >();
    for (const a of attempts) {
      const k = `${a.studentName}|${a.classSection}`;
      const cur = map.get(k) || {
        name: a.studentName,
        cls: a.classSection,
        attempts: 0,
        pctSum: 0,
        done: new Set<string>(),
        last: a.createdAt,
        quizBest: 0,
      };
      cur.attempts++;
      cur.pctSum += a.total ? (a.score / a.total) * 100 : 0;
      cur.done.add(a.activityId);
      if (new Date(a.createdAt) > new Date(cur.last)) cur.last = a.createdAt;
      if (a.activityId === "final-quiz") cur.quizBest = Math.max(cur.quizBest, a.score);
      map.set(k, cur);
    }
    return [...map.values()]
      .map((s) => ({
        ...s,
        avg: s.attempts ? Math.round(s.pctSum / s.attempts) : 0,
        completion: Math.round(
          (ALL_ACTIVITIES.filter((x) => s.done.has(x)).length / ALL_ACTIVITIES.length) * 100
        ),
      }))
      .filter(
        (s) =>
          (clsFilter === "الكل" || s.cls === clsFilter) &&
          (!search || s.name.includes(search))
      )
      .sort((a, b) => b.completion - a.completion || b.avg - a.avg);
  }, [attempts, clsFilter, search]);

  const activeCompSource = showAllRounds ? allCompEntries : board;
  const filteredComp = useMemo(
    () =>
      activeCompSource.filter(
        (e) =>
          (compClsFilter === "الكل" || e.classSection === compClsFilter) &&
          (!search || e.studentName.includes(search))
      ),
    [activeCompSource, compClsFilter, search]
  );

  const compStats = useMemo(() => {
    const rowsA = activeCompSource.filter((e) => e.classSection === "سادس أ");
    const rowsB = activeCompSource.filter((e) => e.classSection === "سادس ب");
    const avgScore = activeCompSource.length
      ? Math.round(
          activeCompSource.reduce((s, e) => s + e.score, 0) / activeCompSource.length
        )
      : 0;
    const avgAcc = activeCompSource.length
      ? Math.round(
          activeCompSource.reduce(
            (s, e) => s + (e.total ? (e.correct / e.total) * 100 : 0),
            0
          ) / activeCompSource.length
        )
      : 0;
    return {
      total: activeCompSource.length,
      avgScore,
      avgAcc,
      topA: rowsA[0] || null,
      topB: rowsB[0] || null,
      countA: rowsA.length,
      countB: rowsB.length,
    };
  }, [activeCompSource]);

  const filteredAttempts = useMemo(
    () =>
      attempts.filter(
        (a) =>
          (clsFilter === "الكل" || a.classSection === clsFilter) &&
          (!search || a.studentName.includes(search))
      ),
    [attempts, clsFilter, search]
  );

  const stats = useMemo(() => {
    const uniq = new Set(attempts.map((a) => `${a.studentName}|${a.classSection}`));
    const avg = attempts.length
      ? Math.round(
          attempts.reduce((s, a) => s + (a.total ? (a.score / a.total) * 100 : 0), 0) /
            attempts.length
        )
      : 0;
    const perClass = CLASS_SECTIONS.map((c) => {
      const rows = attempts.filter((a) => a.classSection === c);
      const us = new Set(rows.map((a) => a.studentName)).size;
      const av = rows.length
        ? Math.round(
            rows.reduce((s, a) => s + (a.total ? (a.score / a.total) * 100 : 0), 0) /
              rows.length
          )
        : 0;
      const comp = activeCompSource.filter((b) => b.classSection === c).length;
      return { c, students: us, attempts: rows.length, avg: av, comp };
    });
    const actStats = ALL_ACTIVITIES.map((id) => {
      const rows = attempts.filter((a) => a.activityId === id);
      return {
        id,
        title: rows[0]?.activityTitle || id,
        count: rows.length,
        avg: rows.length
          ? Math.round(
              rows.reduce((s, a) => s + (a.total ? (a.score / a.total) * 100 : 0), 0) /
                rows.length
            )
          : 0,
      };
    });
    return { students: uniq.size, avg, perClass, actStats };
  }, [attempts, activeCompSource]);

  // التسجيل الصوتي للمعلم
  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => chunksRef.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onload = () => setNAudio(String(reader.result));
        reader.readAsDataURL(blob);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      flash("تعذر الوصول للميكروفون — يمكنك كتابة التعليق أو رفع ملف صوتي جاهز");
    }
  };
  const stopRec = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_500_000) {
      flash("حجم الملف الصوتي كبير — اختر ملفًا أقل من 3.5 ميجابايت");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setNAudio(String(reader.result));
    reader.readAsDataURL(file);
  };

  const loadDefaultScriptToEditor = (sec: string) => {
    const def = SLIDE_VOICE_SCRIPTS[sec];
    if (def) {
      setNTitle(def.title);
      setNBody(def.text);
    }
  };

  const saveNote = async () => {
    if (!nTitle.trim()) return;
    const r = await fetch("/api/voice-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: nTitle,
        body: nBody,
        targetSection: nSection,
        audioData: nAudio,
      }),
    });
    if (r.ok) {
      setNTitle("");
      setNBody("");
      setNAudio(null);
      flash("تم نشر التعليق الصوتي على الشريحة المحددة بنجاح");
      void load();
    } else flash("حدث خطأ أثناء حفظ التعليق");
  };

  const toggleNote = async (n: VoiceNote) => {
    await fetch("/api/voice-notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: n.id, isPublished: !n.isPublished }),
    });
    void load();
  };

  const deleteNote = async (id: number) => {
    await fetch(`/api/voice-notes?id=${id}`, { method: "DELETE" });
    void load();
  };

  const deleteCompEntry = async (id: number) => {
    await fetch(`/api/competition?id=${id}`, { method: "DELETE" });
    flash("تم حذف النتيجة من المسابقة");
    void load();
  };

  const seed = async () => {
    await fetch("/api/seed", { method: "POST" });
    flash("تمت إضافة بيانات تجريبية للدرس والمسابقة");
    void load();
  };

  const clearAll = async () => {
    if (!confirm("حذف جميع محاولات الطلاب ونتائج المسابقة؟")) return;
    await fetch("/api/attempts", { method: "DELETE" });
    await fetch("/api/competition?all=1", { method: "DELETE" });
    flash("تم تصفير جميع البيانات");
    void load();
  };

  const currentBoardIdx = Math.max(
    0,
    BOARD_SECTIONS.findIndex((s) => s.id === (controls?.boardSection || "intro"))
  );
  const currentSlideId = BOARD_SECTIONS[currentBoardIdx]?.id || "intro";
  const currentSlideScript = SLIDE_VOICE_SCRIPTS[currentSlideId];

  const printClass = clsFilter === "الكل" ? "سادس أ وسادس ب" : clsFilter;
  const printCompClass = compClsFilter === "الكل" ? "سادس أ وسادس ب" : compClsFilter;

  if (!authChecked) return null;

  // شاشة كلمة مرور المعلم (139613)
  if (!unlocked) {
    return (
      <div className="pattern-bg flex min-h-[82vh] items-center justify-center px-4 py-10">
        <div className="animate-pop w-full max-w-md overflow-hidden rounded-[2rem] bg-white shadow-2xl">
          <div className="bg-emerald-950 p-6 text-center text-white">
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-amber-400 text-amber-950 shadow">
              <Lock className="size-8" />
            </span>
            <h1 className="mt-4 text-2xl font-black">بوابة المعلم المحمية</h1>
            <p className="mt-1 text-sm font-bold text-emerald-200">
              أدخل كلمة مرور المعلم للوصول إلى لوحة المتابعة والتحكم في الشرائح والمسابقة
            </p>
          </div>
          <form onSubmit={handleUnlock} className="p-6">
            <label className="mb-2 block text-sm font-extrabold text-emerald-950">
              كلمة مرور المعلم
            </label>
            <div className="relative">
              <input
                type={showPwd ? "text" : "password"}
                inputMode="numeric"
                value={pwd}
                onChange={(e) => setPwd(e.target.value)}
                placeholder="أدخل كلمة المرور…"
                autoFocus
                className="w-full rounded-2xl border-2 border-slate-200 px-4 py-3.5 text-center text-xl font-black tracking-widest outline-none focus:border-emerald-600"
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-slate-400 hover:text-emerald-700"
              >
                {showPwd ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>

            {pwdError && (
              <p className="animate-pop mt-3 rounded-2xl bg-rose-50 p-3 text-center text-sm font-black text-rose-700">
                {pwdError}
              </p>
            )}

            <button
              type="submit"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-4 text-lg font-black text-white shadow hover:bg-emerald-600"
            >
              <Unlock className="size-5" /> فتح لوحة المعلم
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="pattern-bg">
      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-4">
        {/* ترويسة لوحة المعلم */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-black text-emerald-950 sm:text-3xl">
            <LayoutDashboard className="size-8 text-emerald-700" /> لوحة تحكم ومتابعة المعلم
          </h1>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={load}
              className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-black shadow"
            >
              <RefreshCw className="size-4" /> تحديث
            </button>
            <button
              onClick={seed}
              className="flex items-center gap-1.5 rounded-full bg-violet-600 px-4 py-2 text-sm font-black text-white shadow"
            >
              <DatabaseZap className="size-4" /> بيانات تجريبية
            </button>
            <button
              onClick={() => triggerPrint("competition")}
              className="flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-sm font-black text-amber-950 shadow hover:bg-amber-400"
            >
              <Printer className="size-4" /> طباعة تقرير المسابقة 🏆
            </button>
            <button
              onClick={() => triggerPrint("all")}
              className="flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-sm font-black text-white shadow hover:bg-emerald-600"
            >
              <Printer className="size-4" /> طباعة تقرير الدرس الشامل
            </button>
            <button
              onClick={clearAll}
              className="flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-sm font-black text-white shadow"
            >
              <Trash2 className="size-4" /> تصفير
            </button>
            <button
              onClick={handleLock}
              className="flex items-center gap-1.5 rounded-full bg-slate-800 px-4 py-2 text-sm font-black text-white shadow"
            >
              <Lock className="size-4" /> قفل اللوحة
            </button>
          </div>
        </div>

        {msg && (
          <p className="no-print animate-pop mt-3 rounded-2xl bg-emerald-700 p-3 text-center font-black text-white">
            {msg}
          </p>
        )}

        {/* ١) التحكم في الشرائح والتعليق الصوتي عليها */}
        <div className="no-print mt-5 rounded-3xl bg-emerald-950 p-5 text-white shadow-xl sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-black text-amber-300">
                <MonitorPlay className="size-6" /> التحكم في الشرائح والتعليق الصوتي المباشر
              </h2>
              <p className="mt-0.5 text-sm font-bold text-emerald-200">
                اختر الشريحة المعروضة على السبورة وتحكم بتشغيل أو إيقاف التعليق الصوتي عليها
                فورًا
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() =>
                  updateControls(
                    {
                      boardSection:
                        BOARD_SECTIONS[
                          (currentBoardIdx - 1 + BOARD_SECTIONS.length) %
                            BOARD_SECTIONS.length
                        ].id,
                    },
                    "تم الانتقال للشريحة السابقة"
                  )
                }
                className="flex items-center gap-1 rounded-xl bg-white/10 px-3.5 py-2 text-sm font-black hover:bg-white/20"
              >
                <ChevronRight className="size-4" /> الشريحة السابقة
              </button>
              <button
                onClick={() =>
                  updateControls(
                    {
                      boardSection:
                        BOARD_SECTIONS[(currentBoardIdx + 1) % BOARD_SECTIONS.length].id,
                    },
                    "تم الانتقال للشريحة التالية"
                  )
                }
                className="flex items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2 text-sm font-black text-amber-950 hover:bg-amber-300"
              >
                الشريحة التالية <ChevronLeft className="size-4" />
              </button>
            </div>
          </div>

          {/* أزرار الشرائح الثمان */}
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {BOARD_SECTIONS.map((s) => {
              const active = controls?.boardSection === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setNSection(s.id);
                    void updateControls(
                      { boardSection: s.id },
                      `تم عرض «${s.label}» على السبورة`
                    );
                  }}
                  className={`rounded-2xl p-3 text-right text-sm font-black transition ${
                    active
                      ? "bg-amber-400 text-amber-950 shadow-lg ring-2 ring-white"
                      : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          {/* شريط التحكم في التعليق الصوتي للشريحة الحالية */}
          <div className="mt-4 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-amber-300">
                  🔊 {currentSlideScript?.title || "التعليق الصوتي للشريحة الحالية"}
                </p>
                <p className="mt-1 text-sm leading-6 text-emerald-100">
                  {currentSlideScript?.text}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    if (currentSlideScript) {
                      speakArabic(`${currentSlideScript.title}. ${currentSlideScript.text}`);
                    }
                    void updateControls(
                      {
                        voiceCommand: "play",
                        voiceCommandSection: currentSlideId,
                      },
                      "تم تشغيل التعليق الصوتي على الشريحة"
                    );
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-black text-white shadow hover:bg-emerald-400"
                >
                  <Play className="size-4" /> تشغيل التعليق الصوتي للشريحة
                </button>
                <button
                  onClick={() => {
                    stopSpeaking();
                    void updateControls(
                      {
                        voiceCommand: "stop",
                        voiceCommandSection: currentSlideId,
                      },
                      "تم إيقاف التعليق الصوتي على الشريحة"
                    );
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-black text-white shadow hover:bg-rose-500"
                >
                  <Square className="size-4" /> إيقاف الصوت
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
              <button
                onClick={() =>
                  controls &&
                  updateControls({ soundEnabled: !controls.soundEnabled })
                }
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black ${
                  controls?.soundEnabled ? "bg-emerald-600" : "bg-rose-700"
                }`}
              >
                {controls?.soundEnabled ? (
                  <Volume2 className="size-4" />
                ) : (
                  <VolumeX className="size-4" />
                )}
                الأصوات التفاعلية لدى الطلاب: {controls?.soundEnabled ? "مفعّلة" : "صامتة"}
              </button>
              <button
                onClick={() =>
                  controls &&
                  updateControls({ slideVoiceAutoPlay: !controls.slideVoiceAutoPlay })
                }
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black ${
                  controls?.slideVoiceAutoPlay
                    ? "bg-amber-400 text-amber-950"
                    : "bg-white/10"
                }`}
              >
                التشغيل التلقائي للتعليق عند تغيير الشريحة:{" "}
                {controls?.slideVoiceAutoPlay ? "مفعّل" : "متوقف"}
              </button>
              <button
                onClick={() =>
                  controls &&
                  updateControls({ slideVoiceShowBar: !controls.slideVoiceShowBar })
                }
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black ${
                  controls?.slideVoiceShowBar ? "bg-sky-600" : "bg-white/10"
                }`}
              >
                شريط التعليق الصوتي على الشرائح:{" "}
                {controls?.slideVoiceShowBar ? "ظاهر" : "مخفي"}
              </button>
            </div>
          </div>

          {/* الشعبة المتاحة وإعلان المعلم */}
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10">
              <p className="text-xs font-black text-emerald-200">
                تحديد الشعبة النشطة عند دخول الطلاب (بدون رقم أكاديمي أو رمز):
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {["الكل", ...CLASS_SECTIONS].map((sec) => (
                  <button
                    key={sec}
                    onClick={() =>
                      updateControls(
                        { activeClassSection: sec },
                        `تم ضبط شعبة الدخول على: ${sec}`
                      )
                    }
                    className={`rounded-xl px-3.5 py-2 text-xs font-black ${
                      (controls?.activeClassSection || "الكل") === sec
                        ? "bg-amber-400 text-amber-950"
                        : "bg-white/10"
                    }`}
                  >
                    {sec === "الكل" ? "الشعبتان معًا (سادس أ + سادس ب)" : `تخصيص لـ ${sec}`}
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10">
              <p className="flex items-center gap-1.5 text-xs font-black text-emerald-200">
                <Megaphone className="size-4" /> إعلان عاجل يظهر أعلى الدرس والسبورة:
              </p>
              <div className="mt-2 flex gap-2">
                <input
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  placeholder="مثال: ركزوا على إنجازات الملك فيصل استعدادًا للمسابقة…"
                  className="flex-1 rounded-xl bg-white/10 px-3 py-2 text-sm font-bold text-white placeholder:text-emerald-300/60 outline-none ring-1 ring-white/20"
                />
                <button
                  onClick={() => updateControls({ announcement }, "تم نشر الإعلان")}
                  className="rounded-xl bg-amber-400 px-4 text-sm font-black text-amber-950"
                >
                  نشر
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ٢) التحكم الكامل في مسابقة الأجهزة + نتائج المسابقة التفصيلية */}
        <div className="no-print mt-6 rounded-3xl border-2 border-amber-300 bg-white p-5 shadow-xl sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl bg-amber-500 text-white shadow">
                <Trophy className="size-7" />
              </span>
              <div>
                <h2 className="text-xl font-black text-emerald-950 sm:text-2xl">
                  التحكم الكامل في مسابقة الأجهزة الحية ونتائجها
                </h2>
                <p className="text-sm font-bold text-slate-500">
                  الحالة الآن:{" "}
                  <span className="font-black text-rose-600">
                    {
                      {
                        live: "🔴 مباشرة الآن على أجهزة الطلاب",
                        paused: "⏸️ موقوفة مؤقتًا",
                        ended: "🏁 منتهية (عرض الفائزين)",
                        closed: "🔒 مغلقة",
                      }[controls?.competitionStatus || "closed"]
                    }
                  </span>{" "}
                  • عدد المشاركين: {activeCompSource.length}
                </p>
              </div>
            </div>
            <button
              onClick={() => triggerPrint("competition")}
              className="flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 font-black text-amber-950 shadow hover:bg-amber-400"
            >
              <Printer className="size-5" /> طباعة تقرير المسابقة الرسمي
            </button>
          </div>

          {/* أزرار قيادة المسابقة */}
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl bg-[#fbfaf7] p-4 ring-1 ring-slate-200">
              <p className="flex items-center gap-2 font-black text-emerald-950">
                <Sliders className="size-5 text-amber-600" /> قيادة جولة المسابقة
              </p>
              <label className="mt-3 block text-xs font-extrabold text-slate-600">
                عنوان جولة المسابقة
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  value={compTitle}
                  onChange={(e) => setCompTitle(e.target.value)}
                  className="flex-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 font-bold outline-none focus:border-amber-500"
                />
                <button
                  onClick={() =>
                    updateControls(
                      { competitionTitle: compTitle },
                      "تم تحديث عنوان المسابقة"
                    )
                  }
                  className="rounded-xl bg-slate-800 px-3 text-xs font-black text-white"
                >
                  حفظ العنوان
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button
                  onClick={() =>
                    updateControls(
                      { startCompetition: true, competitionTitle: compTitle },
                      "انطلقت جولة مسابقة جديدة على أجهزة الطلاب!"
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-3 text-sm font-black text-white shadow hover:bg-rose-500"
                >
                  <Play className="size-4" /> بدء جولة جديدة
                </button>
                <button
                  onClick={() =>
                    updateControls(
                      { openCompetitionWithoutReset: true },
                      "تم فتح المسابقة على أجهزة الطلاب"
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-3 text-sm font-black text-white shadow hover:bg-emerald-500"
                >
                  <Play className="size-4" /> فتح الجولة الحالية
                </button>
                <button
                  onClick={() =>
                    updateControls(
                      { pauseCompetition: true },
                      "تم إيقاف المسابقة مؤقتًا على أجهزة الطلاب"
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-3 text-sm font-black text-amber-950 shadow hover:bg-amber-400"
                >
                  <Pause className="size-4" /> إيقاف مؤقت
                </button>
                <button
                  onClick={() =>
                    updateControls(
                      { resumeCompetition: true },
                      "تم استئناف المسابقة على أجهزة الطلاب"
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-3 text-sm font-black text-white shadow hover:bg-teal-500"
                >
                  <Play className="size-4" /> استئناف الجولة
                </button>
                <button
                  onClick={() =>
                    updateControls(
                      { endCompetition: true },
                      "تم إنهاء الجولة وإعلان النتائج النهائية"
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-3 text-sm font-black text-white shadow hover:bg-indigo-500"
                >
                  <Flag className="size-4" /> إنهاء وإعلان الفائزين
                </button>
                <button
                  onClick={() =>
                    updateControls(
                      { closeCompetition: true },
                      "تم إغلاق المسابقة"
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-600 py-3 text-sm font-black text-white shadow hover:bg-slate-500"
                >
                  <Lock className="size-4" /> إغلاق المسابقة
                </button>
              </div>
            </div>

            {/* إعدادات الأجهزة المتقدمة */}
            <div className="rounded-2xl bg-[#fbfaf7] p-4 ring-1 ring-slate-200">
              <p className="font-black text-emerald-950">
                ⚙️ إعدادات أجهزة الطلاب في المسابقة
              </p>

              {/* زمن السؤال */}
              <div className="mt-3">
                <span className="text-xs font-extrabold text-slate-600">
                  زمن كل سؤال على أجهزة الطلاب:
                </span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {[10, 15, 20, 30, 45].map((sec) => (
                    <button
                      key={sec}
                      onClick={() =>
                        updateControls(
                          { competitionTimePerQ: sec },
                          `تم ضبط زمن السؤال على ${sec} ثانية`
                        )
                      }
                      className={`rounded-xl px-3 py-1.5 text-xs font-black ${
                        (controls?.competitionTimePerQ || 20) === sec
                          ? "bg-amber-500 text-amber-950"
                          : "bg-white ring-1 ring-slate-200"
                      }`}
                    >
                      {sec} ثانية
                    </button>
                  ))}
                </div>
              </div>

              {/* الشعبة المسموح لها */}
              <div className="mt-3">
                <span className="text-xs font-extrabold text-slate-600">
                  تخصيص المسابقة للشعبة:
                </span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {["الكل", "سادس أ", "سادس ب"].map((cls) => (
                    <button
                      key={cls}
                      onClick={() =>
                        updateControls(
                          { competitionAllowedClass: cls },
                          `تم تخصيص المسابقة لـ: ${cls}`
                        )
                      }
                      className={`rounded-xl px-3 py-1.5 text-xs font-black ${
                        (controls?.competitionAllowedClass || "الكل") === cls
                          ? "bg-emerald-700 text-white"
                          : "bg-white ring-1 ring-slate-200"
                      }`}
                    >
                      {cls === "الكل" ? "الكل (منافسة بين سادس أ وسادس ب)" : `${cls} فقط`}
                    </button>
                  ))}
                </div>
              </div>

              {/* وضع سير الأسئلة: انطلاق ذاتي أو سؤالاً بسؤال */}
              <div className="mt-3">
                <span className="text-xs font-extrabold text-slate-600">
                  طريقة انتقال الأسئلة على الأجهزة:
                </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      updateControls(
                        { competitionMode: "self" },
                        "تم تفعيل وضع الانطلاق الحر على أجهزة الطلاب"
                      )
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-black ${
                      (controls?.competitionMode || "self") === "self"
                        ? "bg-violet-600 text-white"
                        : "bg-white ring-1 ring-slate-200"
                    }`}
                  >
                    انطلاق ذاتي لكل طالب
                  </button>
                  <button
                    onClick={() =>
                      updateControls(
                        { competitionMode: "teacher" },
                        "تم تفعيل وضع تحكم المعلم سؤالاً بسؤال"
                      )
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-black ${
                      controls?.competitionMode === "teacher"
                        ? "bg-violet-600 text-white"
                        : "bg-white ring-1 ring-slate-200"
                    }`}
                  >
                    تحكم المعلم سؤالاً بسؤال
                  </button>
                  <button
                    onClick={() =>
                      controls &&
                      updateControls({
                        competitionAllowRetake: !controls.competitionAllowRetake,
                      })
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-black ${
                      controls?.competitionAllowRetake !== false
                        ? "bg-sky-600 text-white"
                        : "bg-slate-700 text-white"
                    }`}
                  >
                    {controls?.competitionAllowRetake !== false
                      ? "السماح بإعادة المحاولة: نعم"
                      : "محاولة واحدة فقط لكل طالب"}
                  </button>
                </div>
              </div>

              {/* شريط التحكم بالسؤال عند تفعيل وضع المعلم سؤالاً بسؤال */}
              {controls?.competitionMode === "teacher" && (
                <div className="mt-3 rounded-xl bg-violet-50 p-3 ring-1 ring-violet-200">
                  <p className="text-xs font-black text-violet-950">
                    السؤال المعروض الآن على أجهزة جميع الطلاب: (
                    {(controls.competitionQuestionIndex || 0) + 1}/8){" "}
                    {COMPETITION_QUESTIONS[controls.competitionQuestionIndex || 0]?.question}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {COMPETITION_QUESTIONS.map((q, i) => (
                      <button
                        key={q.id}
                        onClick={() =>
                          updateControls(
                            { competitionQuestionIndex: i },
                            `تم نقل أجهزة الطلاب إلى السؤال ${i + 1}`
                          )
                        }
                        className={`rounded-lg px-2.5 py-1 text-xs font-black ${
                          (controls.competitionQuestionIndex || 0) === i
                            ? "bg-violet-700 text-white"
                            : "bg-white text-violet-900"
                        }`}
                      >
                        س{i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ملخص نتائج المسابقة والمنصة التتويجية */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-amber-50 p-4">
              <p className="text-xs font-bold text-amber-800">إجمالي المتسابقين</p>
              <p className="mt-1 text-2xl font-black text-amber-950">
                {compStats.total} طالب
              </p>
              <p className="text-xs font-bold text-amber-700">
                سادس أ: {compStats.countA} • سادس ب: {compStats.countB}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-4">
              <p className="text-xs font-bold text-emerald-800">متصدر سادس أ 🥇</p>
              <p className="mt-1 truncate text-lg font-black text-emerald-950">
                {compStats.topA ? compStats.topA.studentName : "—"}
              </p>
              <p className="text-xs font-bold text-emerald-700">
                {compStats.topA
                  ? `${compStats.topA.score} نقطة (${compStats.topA.correct}/${compStats.topA.total})`
                  : "لا مشاركات بعد"}
              </p>
            </div>
            <div className="rounded-2xl bg-sky-50 p-4">
              <p className="text-xs font-bold text-sky-800">متصدر سادس ب 🥇</p>
              <p className="mt-1 truncate text-lg font-black text-sky-950">
                {compStats.topB ? compStats.topB.studentName : "—"}
              </p>
              <p className="text-xs font-bold text-sky-700">
                {compStats.topB
                  ? `${compStats.topB.score} نقطة (${compStats.topB.correct}/${compStats.topB.total})`
                  : "لا مشاركات بعد"}
              </p>
            </div>
            <div className="rounded-2xl bg-violet-50 p-4">
              <p className="text-xs font-bold text-violet-800">متوسط الدقة والنقاط</p>
              <p className="mt-1 text-2xl font-black text-violet-950">
                {compStats.avgAcc}٪ دقة
              </p>
              <p className="text-xs font-bold text-violet-700">
                متوسط النقاط: {compStats.avgScore}
              </p>
            </div>
          </div>

          {/* جدول نتائج المسابقة الكامل مع الفلترة */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {["الكل", "سادس أ", "سادس ب"].map((c) => (
                <button
                  key={c}
                  onClick={() => setCompClsFilter(c)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-black ${
                    compClsFilter === c
                      ? "bg-amber-500 text-amber-950"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {c === "الكل" ? "كل الشعب" : `شعبة ${c}`}
                </button>
              ))}
              <button
                onClick={() => setShowAllRounds(!showAllRounds)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-black ${
                  showAllRounds
                    ? "bg-violet-600 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {showAllRounds ? "يعرض: جميع الجولات" : "يعرض: الجولة الحالية فقط"}
              </button>
            </div>
            <button
              onClick={async () => {
                if (confirm("تصفير نتائج الجولة الحالية من المسابقة؟")) {
                  await fetch("/api/competition", { method: "DELETE" });
                  flash("تم تصفير نتائج الجولة الحالية");
                  void load();
                }
              }}
              className="rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-black text-rose-700 hover:bg-rose-100"
            >
              تصفير نتائج الجولة الحالية
            </button>
          </div>

          <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-100">
            <table className="w-full min-w-[720px] text-right">
              <thead className="bg-amber-50 text-xs font-black text-amber-950">
                <tr>
                  <th className="p-3">المركز</th>
                  <th className="p-3">اسم الطالب</th>
                  <th className="p-3">الشعبة</th>
                  <th className="p-3">النقاط</th>
                  <th className="p-3">الإجابات الصحيحة</th>
                  <th className="p-3">النسبة والتقدير</th>
                  <th className="p-3">الزمن</th>
                  <th className="p-3">الوقت</th>
                  <th className="p-3">إجراء</th>
                </tr>
              </thead>
              <tbody>
                {filteredComp.map((e, i) => {
                  const pct = e.total ? Math.round((e.correct / e.total) * 100) : 0;
                  return (
                    <tr key={e.id} className="border-t hover:bg-amber-50/40">
                      <td className="p-3 font-black">
                        {["🥇 ١", "🥈 ٢", "🥉 ٣"][i] || i + 1}
                      </td>
                      <td className="p-3 font-black text-emerald-950">{e.studentName}</td>
                      <td className="p-3 font-bold">{e.classSection}</td>
                      <td className="p-3 font-black text-amber-700">{e.score}</td>
                      <td className="p-3 font-bold">
                        {e.correct} من {e.total}
                      </td>
                      <td className="p-3 text-sm font-bold">
                        {pct}٪ — {gradeLabel(pct)}
                      </td>
                      <td className="p-3 text-sm font-bold">{e.durationSec} ث</td>
                      <td className="p-3 text-xs text-slate-500">{fmtDate(e.createdAt)}</td>
                      <td className="p-3">
                        <button
                          onClick={() => deleteCompEntry(e.id)}
                          title="حذف النتيجة"
                          className="rounded-full bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredComp.length === 0 && (
                  <tr>
                    <td colSpan={9} className="p-6 text-center font-bold text-slate-400">
                      لا توجد نتائج مسابقة مطابقة — اضغط «بدء جولة جديدة» ليبدأ الطلاب من
                      أجهزتهم أو «بيانات تجريبية» للاستعراض.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ٣) إدارة وإضافة التعليقات الصوتية على الشرائح */}
        <div className="no-print mt-6 rounded-3xl bg-white p-5 shadow-lg sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-black text-emerald-950">
                <Mic className="size-6 text-violet-600" /> تخصيص وتسجيل التعليق الصوتي على
                الشرائح
              </h2>
              <p className="text-sm font-bold text-slate-500">
                اختر أي شريحة لتسجيل تعليق بصوتك أو كتابة شرح يُقرأ صوتيًا عليها في السبورة
                والدرس
              </p>
            </div>
            <button
              onClick={() => loadDefaultScriptToEditor(nSection)}
              className="flex items-center gap-1.5 rounded-full bg-violet-100 px-4 py-2 text-xs font-black text-violet-900 hover:bg-violet-200"
            >
              <Sparkles className="size-4" /> نسخ النص الافتراضي للشريحة لتعديله
            </button>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <label className="block text-xs font-extrabold text-slate-600">
                ١. اختر الشريحة المستهدفة
              </label>
              <select
                value={nSection}
                onChange={(e) => setNSection(e.target.value)}
                className="mt-1 w-full rounded-2xl border-2 border-slate-200 bg-white px-3 py-2.5 font-black outline-none focus:border-violet-500"
              >
                {BOARD_SECTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>

              <label className="mt-3 block text-xs font-extrabold text-slate-600">
                ٢. عنوان التعليق الصوتي على الشريحة
              </label>
              <input
                value={nTitle}
                onChange={(e) => setNTitle(e.target.value)}
                placeholder="مثال: تنبيه مهم حول إنجازات الملك سعود…"
                className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 font-bold outline-none focus:border-violet-500"
              />

              <label className="mt-3 block text-xs font-extrabold text-slate-600">
                ٣. نص التعليق الصوتي (يُقرأ آليًا بالعربية أو يرافق تسجيلك)
              </label>
              <textarea
                value={nBody}
                onChange={(e) => setNBody(e.target.value)}
                rows={3}
                placeholder="اكتب الشرح هنا أو سجل بصوتك أدناه…"
                className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-2.5 font-bold outline-none focus:border-violet-500"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {!recording ? (
                  <button
                    onClick={startRec}
                    className="flex items-center gap-1.5 rounded-2xl bg-rose-600 px-4 py-2.5 text-sm font-black text-white shadow"
                  >
                    <Mic className="size-4" /> تسجيل بصوتي من الميكروفون
                  </button>
                ) : (
                  <button
                    onClick={stopRec}
                    className="flex animate-pulse items-center gap-1.5 rounded-2xl bg-rose-800 px-4 py-2.5 text-sm font-black text-white"
                  >
                    <Square className="size-4" /> إيقاف التسجيل…
                  </button>
                )}
                <label className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-slate-100 px-4 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-200">
                  <Upload className="size-4" /> رفع ملف صوتي
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={() => (nBody || nTitle) && speakArabic(`${nTitle}. ${nBody}`)}
                  className="flex items-center gap-1.5 rounded-2xl bg-violet-100 px-4 py-2.5 text-sm font-black text-violet-800"
                >
                  <Play className="size-4" /> معاينة القراءة
                </button>
                <button
                  onClick={() => stopSpeaking()}
                  className="rounded-2xl bg-slate-100 px-3 py-2.5 text-sm font-black text-slate-600"
                >
                  إيقاف
                </button>
              </div>
              {nAudio && (
                <div className="mt-3 flex items-center gap-2">
                  <audio controls src={nAudio} className="h-10 flex-1" />
                  <button
                    onClick={() => setNAudio(null)}
                    className="rounded-xl bg-rose-100 px-3 py-2 text-xs font-black text-rose-700"
                  >
                    إزالة التسجيل
                  </button>
                </div>
              )}
              <button
                onClick={saveNote}
                disabled={!nTitle.trim()}
                className="mt-3 w-full rounded-2xl bg-violet-600 py-3 font-black text-white shadow disabled:opacity-40"
              >
                حفظ ونشر التعليق الصوتي على الشريحة
              </button>
            </div>

            {/* قائمة التعليقات الصوتية المضافة على الشرائح */}
            <div>
              <p className="text-xs font-extrabold text-slate-600">
                التعليقات الصوتية المخصصة المنشورة على الشرائح ({notes.length})
              </p>
              <div className="mt-2 max-h-80 space-y-2 overflow-y-auto">
                {notes.map((n) => {
                  const slideLabel =
                    BOARD_SECTIONS.find((s) => s.id === n.targetSection)?.label ||
                    n.targetSection;
                  return (
                    <div
                      key={n.id}
                      className="flex items-center gap-2 rounded-2xl bg-[#fbfaf7] p-3 ring-1 ring-slate-100"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-black text-emerald-950">
                          {n.title}{" "}
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-800">
                            {slideLabel}
                          </span>{" "}
                          {n.audioData && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs text-rose-700">
                              تسجيل صوتي
                            </span>
                          )}
                        </p>
                        <p className="truncate text-sm text-slate-500">{n.body}</p>
                      </div>
                      <button
                        onClick={() =>
                          updateControls(
                            {
                              boardSection: n.targetSection,
                              voiceCommand: "play",
                              voiceCommandSection: n.targetSection,
                            },
                            `تم عرض الشريحة وتشغيل التعليق الصوتي: ${n.title}`
                          )
                        }
                        title="عرض الشريحة وتشغيل التعليق الآن"
                        className="grid size-9 place-items-center rounded-full bg-amber-100 text-amber-800"
                      >
                        <Play className="size-4" />
                      </button>
                      <button
                        onClick={() => toggleNote(n)}
                        title={n.isPublished ? "إخفاء عن الشريحة" : "إظهار على الشريحة"}
                        className={`grid size-9 place-items-center rounded-full ${
                          n.isPublished
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {n.isPublished ? (
                          <Eye className="size-4" />
                        ) : (
                          <EyeOff className="size-4" />
                        )}
                      </button>
                      <button
                        onClick={() => deleteNote(n.id)}
                        className="grid size-9 place-items-center rounded-full bg-rose-100 text-rose-600"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  );
                })}
                {notes.length === 0 && (
                  <p className="rounded-2xl bg-slate-50 p-5 text-center text-sm font-bold text-slate-400">
                    التعليقات الصوتية الافتراضية مفعّلة على جميع الشرائح الثمان — يمكنك
                    إضافة تعليقك الصوتي أو تسجيل صوتك لأي شريحة من النموذج المجاور.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ٤) متابعة تقدم الطلاب والأنشطة */}
        <div className="no-print mt-6 flex flex-wrap items-center gap-2">
          {["الكل", ...CLASS_SECTIONS].map((c) => (
            <button
              key={c}
              onClick={() => setClsFilter(c)}
              className={`rounded-full px-4 py-2 font-black shadow-sm ${
                clsFilter === c ? "bg-emerald-700 text-white" : "bg-white"
              }`}
            >
              {c === "الكل" ? "كل الشعب" : `شعبة ${c}`}
            </button>
          ))}
          <div className="relative mr-auto w-full sm:w-64">
            <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الطالب…"
              className="w-full rounded-full border-2 border-white bg-white py-2 pl-3 pr-9 font-bold shadow outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <div className="no-print mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "طالب بدأ الدرس", value: stats.students, icon: Users, color: "bg-emerald-600" },
            { label: "محاولة نشاط/تقويم", value: attempts.length, icon: BarChart3, color: "bg-sky-600" },
            { label: "متوسط الأداء العام", value: `${stats.avg}٪`, icon: Crown, color: "bg-amber-500" },
            { label: "مشاركات المسابقة", value: activeCompSource.length, icon: Trophy, color: "bg-rose-500" },
          ].map((s) => (
            <div key={s.label} className="rounded-3xl bg-white p-4 shadow">
              <span
                className={`grid size-10 place-items-center rounded-xl text-white ${s.color}`}
              >
                <s.icon className="size-5" />
              </span>
              <p className="mt-2 text-3xl font-black text-emerald-950">{s.value}</p>
              <p className="text-sm font-bold text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>

        {/* الطلاب المسجلون دخولهم */}
        <div className="no-print mt-5 rounded-3xl bg-white p-5 shadow">
          <h2 className="flex items-center gap-2 font-black text-emerald-950">
            <LogIn className="size-5 text-emerald-700" /> الطلاب المسجلون عبر بوابة الدخول (
            {registered.length})
          </h2>
          <p className="mt-1 text-sm font-bold text-slate-500">
            سادس أ: {registered.filter((s) => s.classSection === "سادس أ").length} طالب •
            سادس ب: {registered.filter((s) => s.classSection === "سادس ب").length} طالب
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {registered.slice(0, 24).map((s) => (
              <span
                key={s.id}
                className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-black text-emerald-900 ring-1 ring-emerald-100"
              >
                {s.studentName} <span className="text-emerald-600">• {s.classSection}</span>
              </span>
            ))}
            {registered.length === 0 && (
              <span className="font-bold text-slate-400">
                لا أحد سجل دخوله بعد — شارك رابط الموقع مع الطلاب.
              </span>
            )}
          </div>
        </div>

        {/* جدول تقدم الطلاب في الأنشطة */}
        <div className="no-print mt-5 overflow-hidden rounded-3xl bg-white shadow">
          <h2 className="border-b p-4 font-black text-emerald-950">
            تقدّم الطلاب في أنشطة الدرس ({students.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right">
              <thead className="bg-[#f7f4ec] text-sm">
                <tr>
                  {[
                    "الطالب",
                    "الشعبة",
                    "المحاولات",
                    "الإكمال",
                    "متوسط الأداء",
                    "أفضل تقويم ختامي",
                    "آخر نشاط",
                  ].map((h) => (
                    <th key={h} className="p-3 font-black">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.name + s.cls} className="border-t hover:bg-emerald-50/50">
                    <td className="p-3 font-black">{s.name}</td>
                    <td className="p-3 font-bold">{s.cls}</td>
                    <td className="p-3">{s.attempts}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2.5 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${s.completion}%` }}
                          />
                        </div>
                        <span className="font-black">{s.completion}٪</span>
                      </div>
                    </td>
                    <td className="p-3 font-bold">{s.avg}٪</td>
                    <td className="p-3 font-bold">
                      {s.quizBest ? `${s.quizBest}/١٠` : "—"}
                    </td>
                    <td className="p-3 text-sm text-slate-500">{fmtDate(s.last)}</td>
                  </tr>
                ))}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center font-bold text-slate-400">
                      لا توجد بيانات بعد — شارك رابط الدرس مع الطلاب أو أضف بيانات تجريبية.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="no-print mt-5 grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl bg-white p-5 shadow">
            <h2 className="font-black text-emerald-950">مقارنة الشعبَتين وأداء الأنشطة</h2>
            <div className="mt-3 space-y-4">
              {stats.perClass.map((c) => (
                <div key={c.c}>
                  <div className="flex justify-between font-black">
                    <span>شعبة {c.c}</span>
                    <span className="text-sm text-slate-500">
                      {c.students} طالب • {c.attempts} محاولة • {c.comp} مسابقة
                    </span>
                  </div>
                  <div className="mt-1.5 h-4 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full bg-gradient-to-l from-emerald-500 to-teal-400"
                      style={{ width: `${c.avg}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs font-bold text-slate-400">
                    متوسط الأداء {c.avg}٪
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2">
              {stats.actStats.map((a) => (
                <div key={a.id} className="flex items-center gap-2 text-sm">
                  <span className="w-44 truncate font-bold text-slate-600">{a.title}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-amber-500" style={{ width: `${a.avg}%` }} />
                  </div>
                  <span className="w-16 text-left font-black">
                    {a.avg}٪ ({a.count})
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl bg-white shadow">
            <h2 className="border-b p-4 font-black text-emerald-950">
              أحدث محاولات الأنشطة المباشرة
            </h2>
            <div className="max-h-96 overflow-y-auto">
              {filteredAttempts.slice(0, 25).map((a) => (
                <div key={a.id} className="flex items-center gap-3 border-b p-3 last:border-0">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-full font-black text-white ${
                      a.total && a.score / a.total >= 0.7
                        ? "bg-emerald-600"
                        : "bg-amber-500"
                    }`}
                  >
                    {a.total ? Math.round((a.score / a.total) * 100) : 0}٪
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black">
                      {a.studentName}{" "}
                      <span className="text-xs text-slate-400">({a.classSection})</span>
                    </p>
                    <p className="truncate text-sm font-bold text-slate-500">
                      {a.activityTitle} — {a.score}/{a.total}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-slate-400">
                    {fmtDate(a.createdAt)}
                  </span>
                </div>
              ))}
              {filteredAttempts.length === 0 && (
                <p className="p-6 text-center font-bold text-slate-400">
                  لا محاولات مطابقة.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ============ منطقة الطباعة الرسمية (تقرير المسابقة أو التقرير الشامل) ============ */}
        <div className="print-area mt-8 rounded-3xl bg-white p-6 shadow">
          {printMode === "competition" ? (
            /* تقرير نتائج المسابقة المخصص */
            <div>
              <div className="border-b-4 border-amber-500 pb-4 text-center">
                <p className="text-sm font-bold text-slate-500">
                  المملكة العربية السعودية • وزارة التعليم • الدراسات الاجتماعية — الصف
                  السادس الابتدائي
                </p>
                <h1 className="mt-1 text-2xl font-black text-emerald-900">
                  تقرير نتائج مسابقة الأجهزة الحية —{" "}
                  {controls?.competitionTitle || "مسابقة ملوك المملكة"}
                </h1>
                <p className="mt-1 font-bold text-slate-600">
                  الدرس الثاني عشر: ملوك المملكة العربية السعودية (الملك سعود – الملك فيصل) •
                  الشعبة: {printCompClass} • التاريخ:{" "}
                  {new Date().toLocaleDateString("ar-SA")}
                </p>
                <p className="mt-1 text-sm font-bold text-slate-600">
                  إجمالي المتسابقين: {filteredComp.length} (سادس أ: {compStats.countA} •
                  سادس ب: {compStats.countB}) • متوسط الدقة: {compStats.avgAcc}٪ • متوسط
                  النقاط: {compStats.avgScore}
                </p>
              </div>

              <h2 className="mt-5 flex items-center gap-2 font-black text-emerald-900">
                <Medal className="size-5" /> أولًا: لوحة الشرف والمراكز الثلاثة الأولى
              </h2>
              <table className="mt-2 w-full">
                <thead>
                  <tr>
                    <th>المركز</th>
                    <th>اسم الطالب</th>
                    <th>الشعبة</th>
                    <th>النقاط</th>
                    <th>الإجابات الصحيحة</th>
                    <th>الزمن</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredComp.slice(0, 3).map((b, i) => (
                    <tr key={b.id}>
                      <td>{["المركز الأول 🥇", "المركز الثاني 🥈", "المركز الثالث 🥉"][i]}</td>
                      <td>{b.studentName}</td>
                      <td>{b.classSection}</td>
                      <td>{b.score}</td>
                      <td>
                        {b.correct}/{b.total}
                      </td>
                      <td>{b.durationSec} ثانية</td>
                    </tr>
                  ))}
                  {filteredComp.length === 0 && (
                    <tr>
                      <td colSpan={6}>لا توجد نتائج مسجلة بعد.</td>
                    </tr>
                  )}
                </tbody>
              </table>

              <h2 className="mt-6 font-black text-emerald-900">
                ثانيًا: البيان التفصيلي لنتائج جميع الطلاب المشاركين في المسابقة
              </h2>
              <table className="mt-2 w-full">
                <thead>
                  <tr>
                    <th>الترتيب</th>
                    <th>اسم الطالب</th>
                    <th>الشعبة</th>
                    <th>النقاط</th>
                    <th>الإجابات الصحيحة</th>
                    <th>النسبة المئوية</th>
                    <th>التقدير</th>
                    <th>زمن الإنجاز</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredComp.map((b, i) => {
                    const pct = b.total ? Math.round((b.correct / b.total) * 100) : 0;
                    return (
                      <tr key={b.id}>
                        <td>{i + 1}</td>
                        <td>{b.studentName}</td>
                        <td>{b.classSection}</td>
                        <td>{b.score}</td>
                        <td>
                          {b.correct}/{b.total}
                        </td>
                        <td>{pct}٪</td>
                        <td>{gradeLabel(pct)}</td>
                        <td>{b.durationSec} ثانية</td>
                      </tr>
                    );
                  })}
                  {filteredComp.length === 0 && (
                    <tr>
                      <td colSpan={8}>لا توجد نتائج مسابقة حتى الآن.</td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="mt-8 flex justify-between font-bold text-slate-600">
                <p>توقيع معلم المادة: …………………………</p>
                <p>توقيع مدير المدرسة: …………………………</p>
              </div>
            </div>
          ) : (
            /* التقرير الشامل للدرس والأنشطة والمسابقة */
            <div>
              <div className="border-b-4 border-emerald-700 pb-4 text-center">
                <p className="text-sm font-bold text-slate-500">
                  المملكة العربية السعودية • وزارة التعليم • الدراسات الاجتماعية — الصف
                  السادس الابتدائي
                </p>
                <h1 className="mt-1 text-2xl font-black text-emerald-900">
                  تقرير متابعة تقدم الطلاب — درس ملوك المملكة العربية السعودية (الملك سعود –
                  الملك فيصل)
                </h1>
                <p className="mt-1 font-bold text-slate-600">
                  الشعبة: {printClass} • تاريخ التقرير:{" "}
                  {new Date().toLocaleDateString("ar-SA")} • إجمالي الطلاب:{" "}
                  {students.length} • متوسط الأداء: {stats.avg}٪ • مشاركات المسابقة:{" "}
                  {filteredComp.length}
                </p>
              </div>
              <h2 className="mt-5 font-black text-emerald-900">أولًا: تقدم كل طالب</h2>
              <table className="mt-2 w-full">
                <thead>
                  <tr>
                    <th>م</th>
                    <th>اسم الطالب</th>
                    <th>الشعبة</th>
                    <th>عدد المحاولات</th>
                    <th>نسبة إكمال الدرس</th>
                    <th>متوسط الأداء</th>
                    <th>أفضل تقويم ختامي</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, i) => (
                    <tr key={s.name + s.cls}>
                      <td>{i + 1}</td>
                      <td>{s.name}</td>
                      <td>{s.cls}</td>
                      <td>{s.attempts}</td>
                      <td>{s.completion}٪</td>
                      <td>{s.avg}٪</td>
                      <td>{s.quizBest ? `${s.quizBest}/١٠` : "—"}</td>
                    </tr>
                  ))}
                  {students.length === 0 && (
                    <tr>
                      <td colSpan={7}>لا توجد بيانات طلاب حتى الآن.</td>
                    </tr>
                  )}
                </tbody>
              </table>
              <h2 className="mt-6 font-black text-emerald-900">
                ثانيًا: نتائج مسابقة الأجهزة الحية ({filteredComp.length})
              </h2>
              <table className="mt-2 w-full">
                <thead>
                  <tr>
                    <th>الترتيب</th>
                    <th>اسم الطالب</th>
                    <th>الشعبة</th>
                    <th>النقاط</th>
                    <th>الإجابات الصحيحة</th>
                    <th>النسبة المئوية</th>
                    <th>زمن الإنجاز</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredComp.map((b, i) => (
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
                  {filteredComp.length === 0 && (
                    <tr>
                      <td colSpan={7}>لا توجد نتائج مسابقة حتى الآن.</td>
                    </tr>
                  )}
                </tbody>
              </table>
              <h2 className="mt-6 font-black text-emerald-900">
                ثالثًا: ملخص أداء الأنشطة
              </h2>
              <table className="mt-2 w-full">
                <thead>
                  <tr>
                    <th>النشاط / التقويم</th>
                    <th>عدد المحاولات</th>
                    <th>متوسط الأداء</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.actStats.map((a) => (
                    <tr key={a.id}>
                      <td>{a.title}</td>
                      <td>{a.count}</td>
                      <td>{a.avg}٪</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-8 flex justify-between font-bold text-slate-600">
                <p>توقيع المعلم: …………………………</p>
                <p>توقيع مدير المدرسة: …………………………</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
