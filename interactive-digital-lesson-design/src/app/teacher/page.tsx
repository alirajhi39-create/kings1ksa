"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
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
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Smartphone,
  Copy,
  Share2,
  X,
  Pencil,
  Save,
} from "lucide-react";
import {
  BOARD_SECTIONS,
  CLASS_SECTIONS,
  COMPETITION_QUESTIONS,
  SLIDE_VOICE_SCRIPTS,
} from "@/lib/lesson-data";
import {
  fmtDate,
  isOnlineRecently,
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
  slideScripts?: Record<
    string,
    { title?: string; text?: string; audioData?: string | null }
  > | null;
  voiceCommand: string;
  voiceCommandSection: string;
  voiceCommandAt: string;
}
interface RegisteredStudent {
  id: number;
  studentName: string;
  classSection: string;
  currentActivity?: string;
  deviceInfo?: string;
  lastLoginAt: string;
}

const LESSON_STATIONS: { id: string; short: string; title: string }[] = [
  { id: "intro-entry", short: "دخول", title: "دخول الدرس والتهيئة" },
  { id: "saud-read", short: "سعود", title: "قراءة إنجازات الملك سعود" },
  { id: "activity1", short: "نشاط ١", title: "نشاط ١: الملك سعود" },
  { id: "fill-saud", short: "فراغات ١", title: "أكمل الفراغات: الملك سعود" },
  { id: "faisal-read", short: "فيصل", title: "قراءة إنجازات الملك فيصل" },
  { id: "activity2", short: "نشاط ٢", title: "نشاط ٢: الملك فيصل" },
  { id: "fill-faisal", short: "فراغات ٢", title: "أكمل الفراغات: الملك فيصل" },
  { id: "matching", short: "مطابقة", title: "لعبة المطابقة: ملك وإنجاز" },
  { id: "timeline", short: "خط زمني", title: "ترتيب الملوك على الخط الزمني" },
  { id: "final-quiz", short: "تقويم", title: "التقويم الختامي" },
  { id: "exit", short: "خروج", title: "بطاقة الخروج" },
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
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [controls, setControls] = useState<Controls | null>(null);
  const [registered, setRegistered] = useState<RegisteredStudent[]>([]);
  const [compTitle, setCompTitle] = useState("مسابقة ملوك المملكة");
  const [clsFilter, setClsFilter] = useState<string>("الكل");
  const [compClsFilter, setCompClsFilter] = useState<string>("الكل");
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [compMsg, setCompMsg] = useState("");
  const [busyControl, setBusyControl] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [printMode, setPrintMode] = useState<"all" | "competition">("all");
  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(null);
  const [originUrl, setOriginUrl] = useState("");

  // نافذة تعديل اسم الطالب وشعبته
  const [editingStudent, setEditingStudent] = useState<{
    oldName: string;
    oldClass: string;
    newName: string;
    newClass: string;
  } | null>(null);

  // محرر التعديل الصوتي الأساسي لجميع الشرائح الثمان + الملاحظات الإضافية
  const [nSection, setNSection] = useState("intro");
  const [slideTitleEdit, setSlideTitleEdit] = useState(
    SLIDE_VOICE_SCRIPTS["intro"].title
  );
  const [slideTextEdit, setSlideTextEdit] = useState(SLIDE_VOICE_SCRIPTS["intro"].text);
  const [slideAudioEdit, setSlideAudioEdit] = useState<string | null>(null);
  const [recordingTarget, setRecordingTarget] = useState<"slide" | "note" | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [nTitle, setNTitle] = useState("");
  const [nBody, setNBody] = useState("");
  const [nAudio, setNAudio] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setOriginUrl(window.location.origin);
    const params = new URLSearchParams(window.location.search);
    const keyParam = normalizeDigits(params.get("key") || "");
    const saved = window.localStorage.getItem(TEACHER_AUTH_KEY);
    if (saved === TEACHER_PASSWORD || keyParam === TEACHER_PASSWORD) {
      window.localStorage.setItem(TEACHER_AUTH_KEY, TEACHER_PASSWORD);
      setUnlocked(true);
    }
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
      const [a, b, n, c, s] = await Promise.all([
        fetch("/api/attempts", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/competition", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/voice-notes", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/controls", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/students/login", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (Array.isArray(a)) setAttempts(a);
      if (Array.isArray(b)) setBoard(b);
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
    const t = setInterval(load, 3500);
    return () => clearInterval(t);
  }, [unlocked, load]);

  const flash = (t: string, isComp = false) => {
    setMsg(t);
    if (isComp) setCompMsg(t);
    setTimeout(() => {
      setMsg("");
      if (isComp) setCompMsg("");
    }, 4000);
  };

  const updateControls = async (
    patch: Record<string, unknown>,
    customMsg?: string,
    isComp = false
  ) => {
    setBusyControl(true);
    playClick();
    try {
      const r = await fetch("/api/controls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (r.ok) {
        const updated = await r.json();
        setControls(updated);
        playCorrect();
        flash(
          customMsg || "تم تطبيق التحكم فورًا على السبورة وأجهزة الطلاب",
          isComp
        );
        await load();
      } else {
        playWrong();
        flash("تعذر حفظ الإعداد — حاول مرة أخرى", isComp);
      }
    } catch {
      playWrong();
      flash("تعذر الاتصال بالخادم", isComp);
    } finally {
      setBusyControl(false);
    }
  };

  const triggerPrint = (mode: "all" | "competition") => {
    playClick();
    setPrintMode(mode);
    setTimeout(() => window.print(), 150);
  };

  const copyOrShareLink = async (path: string, title: string) => {
    const fullUrl = `${originUrl || window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      flash(`تم نسخ ${title}: ${fullUrl}`);
    } catch {}
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title, url: fullUrl });
      } catch {}
    }
  };

  // دمج جميع الطلاب: المسجلين في البوابة + من حلوا الأنشطة + المشاركين في المسابقة
  const students = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        cls: string;
        attempts: number;
        pctSum: number;
        done: Set<string>;
        stationScores: Record<string, { score: number; total: number }>;
        last: string;
        quizBest: number;
        compBest: number | null;
        currentActivity: string;
        deviceInfo: string;
      }
    >();

    // ١) الطلاب المسجلون والمرتبطون مباشرة عند دخول الدرس
    for (const r of registered) {
      const k = `${r.studentName.trim()}|${r.classSection.trim()}`;
      if (!map.has(k)) {
        const isReset = (r.currentActivity || "").includes("تصفير");
        map.set(k, {
          key: k,
          name: r.studentName.trim(),
          cls: r.classSection.trim(),
          attempts: 0,
          pctSum: 0,
          done: isReset ? new Set<string>() : new Set<string>(["intro-entry"]),
          stationScores: isReset ? {} : { "intro-entry": { score: 1, total: 1 } },
          last: r.lastLoginAt,
          quizBest: 0,
          compBest: null,
          currentActivity: r.currentActivity || "دخل الدرس التفاعلي",
          deviceInfo: r.deviceInfo || "متصفح ويب",
        });
      }
    }

    // ٢) محاولات الأنشطة والتقويمات في الدرس
    for (const a of attempts) {
      const k = `${a.studentName.trim()}|${a.classSection.trim()}`;
      const cur = map.get(k) || {
        key: k,
        name: a.studentName.trim(),
        cls: a.classSection.trim(),
        attempts: 0,
        pctSum: 0,
        done: new Set<string>(),
        stationScores: {},
        last: a.createdAt,
        quizBest: 0,
        compBest: null,
        currentActivity: `أنجز: ${a.activityTitle}`,
        deviceInfo: "متصفح ويب",
      };
      cur.attempts++;
      cur.pctSum += a.total ? (a.score / a.total) * 100 : 0;
      cur.done.add(a.activityId);
      const prevSt = cur.stationScores[a.activityId];
      if (!prevSt || a.score >= prevSt.score) {
        cur.stationScores[a.activityId] = { score: a.score, total: a.total };
      }
      if (new Date(a.createdAt) > new Date(cur.last)) {
        cur.last = a.createdAt;
        if (!cur.currentActivity || cur.currentActivity === "دخل الدرس التفاعلي") {
          cur.currentActivity = `أنجز: ${a.activityTitle} (${a.score}/${a.total})`;
        }
      }
      if (a.activityId === "final-quiz") cur.quizBest = Math.max(cur.quizBest, a.score);
      map.set(k, cur);
    }

    // ٣) المشاركون في المسابقة
    for (const c of board) {
      const k = `${c.studentName.trim()}|${c.classSection.trim()}`;
      const cur = map.get(k) || {
        key: k,
        name: c.studentName.trim(),
        cls: c.classSection.trim(),
        attempts: 0,
        pctSum: 0,
        done: new Set<string>(),
        stationScores: {},
        last: c.createdAt,
        quizBest: 0,
        compBest: null,
        currentActivity: `في المسابقة (${c.score} نقطة)`,
        deviceInfo: "جهاز ذكي",
      };
      cur.compBest = cur.compBest === null ? c.score : Math.max(cur.compBest, c.score);
      if (new Date(c.createdAt) > new Date(cur.last)) cur.last = c.createdAt;
      map.set(k, cur);
    }

    return [...map.values()]
      .map((s) => {
        const stationDoneCount = LESSON_STATIONS.filter((st) =>
          s.done.has(st.id)
        ).length;
        return {
          ...s,
          stationDoneCount,
          online: isOnlineRecently(s.last, 5),
          avg: s.attempts ? Math.round(s.pctSum / s.attempts) : 0,
          completion: Math.round((stationDoneCount / LESSON_STATIONS.length) * 100),
        };
      })
      .filter(
        (s) =>
          (clsFilter === "الكل" || s.cls === clsFilter) &&
          (!search || s.name.includes(search))
      )
      .sort(
        (a, b) =>
          Number(b.online) - Number(a.online) ||
          b.completion - a.completion ||
          b.avg - a.avg ||
          new Date(b.last).getTime() - new Date(a.last).getTime()
      );
  }, [registered, attempts, board, clsFilter, search]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.key === selectedStudentKey) || null,
    [students, selectedStudentKey]
  );

  const filteredComp = useMemo(
    () =>
      board.filter(
        (e) =>
          (compClsFilter === "الكل" || e.classSection === compClsFilter) &&
          (!search || e.studentName.includes(search))
      ),
    [board, compClsFilter, search]
  );

  const compStats = useMemo(() => {
    const rowsA = board.filter((e) => e.classSection === "سادس أ");
    const rowsB = board.filter((e) => e.classSection === "سادس ب");
    const avgScore = board.length
      ? Math.round(board.reduce((s, e) => s + e.score, 0) / board.length)
      : 0;
    const avgAcc = board.length
      ? Math.round(
          board.reduce((s, e) => s + (e.total ? (e.correct / e.total) * 100 : 0), 0) /
            board.length
        )
      : 0;
    return {
      total: board.length,
      avgScore,
      avgAcc,
      topA: rowsA[0] || null,
      topB: rowsB[0] || null,
      countA: rowsA.length,
      countB: rowsB.length,
    };
  }, [board]);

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
    const avg = attempts.length
      ? Math.round(
          attempts.reduce((s, a) => s + (a.total ? (a.score / a.total) * 100 : 0), 0) /
            attempts.length
        )
      : 0;
    const perClass = CLASS_SECTIONS.map((c) => {
      const classStudents = students.filter((st) => st.cls === c);
      const rows = attempts.filter((a) => a.classSection === c);
      const av = rows.length
        ? Math.round(
            rows.reduce((s, a) => s + (a.total ? (a.score / a.total) * 100 : 0), 0) /
              rows.length
          )
        : 0;
      const comp = board.filter((b) => b.classSection === c).length;
      return { c, students: classStudents.length, attempts: rows.length, avg: av, comp };
    });
    const actStats = LESSON_STATIONS.map((st) => {
      const rows = attempts.filter((a) => a.activityId === st.id);
      return {
        id: st.id,
        title: st.title,
        count: rows.length,
        avg: rows.length
          ? Math.round(
              rows.reduce((s, a) => s + (a.total ? (a.score / a.total) * 100 : 0), 0) /
                rows.length
            )
          : 0,
      };
    });
    return { students: students.length, avg, perClass, actStats };
  }, [students, attempts, board]);

  // التسجيل الصوتي للمعلم (سواء للتعليق الأساسي على الشريحة أو للملاحظة الإضافية)
  const startRec = async (target: "slide" | "note") => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => chunksRef.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result);
          if (target === "slide") setSlideAudioEdit(dataUrl);
          else setNAudio(dataUrl);
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = rec;
      rec.start();
      setRecordingTarget(target);
    } catch {
      flash("تعذر الوصول للميكروفون — يمكنك كتابة التعليق أو رفع ملف صوتي جاهز");
    }
  };
  const stopRec = () => {
    recorderRef.current?.stop();
    setRecordingTarget(null);
  };

  const handleAudioFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "slide" | "note"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_500_000) {
      flash("حجم الملف الصوتي كبير — اختر ملفًا أقل من 3.5 ميجابايت");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      if (target === "slide") setSlideAudioEdit(dataUrl);
      else setNAudio(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  // مزامنة محرر الشريحة عند تغيير الشريحة المختارة أو تحميل التعديلات من الخادم
  const selectSlideForVoiceEdit = useCallback(
    (sec: string, ctrlSource?: Controls | null) => {
      setNSection(sec);
      const def = SLIDE_VOICE_SCRIPTS[sec];
      const ov = (ctrlSource ?? controls)?.slideScripts?.[sec];
      setSlideTitleEdit(ov?.title?.trim() || def?.title || "");
      setSlideTextEdit(ov?.text?.trim() || def?.text || "");
      setSlideAudioEdit(ov?.audioData || null);
    },
    [controls]
  );

  // حفظ التعديل الصوتي الأساسي للشريحة المختارة
  const saveSlidePrimaryVoice = async () => {
    await updateControls(
      {
        updateSlideScript: {
          section: nSection,
          title: slideTitleEdit.trim(),
          text: slideTextEdit.trim(),
          audioData: slideAudioEdit,
        },
      },
      `تم حفظ التعديل الصوتي لشريحة «${
        BOARD_SECTIONS.find((s) => s.id === nSection)?.label || nSection
      }» بنجاح!`
    );
  };

  // استعادة التعليق الصوتي الافتراضي للشريحة
  const resetSlidePrimaryVoice = async (sec: string) => {
    const def = SLIDE_VOICE_SCRIPTS[sec];
    if (def) {
      setSlideTitleEdit(def.title);
      setSlideTextEdit(def.text);
      setSlideAudioEdit(null);
    }
    await updateControls(
      {
        updateSlideScript: {
          section: sec,
          reset: true,
        },
      },
      "تمت استعادة التعليق الصوتي الافتراضي للشريحة"
    );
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
    if (editingNoteId !== null) {
      const r = await fetch("/api/voice-notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingNoteId,
          title: nTitle,
          body: nBody,
          targetSection: nSection,
          audioData: nAudio,
        }),
      });
      if (r.ok) {
        setEditingNoteId(null);
        setNTitle("");
        setNBody("");
        setNAudio(null);
        flash("تم تحديث الملاحظة الصوتية بنجاح");
        void load();
      } else flash("حدث خطأ أثناء تحديث الملاحظة");
      return;
    }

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
      flash("تم نشر الملاحظة الصوتية على الشريحة المحددة بنجاح");
      void load();
    } else flash("حدث خطأ أثناء حفظ التعليق");
  };

  // تعديل اسم الطالب وشعبته
  const handleSaveStudentRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || editingStudent.newName.trim().length < 2) return;
    playClick();
    const r = await fetch("/api/students/login", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        oldName: editingStudent.oldName,
        oldClass: editingStudent.oldClass,
        newName: editingStudent.newName.trim(),
        newClass: editingStudent.newClass,
      }),
    });
    if (r.ok) {
      playCorrect();
      flash(
        `تم تعديل اسم الطالب إلى «${editingStudent.newName.trim()}» (${editingStudent.newClass}) وتحديث جميع أنشطته ونتائجه`
      );
      if (selectedStudentKey === `${editingStudent.oldName}|${editingStudent.oldClass}`) {
        setSelectedStudentKey(
          `${editingStudent.newName.trim()}|${editingStudent.newClass}`
        );
      }
      setEditingStudent(null);
      await load();
    } else {
      playWrong();
      flash("تعذر تعديل اسم الطالب");
    }
  };

  // تصفير تقدم طالب معين أو حذفه بالكامل
  const handleDeleteStudentProgress = async (
    studentName: string,
    classSection: string,
    mode: "progress" | "student"
  ) => {
    const confirmMsg =
      mode === "progress"
        ? `هل تريد حذف وتصفير تقدم الطالب «${studentName}» (${classSection}) مع إبقاء اسمه مسجلاً؟`
        : `هل تريد حذف الطالب «${studentName}» (${classSection}) وجميع درجاته ونتائجه نهائيًا؟`;
    if (!confirm(confirmMsg)) return;
    playClick();
    const q = new URLSearchParams({
      studentName,
      classSection,
      mode,
    }).toString();
    const r = await fetch(`/api/students/login?${q}`, { method: "DELETE" });
    if (r.ok) {
      playCorrect();
      flash(
        mode === "progress"
          ? `تم تصفير وحذف تقدم الطالب «${studentName}» بنجاح`
          : `تم حذف الطالب «${studentName}» وجميع سجلاته نهائيًا`
      );
      if (mode === "student" && selectedStudentKey === `${studentName}|${classSection}`) {
        setSelectedStudentKey(null);
      }
      await load();
    }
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
    playClick();
    await fetch(`/api/competition?id=${id}`, { method: "DELETE" });
    flash("تم حذف النتيجة من المسابقة", true);
    void load();
  };

  const seed = async () => {
    playClick();
    await fetch("/api/seed", { method: "POST" });
    playCorrect();
    flash("تم تحميل بيانات الطلاب والمسابقة التجريبية بنجاح!", true);
    await load();
  };

  const clearAll = async () => {
    if (!confirm("حذف جميع محاولات الطلاب ونتائج المسابقة؟")) return;
    await fetch("/api/attempts", { method: "DELETE" });
    await fetch("/api/competition", { method: "DELETE" });
    flash("تم تصفير جميع البيانات", true);
    void load();
  };

  const currentBoardIdx = Math.max(
    0,
    BOARD_SECTIONS.findIndex((s) => s.id === (controls?.boardSection || "intro"))
  );
  const currentSlideId = BOARD_SECTIONS[currentBoardIdx]?.id || "intro";
  const currentSlideOverride = controls?.slideScripts?.[currentSlideId];
  const currentSlideScript = SLIDE_VOICE_SCRIPTS[currentSlideId]
    ? {
        title:
          currentSlideOverride?.title?.trim() ||
          SLIDE_VOICE_SCRIPTS[currentSlideId].title,
        text:
          currentSlideOverride?.text?.trim() ||
          SLIDE_VOICE_SCRIPTS[currentSlideId].text,
        audioData: currentSlideOverride?.audioData || null,
      }
    : undefined;
  const compStatus = controls?.competitionStatus || "live";
  const activeQIdx = controls?.competitionQuestionIndex || 0;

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
              onClick={() => {
                playClick();
                void load();
                flash("تم تحديث بيانات الطلاب والمسابقة");
              }}
              className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-black shadow hover:bg-slate-50"
            >
              <RefreshCw className="size-4" /> تحديث الآن
            </button>
            <button
              onClick={seed}
              className="flex items-center gap-1.5 rounded-full bg-violet-600 px-4 py-2 text-sm font-black text-white shadow hover:bg-violet-500"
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
              className="flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-sm font-black text-white shadow hover:bg-rose-500"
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

        {/* شريط تنقل سريع وأيقونات إحصائية تفاعلية */}
        <div className="no-print mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: "متابعة تقدم الطلاب",
              sub: "اضغط لعرض جدول تقدم كل طالب",
              value: `${stats.students} طالب`,
              icon: Users,
              color: "bg-emerald-600",
              href: "#students-progress-section",
            },
            {
              label: "التحكم بالمسابقة ونتائجها",
              sub: "اضغط لقيادة المسابقة ولوحة الشرف",
              value: `${board.length} متسابق`,
              icon: Trophy,
              color: "bg-amber-500",
              href: "#competition-control-section",
            },
            {
              label: "الشرائح والتعليق الصوتي",
              sub: "اضغط للتحكم بالشرائح والصوت",
              value: `${BOARD_SECTIONS.length} شرائح`,
              icon: MonitorPlay,
              color: "bg-violet-600",
              href: "#slides-voice-section",
            },
            {
              label: "محاولات الأنشطة ومتوسط الأداء",
              sub: "اضغط لعرض سجل المحاولات",
              value: `${stats.avg}٪ (${attempts.length})`,
              icon: BarChart3,
              color: "bg-sky-600",
              href: "#attempts-log-section",
            },
          ].map((s) => (
            <a
              key={s.label}
              href={s.href}
              onClick={playClick}
              className="group rounded-3xl border-2 border-transparent bg-white p-4 shadow transition hover:-translate-y-0.5 hover:border-emerald-500 hover:shadow-lg"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`grid size-11 place-items-center rounded-2xl text-white shadow ${s.color}`}
                >
                  <s.icon className="size-6" />
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-600 group-hover:bg-emerald-100 group-hover:text-emerald-800">
                  انتقال سريع ↙
                </span>
              </div>
              <p className="mt-3 text-2xl font-black text-emerald-950">{s.value}</p>
              <p className="text-sm font-black text-slate-700">{s.label}</p>
              <p className="text-xs font-bold text-slate-400">{s.sub}</p>
            </a>
          ))}
        </div>

        {msg && (
          <p className="no-print animate-pop mt-4 rounded-2xl bg-emerald-700 p-3.5 text-center font-black text-white shadow-lg">
            ✅ {msg}
          </p>
        )}

        {/* شريط ربط الأجهزة السريع (للمعلم والطلاب من أي جوال أو تابلت أو حاسب) */}
        <div className="no-print mt-4 rounded-3xl border-2 border-emerald-800/15 bg-gradient-to-l from-emerald-900 to-teal-900 p-4 text-white shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-amber-400 text-amber-950">
                <Smartphone className="size-6" />
              </span>
              <div>
                <p className="text-sm font-black sm:text-base">
                  مركز ربط الأجهزة المباشر (يعمل على أي جوال أو تابلت أو حاسب أو سبورة)
                </p>
                <p className="text-xs font-bold text-emerald-200">
                  انسخ أو شارك الرابط لفتحه على جوالك أو أجهزة الطلاب — جميع البيانات تتزامن
                  لحظيًا عبر السحابة
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  void copyOrShareLink("/competition", "رابط المسابقة الحية للطلاب")
                }
                className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-amber-950 shadow hover:bg-amber-300"
              >
                <Copy className="size-3.5" /> نسخ/مشاركة رابط المسابقة للطلاب
              </button>
              <button
                type="button"
                onClick={() =>
                  void copyOrShareLink("/lesson", "رابط الدرس التفاعلي للطلاب")
                }
                className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-black text-white hover:bg-white/25"
              >
                <Share2 className="size-3.5" /> نسخ/مشاركة رابط الدرس للطلاب
              </button>
              <button
                type="button"
                onClick={() =>
                  void copyOrShareLink(
                    `/teacher?key=${TEACHER_PASSWORD}`,
                    "رابط لوحة المعلم المباشر لجوال المعلم"
                  )
                }
                className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-white shadow hover:bg-emerald-400"
              >
                <Smartphone className="size-3.5" /> رابط فتح لوحة المعلم من جوالك
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* القسم ١: متابعة تقدم الطلاب المباشر من أي جهاز */}
        {/* ========================================================= */}
        <section
          id="students-progress-section"
          className="no-print mt-6 scroll-mt-24 rounded-3xl border-2 border-emerald-200 bg-white p-5 shadow-xl sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-black text-emerald-950 sm:text-2xl">
                <Users className="size-7 text-emerald-700" /> متابعة تقدم الطلاب المباشر من
                أي جهاز ({students.length} طالب)
              </h2>
              <p className="mt-0.5 text-sm font-bold text-slate-500">
                يظهر هنا كل طالب وجهازه ونشاطه اللحظي الآن — اضغط على أي طالب لفتح بطاقة
                متابعته التفصيلية
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {["الكل", ...CLASS_SECTIONS].map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => {
                    setClsFilter(c);
                    playClick();
                  }}
                  className={`rounded-full px-4 py-2 text-sm font-black shadow-sm ${
                    clsFilter === c
                      ? "bg-emerald-700 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {c === "الكل" ? "كل الشعب" : `شعبة ${c}`}
                </button>
              ))}
              <div className="relative w-full sm:w-56">
                <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث باسم الطالب…"
                  className="w-full rounded-full border-2 border-slate-200 bg-white py-1.5 pl-3 pr-9 text-sm font-bold outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[940px] text-right">
              <thead className="bg-[#f7f4ec] text-xs font-black text-emerald-950">
                <tr>
                  <th className="p-3">م</th>
                  <th className="p-3">الطالب والحالة</th>
                  <th className="p-3">الشعبة والجهاز</th>
                  <th className="p-3">ماذا يفعل الآن؟</th>
                  <th className="p-3">المحطات المنجزة (١٠ محطات)</th>
                  <th className="p-3">نسبة الإكمال</th>
                  <th className="p-3">الأداء والتقويم</th>
                  <th className="p-3">المسابقة</th>
                  <th className="p-3">إدارة الطالب (تعديل / حذف)</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, idx) => (
                  <tr
                    key={s.key}
                    onClick={() => {
                      setSelectedStudentKey(s.key);
                      playClick();
                    }}
                    className="cursor-pointer border-t transition hover:bg-emerald-50/70"
                  >
                    <td className="p-3 font-black text-slate-500">{idx + 1}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`size-2.5 shrink-0 rounded-full ${
                            s.online ? "animate-pulse bg-emerald-500" : "bg-slate-300"
                          }`}
                          title={s.online ? "نشط الآن" : "غير متصل حاليًا"}
                        />
                        <span className="font-black text-emerald-950">{s.name}</span>
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800">
                        {s.cls}
                      </span>
                      <span className="mr-1.5 text-xs font-bold text-slate-500">
                        {s.deviceInfo}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="inline-block max-w-48 truncate rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-900">
                        {s.currentActivity}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        {LESSON_STATIONS.map((st) => {
                          const isDone = s.done.has(st.id);
                          return (
                            <span
                              key={st.id}
                              title={st.title}
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-black ${
                                isDone
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              {isDone ? "✓ " : ""}
                              {st.short}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-20 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${Math.max(6, s.completion)}%` }}
                          />
                        </div>
                        <span className="text-sm font-black text-emerald-800">
                          {s.completion}٪
                        </span>
                      </div>
                    </td>
                    <td className="p-3 text-xs font-black">
                      <span className="text-emerald-700">
                        {s.attempts > 0 ? `${s.avg}٪` : "—"}
                      </span>
                      {s.quizBest > 0 && (
                        <span className="mr-1 rounded bg-rose-50 px-1.5 py-0.5 text-rose-700">
                          تقويم: {s.quizBest}/١٠
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-black text-amber-700">
                      {s.compBest !== null ? `${s.compBest} نقطة` : "—"}
                    </td>
                    <td className="p-3">
                      <div
                        className="flex flex-wrap items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentKey(s.key);
                            playClick();
                          }}
                          title="تفاصيل الطالب"
                          className="rounded-xl bg-emerald-700 px-2.5 py-1.5 text-xs font-black text-white shadow hover:bg-emerald-600"
                        >
                          تفاصيل
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStudent({
                              oldName: s.name,
                              oldClass: s.cls,
                              newName: s.name,
                              newClass: s.cls,
                            });
                            playClick();
                          }}
                          title="تعديل اسم الطالب أو شعبته"
                          className="flex items-center gap-1 rounded-xl bg-sky-100 px-2.5 py-1.5 text-xs font-black text-sky-900 hover:bg-sky-200"
                        >
                          <Pencil className="size-3.5" /> تعديل الاسم
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteStudentProgress(s.name, s.cls, "progress")
                          }
                          title="حذف وتصفير تقدم الطالب"
                          className="flex items-center gap-1 rounded-xl bg-amber-100 px-2.5 py-1.5 text-xs font-black text-amber-900 hover:bg-amber-200"
                        >
                          <RotateCcw className="size-3.5" /> حذف التقدم
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteStudentProgress(s.name, s.cls, "student")
                          }
                          title="حذف الطالب نهائيًا"
                          className="rounded-xl bg-rose-100 p-1.5 text-rose-700 hover:bg-rose-200"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={9} className="p-8 text-center">
                      <p className="font-black text-slate-500">
                        لا يوجد طلاب مطابقون للبحث حاليًا.
                      </p>
                      <button
                        type="button"
                        onClick={seed}
                        className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-violet-600 px-5 py-2.5 text-sm font-black text-white shadow"
                      >
                        <DatabaseZap className="size-4" /> تحميل بيانات طلاب تجريبية الآن
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* نافذة متابعة الطالب التفصيلية (تعمل على جوال المعلم والحاسب) */}
        {selectedStudent && (
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/60 p-4 backdrop-blur-sm"
            onClick={() => setSelectedStudentKey(null)}
          >
            <div
              className="animate-pop max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-black text-emerald-950">
                      بطاقة متابعة الطالب: {selectedStudent.name}
                    </h3>
                    <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-black text-emerald-800">
                      {selectedStudent.cls}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-700">
                      {selectedStudent.deviceInfo}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-amber-800">
                    📡 النشاط الحالي: {selectedStudent.currentActivity} • آخر تواجد:{" "}
                    {fmtDate(selectedStudent.last)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudentKey(null)}
                  className="rounded-full bg-slate-100 p-2 hover:bg-slate-200"
                >
                  <X className="size-5" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-b pb-3">
                <button
                  type="button"
                  onClick={() =>
                    setEditingStudent({
                      oldName: selectedStudent.name,
                      oldClass: selectedStudent.cls,
                      newName: selectedStudent.name,
                      newClass: selectedStudent.cls,
                    })
                  }
                  className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-black text-white shadow hover:bg-sky-500"
                >
                  <Pencil className="size-4" /> تعديل اسم الطالب أو شعبته
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleDeleteStudentProgress(
                      selectedStudent.name,
                      selectedStudent.cls,
                      "progress"
                    )
                  }
                  className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black text-amber-950 shadow hover:bg-amber-400"
                >
                  <RotateCcw className="size-4" /> حذف وتصفير تقدم الطالب
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleDeleteStudentProgress(
                      selectedStudent.name,
                      selectedStudent.cls,
                      "student"
                    )
                  }
                  className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-black text-white shadow hover:bg-rose-500"
                >
                  <Trash2 className="size-4" /> حذف الطالب نهائيًا
                </button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-emerald-50 p-3">
                  <p className="text-2xl font-black text-emerald-800">
                    {selectedStudent.completion}٪
                  </p>
                  <p className="text-xs font-bold text-slate-600">إكمال محطات الدرس</p>
                </div>
                <div className="rounded-2xl bg-sky-50 p-3">
                  <p className="text-2xl font-black text-sky-800">
                    {selectedStudent.avg}٪
                  </p>
                  <p className="text-xs font-bold text-slate-600">متوسط دقة الأنشطة</p>
                </div>
                <div className="rounded-2xl bg-amber-50 p-3">
                  <p className="text-2xl font-black text-amber-800">
                    {selectedStudent.compBest ?? "—"}
                  </p>
                  <p className="text-xs font-bold text-slate-600">نقاط المسابقة الحية</p>
                </div>
              </div>

              <h4 className="mt-5 font-black text-emerald-950">
                تفصيل المحطات التعليمية العشر للطالب:
              </h4>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {LESSON_STATIONS.map((st) => {
                  const done = selectedStudent.done.has(st.id);
                  const sc = selectedStudent.stationScores[st.id];
                  return (
                    <div
                      key={st.id}
                      className={`flex items-center justify-between rounded-2xl border p-3 ${
                        done
                          ? "border-emerald-300 bg-emerald-50/70"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <span className="text-sm font-black text-emerald-950">
                        {done ? "✅ " : "⏳ "}
                        {st.title}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                          done
                            ? "bg-emerald-700 text-white"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {sc ? `${sc.score}/${sc.total}` : done ? "مكتمل" : "لم يبدأ"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* نافذة تعديل اسم الطالب وشعبته */}
        {editingStudent && (
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/60 p-4 backdrop-blur-sm"
            onClick={() => setEditingStudent(null)}
          >
            <form
              onSubmit={handleSaveStudentRename}
              onClick={(e) => e.stopPropagation()}
              className="animate-pop w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="flex items-center gap-2 text-lg font-black text-emerald-950">
                  <Pencil className="size-5 text-sky-600" /> تعديل اسم الطالب وشعبته
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="rounded-full bg-slate-100 p-1.5"
                >
                  <X className="size-4" />
                </button>
              </div>
              <p className="mt-2 text-xs font-bold text-slate-500">
                سيتم تحديث اسم الطالب وشعبته تلقائيًا في سجل الدرس وجميع الأنشطة ونتائج
                المسابقة والتقارير.
              </p>

              <label className="mt-4 block text-xs font-extrabold text-slate-700">
                الاسم الجديد للطالب
              </label>
              <input
                value={editingStudent.newName}
                onChange={(e) =>
                  setEditingStudent({ ...editingStudent, newName: e.target.value })
                }
                autoFocus
                className="mt-1 w-full rounded-2xl border-2 border-slate-200 px-4 py-3 font-black text-emerald-950 outline-none focus:border-sky-500"
              />

              <label className="mt-4 block text-xs font-extrabold text-slate-700">
                الشعبة الدراسية
              </label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {CLASS_SECTIONS.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() =>
                      setEditingStudent({ ...editingStudent, newClass: c })
                    }
                    className={`rounded-2xl border-2 py-2.5 text-sm font-black ${
                      editingStudent.newClass === c
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="mt-5 flex gap-2">
                <button
                  type="submit"
                  disabled={editingStudent.newName.trim().length < 2}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 py-3 font-black text-white shadow hover:bg-emerald-600 disabled:opacity-40"
                >
                  <Save className="size-4" /> حفظ التعديل
                </button>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="rounded-2xl bg-slate-100 px-4 py-3 font-black text-slate-600"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* القسم ٢: التحكم الكامل في مسابقة الأجهزة + نتائج المسابقة */}
        {/* ========================================================= */}
        <section
          id="competition-control-section"
          className="no-print mt-6 scroll-mt-24 rounded-3xl border-2 border-amber-300 bg-white p-5 shadow-xl sm:p-6"
        >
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
                  <span className="rounded-full bg-amber-100 px-3 py-0.5 font-black text-amber-950">
                    {
                      {
                        live: "🔴 مباشرة ومفتوحة على أجهزة الطلاب",
                        paused: "⏸️ موقوفة مؤقتًا بأمر المعلم",
                        ended: "🏁 منتهية (عرض الفائزين)",
                        closed: "🔒 مغلقة",
                      }[compStatus]
                    }
                  </span>{" "}
                  • المتسابقون: {board.length}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/competition"
                onClick={playClick}
                className="flex items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-black text-white shadow hover:bg-emerald-600"
              >
                <ExternalLink className="size-4" /> فتح شاشة المسابقة
              </Link>
              <Link
                href="/board"
                onClick={() => {
                  void updateControls({ boardSection: "competition" }, undefined, true);
                }}
                className="flex items-center gap-1.5 rounded-2xl bg-slate-800 px-4 py-2.5 text-sm font-black text-white shadow hover:bg-slate-700"
              >
                <MonitorPlay className="size-4" /> عرض على السبورة
              </Link>
              <button
                onClick={() => triggerPrint("competition")}
                className="flex items-center gap-2 rounded-2xl bg-amber-500 px-4 py-2.5 text-sm font-black text-amber-950 shadow hover:bg-amber-400"
              >
                <Printer className="size-4" /> طباعة تقرير المسابقة 🏆
              </button>
            </div>
          </div>

          {compMsg && (
            <div className="animate-pop mt-4 flex items-center justify-center gap-2 rounded-2xl bg-emerald-700 p-3 text-center font-black text-white shadow">
              <CheckCircle2 className="size-5" /> {compMsg}
            </div>
          )}

          {/* أزرار قيادة المسابقة الستة مع مؤشر الحالة النشطة */}
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl bg-[#fbfaf7] p-4 ring-1 ring-slate-200">
              <p className="flex items-center gap-2 font-black text-emerald-950">
                <Sliders className="size-5 text-amber-600" /> أزرار قيادة حالة المسابقة
                على أجهزة الطلاب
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
                  type="button"
                  disabled={busyControl}
                  onClick={() =>
                    updateControls(
                      { competitionTitle: compTitle },
                      `تم حفظ عنوان المسابقة: ${compTitle}`,
                      true
                    )
                  }
                  className="rounded-xl bg-slate-800 px-4 text-xs font-black text-white hover:bg-slate-700"
                >
                  حفظ العنوان
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={busyControl}
                  onClick={() =>
                    updateControls(
                      { openCompetitionWithoutReset: true, competitionTitle: compTitle },
                      "تم فتح المسابقة الآن على أجهزة جميع الطلاب!",
                      true
                    )
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-black text-white shadow transition ${
                    compStatus === "live"
                      ? "bg-emerald-600 ring-4 ring-emerald-300"
                      : "bg-emerald-700 hover:bg-emerald-600"
                  }`}
                >
                  <Play className="size-4" />{" "}
                  {compStatus === "live" ? "✓ مفتوحة الآن" : "فتح المسابقة"}
                </button>

                <button
                  type="button"
                  disabled={busyControl}
                  onClick={() =>
                    updateControls(
                      { startCompetition: true, competitionTitle: compTitle },
                      "بدأت جولة جديدة من السؤال الأول على أجهزة الطلاب!",
                      true
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-3 text-sm font-black text-white shadow transition hover:bg-rose-500"
                >
                  <RotateCcw className="size-4" /> بدء جولة جديدة
                </button>

                <button
                  type="button"
                  disabled={busyControl}
                  onClick={() =>
                    updateControls(
                      { pauseCompetition: true },
                      "تم إيقاف المسابقة مؤقتًا على أجهزة الطلاب",
                      true
                    )
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-black shadow transition ${
                    compStatus === "paused"
                      ? "bg-amber-500 text-amber-950 ring-4 ring-amber-300"
                      : "bg-amber-400 text-amber-950 hover:bg-amber-300"
                  }`}
                >
                  <Pause className="size-4" />{" "}
                  {compStatus === "paused" ? "✓ موقوفة مؤقتًا" : "إيقاف مؤقت"}
                </button>

                <button
                  type="button"
                  disabled={busyControl}
                  onClick={() =>
                    updateControls(
                      { resumeCompetition: true },
                      "تم استئناف المسابقة على أجهزة الطلاب",
                      true
                    )
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-3 text-sm font-black text-white shadow transition hover:bg-teal-500"
                >
                  <Play className="size-4" /> استئناف الجولة
                </button>

                <button
                  type="button"
                  disabled={busyControl}
                  onClick={() =>
                    updateControls(
                      { endCompetition: true },
                      "تم إنهاء الجولة وإعلان الفائزين على السبورة",
                      true
                    )
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-black text-white shadow transition ${
                    compStatus === "ended"
                      ? "bg-indigo-600 ring-4 ring-indigo-300"
                      : "bg-indigo-700 hover:bg-indigo-600"
                  }`}
                >
                  <Flag className="size-4" />{" "}
                  {compStatus === "ended" ? "✓ تم إعلان الفائزين" : "إنهاء وإعلان الفائزين"}
                </button>

                <button
                  type="button"
                  disabled={busyControl}
                  onClick={() =>
                    updateControls(
                      { closeCompetition: true },
                      "تم إغلاق المسابقة على أجهزة الطلاب",
                      true
                    )
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-black text-white shadow transition ${
                    compStatus === "closed"
                      ? "bg-slate-800 ring-4 ring-slate-400"
                      : "bg-slate-600 hover:bg-slate-500"
                  }`}
                >
                  <Lock className="size-4" />{" "}
                  {compStatus === "closed" ? "✓ مغلقة الآن" : "إغلاق المسابقة"}
                </button>
              </div>
            </div>

            {/* إعدادات الأجهزة المتقدمة */}
            <div className="rounded-2xl bg-[#fbfaf7] p-4 ring-1 ring-slate-200">
              <p className="font-black text-emerald-950">
                ⚙️ إعدادات أجهزة الطلاب وأسئلة المسابقة
              </p>

              {/* زمن السؤال */}
              <div className="mt-3">
                <span className="text-xs font-extrabold text-slate-600">
                  زمن كل سؤال على أجهزة الطلاب:
                </span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {[10, 15, 20, 30, 45].map((sec) => (
                    <button
                      type="button"
                      key={sec}
                      onClick={() =>
                        updateControls(
                          { competitionTimePerQ: sec },
                          `تم ضبط زمن السؤال على ${sec} ثانية`,
                          true
                        )
                      }
                      className={`rounded-xl px-3 py-1.5 text-xs font-black transition ${
                        (controls?.competitionTimePerQ || 20) === sec
                          ? "bg-amber-500 text-amber-950 shadow ring-2 ring-amber-700"
                          : "bg-white ring-1 ring-slate-200 hover:bg-amber-50"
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
                      type="button"
                      key={cls}
                      onClick={() =>
                        updateControls(
                          { competitionAllowedClass: cls },
                          `تم تخصيص المسابقة لـ: ${cls}`,
                          true
                        )
                      }
                      className={`rounded-xl px-3 py-1.5 text-xs font-black transition ${
                        (controls?.competitionAllowedClass || "الكل") === cls
                          ? "bg-emerald-700 text-white shadow ring-2 ring-emerald-900"
                          : "bg-white ring-1 ring-slate-200 hover:bg-emerald-50"
                      }`}
                    >
                      {cls === "الكل" ? "الكل (سادس أ + سادس ب)" : `${cls} فقط`}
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
                    type="button"
                    onClick={() =>
                      updateControls(
                        { competitionMode: "self" },
                        "تم تفعيل وضع الانطلاق الذاتي لكل طالب",
                        true
                      )
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-black transition ${
                      (controls?.competitionMode || "self") === "self"
                        ? "bg-violet-600 text-white shadow ring-2 ring-violet-900"
                        : "bg-white ring-1 ring-slate-200"
                    }`}
                  >
                    ✓ انطلاق ذاتي لكل طالب
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateControls(
                        { competitionMode: "teacher" },
                        "تم تفعيل وضع تحكم المعلم سؤالاً بسؤال",
                        true
                      )
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-black transition ${
                      controls?.competitionMode === "teacher"
                        ? "bg-violet-600 text-white shadow ring-2 ring-violet-900"
                        : "bg-white ring-1 ring-slate-200"
                    }`}
                  >
                    تحكم المعلم سؤالاً بسؤال
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      controls &&
                      updateControls(
                        {
                          competitionAllowRetake: !controls.competitionAllowRetake,
                        },
                        controls.competitionAllowRetake
                          ? "تم تحديد محاولة واحدة لكل طالب"
                          : "تم السماح بإعادة المحاولة في المسابقة",
                        true
                      )
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-black ${
                      controls?.competitionAllowRetake !== false
                        ? "bg-sky-600 text-white"
                        : "bg-slate-700 text-white"
                    }`}
                  >
                    {controls?.competitionAllowRetake !== false
                      ? "إعادة المحاولة: مسموحة"
                      : "محاولة واحدة فقط"}
                  </button>
                </div>
              </div>

              {/* شريط أسئلة المسابقة الثمانية (ظاهر دائمًا ويتفاعل فورًا) */}
              <div className="mt-3 rounded-xl bg-violet-50 p-3 ring-1 ring-violet-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-violet-950">
                    أسئلة المسابقة ({activeQIdx + 1}/8): اضغط أي سؤال لعرضه وإرساله لأجهزة
                    الطلاب
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateControls(
                          {
                            competitionQuestionIndex:
                              (activeQIdx - 1 + COMPETITION_QUESTIONS.length) %
                              COMPETITION_QUESTIONS.length,
                          },
                          "تم الانتقال للسؤال السابق",
                          true
                        )
                      }
                      className="rounded-lg bg-white px-2 py-1 text-xs font-black text-violet-900 shadow-sm"
                    >
                      السابق
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateControls(
                          {
                            competitionQuestionIndex:
                              (activeQIdx + 1) % COMPETITION_QUESTIONS.length,
                          },
                          "تم الانتقال للسؤال التالي",
                          true
                        )
                      }
                      className="rounded-lg bg-violet-700 px-2 py-1 text-xs font-black text-white shadow-sm"
                    >
                      التالي
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {COMPETITION_QUESTIONS.map((q, i) => (
                    <button
                      type="button"
                      key={q.id}
                      onClick={() =>
                        updateControls(
                          { competitionQuestionIndex: i },
                          `تم اختيار السؤال ${i + 1}: ${q.question}`,
                          true
                        )
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-black transition ${
                        activeQIdx === i
                          ? "bg-violet-700 text-white shadow ring-2 ring-violet-400"
                          : "bg-white text-violet-900 hover:bg-violet-100"
                      }`}
                    >
                      س{i + 1}
                    </button>
                  ))}
                </div>
                <p className="mt-2 rounded-lg bg-white p-2 text-xs font-bold text-emerald-950">
                  📌 <strong>السؤال {activeQIdx + 1}:</strong>{" "}
                  {COMPETITION_QUESTIONS[activeQIdx]?.question} —{" "}
                  <span className="text-emerald-700">
                    الإجابة الصحيحة: {COMPETITION_QUESTIONS[activeQIdx]?.correct}
                  </span>
                </p>
              </div>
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
                  type="button"
                  key={c}
                  onClick={() => {
                    setCompClsFilter(c);
                    playClick();
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-black ${
                    compClsFilter === c
                      ? "bg-amber-500 text-amber-950"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {c === "الكل" ? "كل الشعب" : `شعبة ${c}`}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={seed}
                className="rounded-full bg-violet-100 px-3.5 py-1.5 text-xs font-black text-violet-800 hover:bg-violet-200"
              >
                + تحميل نتائج مسابقة تجريبية
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (confirm("هل تريد مسح جميع نتائج المسابقة الحالية؟")) {
                    await fetch("/api/competition", { method: "DELETE" });
                    flash("تم تصفير نتائج المسابقة", true);
                    void load();
                  }
                }}
                className="rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-black text-rose-700 hover:bg-rose-100"
              >
                تصفير نتائج المسابقة
              </button>
            </div>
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
                  <th className="p-3">حذف</th>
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
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudent({
                                oldName: e.studentName,
                                oldClass: e.classSection,
                                newName: e.studentName,
                                newClass: e.classSection,
                              });
                              playClick();
                            }}
                            title="تعديل اسم الطالب"
                            className="rounded-full bg-sky-50 p-1.5 text-sky-700 hover:bg-sky-100"
                          >
                            <Pencil className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCompEntry(e.id)}
                            title="حذف النتيجة"
                            className="rounded-full bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredComp.length === 0 && (
                  <tr>
                    <td colSpan={9} className="p-6 text-center font-bold text-slate-400">
                      لا توجد نتائج مسابقة حتى الآن — اطلب من الطلاب الدخول لصفحة المسابقة
                      أو اضغط «تحميل نتائج مسابقة تجريبية» للاستعراض.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ========================================================= */}
        {/* القسم ٣: التحكم في الشرائح والتعليق الصوتي عليها */}
        {/* ========================================================= */}
        <section
          id="slides-voice-section"
          className="no-print mt-6 scroll-mt-24 rounded-3xl bg-emerald-950 p-5 text-white shadow-xl sm:p-6"
        >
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
                type="button"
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
                type="button"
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
              const isCustomized = !!controls?.slideScripts?.[s.id];
              return (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => {
                    selectSlideForVoiceEdit(s.id, controls);
                    void updateControls(
                      { boardSection: s.id },
                      `تم عرض «${s.label}» على السبورة وفتح محرر صوتها`
                    );
                  }}
                  className={`flex items-center justify-between rounded-2xl p-3 text-right text-sm font-black transition ${
                    active
                      ? "bg-amber-400 text-amber-950 shadow-lg ring-2 ring-white"
                      : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  <span>{s.label}</span>
                  {isCustomized && (
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] text-white">
                      معدّل ✨
                    </span>
                  )}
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
                  type="button"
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
                  type="button"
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
                type="button"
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
                type="button"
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
                type="button"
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
                    type="button"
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
                  type="button"
                  onClick={() => updateControls({ announcement }, "تم نشر الإعلان")}
                  className="rounded-xl bg-amber-400 px-4 text-sm font-black text-amber-950"
                >
                  نشر
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* استوديو التعديل الصوتي المباشر على جميع الشرائح الثمان + الملاحظات الصوتية */}
        <div className="no-print mt-6 rounded-3xl border-2 border-violet-200 bg-white p-5 shadow-xl sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-black text-emerald-950 sm:text-2xl">
                <Mic className="size-6 text-violet-600" /> استوديو التعديل الصوتي المباشر
                على جميع الشرائح الثمان
              </h2>
              <p className="text-sm font-bold text-slate-500">
                اختر أي شريحة من الشرائح الثمان لتعديل نصها الصوتي الأساسي أو تسجيل صوتك
                عليها أو رفع ملف صوتي، أو إضافة ملاحظات صوتية إضافية
              </p>
            </div>
          </div>

          {/* شريط اختيار الشريحة للتعديل الصوتي السريع */}
          <div className="mt-4 flex flex-wrap gap-2">
            {BOARD_SECTIONS.map((s) => {
              const selected = nSection === s.id;
              const customized = !!controls?.slideScripts?.[s.id];
              return (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => {
                    playClick();
                    selectSlideForVoiceEdit(s.id, controls);
                  }}
                  className={`flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-black transition ${
                    selected
                      ? "bg-violet-700 text-white shadow ring-2 ring-violet-300"
                      : "bg-slate-100 text-slate-700 hover:bg-violet-50"
                  }`}
                >
                  <Volume2 className="size-3.5" />
                  <span>{s.label}</span>
                  {customized && (
                    <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-amber-950">
                      معدّل ✨
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            {/* ١) تعديل التعليق الصوتي الأساسي للشريحة المختارة */}
            <div className="rounded-3xl border-2 border-emerald-200 bg-emerald-50/50 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-black text-emerald-950">
                  <Volume2 className="size-5 text-emerald-700" /> أولًا: التعديل الصوتي
                  الأساسي لـ «
                  {BOARD_SECTIONS.find((s) => s.id === nSection)?.label || nSection}»
                </p>
                {controls?.slideScripts?.[nSection] && (
                  <button
                    type="button"
                    onClick={() => void resetSlidePrimaryVoice(nSection)}
                    className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-black text-rose-700 shadow-sm hover:bg-rose-50"
                  >
                    <RotateCcw className="size-3.5" /> استعادة الافتراضي
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs font-bold text-slate-500">
                أي تعديل هنا يُحفظ مباشرة كتعليق صوتي رئيسي لهذه الشريحة في صفحة الدرس
                وشاشة السبورة الذكية.
              </p>

              <label className="mt-3 block text-xs font-extrabold text-emerald-950">
                عنوان التعليق الصوتي للشريحة
              </label>
              <input
                value={slideTitleEdit}
                onChange={(e) => setSlideTitleEdit(e.target.value)}
                className="mt-1 w-full rounded-2xl border-2 border-white bg-white px-4 py-2.5 font-black text-emerald-950 shadow-sm outline-none focus:border-emerald-500"
              />

              <label className="mt-3 block text-xs font-extrabold text-emerald-950">
                نص التعليق الصوتي للشريحة (يُقرأ صوتيًا للطلاب وعلى السبورة)
              </label>
              <textarea
                value={slideTextEdit}
                onChange={(e) => setSlideTextEdit(e.target.value)}
                rows={4}
                className="mt-1 w-full rounded-2xl border-2 border-white bg-white px-4 py-2.5 font-bold leading-7 text-slate-800 shadow-sm outline-none focus:border-emerald-500"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {recordingTarget !== "slide" ? (
                  <button
                    type="button"
                    onClick={() => void startRec("slide")}
                    className="flex items-center gap-1.5 rounded-2xl bg-rose-600 px-3.5 py-2 text-xs font-black text-white shadow hover:bg-rose-500"
                  >
                    <Mic className="size-4" /> تسجيل بصوتي لهذه الشريحة
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRec}
                    className="flex animate-pulse items-center gap-1.5 rounded-2xl bg-rose-800 px-3.5 py-2 text-xs font-black text-white"
                  >
                    <Square className="size-4" /> إيقاف التسجيل…
                  </button>
                )}
                <label className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-black text-slate-700 shadow-sm hover:bg-slate-100">
                  <Upload className="size-4" /> رفع صوت للشريحة
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => handleAudioFileUpload(e, "slide")}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    speakArabic(`${slideTitleEdit}. ${slideTextEdit}`)
                  }
                  className="flex items-center gap-1 rounded-2xl bg-emerald-100 px-3.5 py-2 text-xs font-black text-emerald-900"
                >
                  <Play className="size-3.5" /> معاينة الصوت الآن
                </button>
                <button
                  type="button"
                  onClick={() => stopSpeaking()}
                  className="rounded-2xl bg-white px-3 py-2 text-xs font-black text-slate-600 shadow-sm"
                >
                  إيقاف
                </button>
              </div>

              {slideAudioEdit && (
                <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-sm">
                  <audio controls src={slideAudioEdit} className="h-9 flex-1" />
                  <button
                    type="button"
                    onClick={() => setSlideAudioEdit(null)}
                    className="rounded-xl bg-rose-100 px-2.5 py-1.5 text-xs font-black text-rose-700"
                  >
                    حذف التسجيل
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => void saveSlidePrimaryVoice()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3 font-black text-white shadow hover:bg-emerald-600"
              >
                <Save className="size-4" /> حفظ التعديل الصوتي الأساسي لهذه الشريحة
              </button>
            </div>

            {/* ٢) إضافة أو تعديل الملاحظات الصوتية الإضافية على الشرائح */}
            <div className="rounded-3xl border-2 border-violet-200 bg-violet-50/40 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-black text-violet-950">
                  <Sparkles className="size-5 text-violet-600" /> ثانيًا:{" "}
                  {editingNoteId !== null
                    ? "تعديل الملاحظة الصوتية المختارة"
                    : "إضافة ملاحظة صوتية إضافية على الشريحة"}
                </p>
                {editingNoteId !== null ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoteId(null);
                      setNTitle("");
                      setNBody("");
                      setNAudio(null);
                    }}
                    className="rounded-full bg-white px-3 py-1 text-xs font-black text-slate-600"
                  >
                    إلغاء التعديل
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => loadDefaultScriptToEditor(nSection)}
                    className="rounded-full bg-violet-100 px-3 py-1 text-xs font-black text-violet-800"
                  >
                    نسخ نص الشريحة
                  </button>
                )}
              </div>

              <label className="mt-3 block text-xs font-extrabold text-slate-600">
                عنوان الملاحظة الصوتية
              </label>
              <input
                value={nTitle}
                onChange={(e) => setNTitle(e.target.value)}
                placeholder="مثال: سؤال إثرائي للطلاب المتميزين…"
                className="mt-1 w-full rounded-2xl border-2 border-white bg-white px-4 py-2.5 font-bold shadow-sm outline-none focus:border-violet-500"
              />

              <label className="mt-3 block text-xs font-extrabold text-slate-600">
                نص الملاحظة الصوتية
              </label>
              <textarea
                value={nBody}
                onChange={(e) => setNBody(e.target.value)}
                rows={2}
                placeholder="اكتب الشرح الإضافي هنا أو سجل بصوتك…"
                className="mt-1 w-full rounded-2xl border-2 border-white bg-white px-4 py-2.5 font-bold shadow-sm outline-none focus:border-violet-500"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {recordingTarget !== "note" ? (
                  <button
                    type="button"
                    onClick={() => void startRec("note")}
                    className="flex items-center gap-1.5 rounded-2xl bg-rose-600 px-3.5 py-2 text-xs font-black text-white shadow"
                  >
                    <Mic className="size-4" /> تسجيل ملاحظة بصوتي
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRec}
                    className="flex animate-pulse items-center gap-1.5 rounded-2xl bg-rose-800 px-3.5 py-2 text-xs font-black text-white"
                  >
                    <Square className="size-4" /> إيقاف التسجيل…
                  </button>
                )}
                <label className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-black text-slate-700 shadow-sm hover:bg-slate-100">
                  <Upload className="size-4" /> رفع ملف صوتي
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => handleAudioFileUpload(e, "note")}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => (nBody || nTitle) && speakArabic(`${nTitle}. ${nBody}`)}
                  className="flex items-center gap-1 rounded-2xl bg-violet-100 px-3.5 py-2 text-xs font-black text-violet-800"
                >
                  <Play className="size-3.5" /> معاينة
                </button>
              </div>

              {nAudio && (
                <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white p-2 shadow-sm">
                  <audio controls src={nAudio} className="h-9 flex-1" />
                  <button
                    type="button"
                    onClick={() => setNAudio(null)}
                    className="rounded-xl bg-rose-100 px-2.5 py-1.5 text-xs font-black text-rose-700"
                  >
                    إزالة
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => void saveNote()}
                disabled={!nTitle.trim()}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 py-2.5 font-black text-white shadow disabled:opacity-40"
              >
                <Save className="size-4" />{" "}
                {editingNoteId !== null
                  ? "حفظ تعديل الملاحظة الصوتية"
                  : "نشر الملاحظة الصوتية على الشريحة"}
              </button>

              {/* قائمة الملاحظات الصوتية الإضافية مع إمكانية التعديل والحذف */}
              <div className="mt-4 max-h-52 space-y-2 overflow-y-auto">
                {notes.map((n) => {
                  const slideLabel =
                    BOARD_SECTIONS.find((s) => s.id === n.targetSection)?.label ||
                    n.targetSection;
                  return (
                    <div
                      key={n.id}
                      className="flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-slate-100"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-black text-emerald-950">
                          {n.title}{" "}
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] text-violet-800">
                            {slideLabel}
                          </span>
                        </p>
                        <p className="truncate text-xs text-slate-500">{n.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(n.id);
                          setNSection(n.targetSection);
                          setNTitle(n.title);
                          setNBody(n.body);
                          setNAudio(n.audioData);
                          playClick();
                        }}
                        title="تعديل هذه الملاحظة الصوتية"
                        className="grid size-8 place-items-center rounded-full bg-sky-100 text-sky-700"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleNote(n)}
                        title={n.isPublished ? "إخفاء" : "إظهار"}
                        className={`grid size-8 place-items-center rounded-full ${
                          n.isPublished
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {n.isPublished ? (
                          <Eye className="size-3.5" />
                        ) : (
                          <EyeOff className="size-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNote(n.id)}
                        title="حذف الملاحظة"
                        className="grid size-8 place-items-center rounded-full bg-rose-100 text-rose-600"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* القسم ٤: مقارنة الشعبتين وسجل المحاولات التفصيلي */}
        <section
          id="attempts-log-section"
          className="no-print mt-6 scroll-mt-24 grid gap-4 lg:grid-cols-2"
        >
          <div className="rounded-3xl bg-white p-5 shadow">
            <h2 className="font-black text-emerald-950">مقارنة الشعبَتين وأداء المحطات</h2>
            <div className="mt-3 space-y-4">
              {stats.perClass.map((c) => (
                <div key={c.c}>
                  <div className="flex justify-between font-black">
                    <span>شعبة {c.c}</span>
                    <span className="text-sm text-slate-500">
                      {c.students} طالب • {c.attempts} نشاط • {c.comp} مسابقة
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
                  <span className="w-20 text-left font-black">
                    {a.avg}٪ ({a.count})
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl bg-white shadow">
            <h2 className="border-b p-4 font-black text-emerald-950">
              أحدث تفاعلات ومحاولات الطلاب المباشرة ({filteredAttempts.length})
            </h2>
            <div className="max-h-96 overflow-y-auto">
              {filteredAttempts.slice(0, 30).map((a) => (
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
                  لا محاولات مسجلة بعد.
                </p>
              )}
            </div>
          </div>
        </section>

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
                    <th>المحطات المنجزة</th>
                    <th>نسبة إكمال الدرس</th>
                    <th>متوسط الأداء</th>
                    <th>التقويم الختامي</th>
                    <th>نقاط المسابقة</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, i) => (
                    <tr key={s.name + s.cls}>
                      <td>{i + 1}</td>
                      <td>{s.name}</td>
                      <td>{s.cls}</td>
                      <td>
                        {s.stationDoneCount}/{LESSON_STATIONS.length}
                      </td>
                      <td>{s.completion}٪</td>
                      <td>{s.avg}٪</td>
                      <td>{s.quizBest ? `${s.quizBest}/١٠` : "—"}</td>
                      <td>{s.compBest !== null ? s.compBest : "—"}</td>
                    </tr>
                  ))}
                  {students.length === 0 && (
                    <tr>
                      <td colSpan={8}>لا توجد بيانات طلاب حتى الآن.</td>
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
                ثالثًا: ملخص أداء محطات الدرس
              </h2>
              <table className="mt-2 w-full">
                <thead>
                  <tr>
                    <th>النشاط / التقويم</th>
                    <th>عدد الطلاب المنجزين</th>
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
