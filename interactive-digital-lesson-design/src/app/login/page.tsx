"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import {
  Crown,
  LogIn,
  LogOut,
  BookOpen,
  Trophy,
  UserRound,
  GraduationCap,
  Sparkles,
  LayoutDashboard,
} from "lucide-react";
import { CLASS_SECTIONS } from "@/lib/lesson-data";
import {
  getStudent,
  saveStudent,
  logoutStudent,
  fetchControls,
  type StudentIdentity,
} from "@/lib/student";
import { playClick, playCorrect, playCelebrate } from "@/lib/sounds";

export default function LoginPage() {
  const [student, setStudentState] = useState<StudentIdentity | null>(null);
  const [name, setName] = useState("");
  const [cls, setCls] = useState<string>("سادس أ");
  const [lockedSection, setLockedSection] = useState<string>("الكل");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [next, setNext] = useState("/lesson");

  useEffect(() => {
    setStudentState(getStudent());
    const p = new URLSearchParams(window.location.search).get("next");
    if (p && (p.startsWith("/lesson") || p.startsWith("/competition"))) setNext(p);
    fetchControls().then((c) => {
      if (c?.activeClassSection && c.activeClassSection !== "الكل") {
        setLockedSection(c.activeClassSection);
        setCls(c.activeClassSection);
      }
    });
  }, []);

  const login = async (n: string, c: string) => {
    if (n.trim().length < 2) {
      setError("من فضلك اكتب اسمك قبل الدخول");
      return;
    }
    setLoading(true);
    setError("");
    const chosenClass = lockedSection !== "الكل" ? lockedSection : c;
    try {
      const r = await fetch("/api/students/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentName: n.trim(), classSection: chosenClass }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "حدث خطأ");
      saveStudent({ name: n.trim(), classSection: chosenClass });
      playCelebrate();
      window.location.href = next;
    } catch {
      saveStudent({ name: n.trim(), classSection: chosenClass });
      playCorrect();
      window.location.href = next;
    } finally {
      setLoading(false);
    }
  };

  const availableSections =
    lockedSection !== "الكل"
      ? CLASS_SECTIONS.filter((c) => c === lockedSection)
      : CLASS_SECTIONS;

  return (
    <div className="pattern-bg min-h-[85vh]">
      <div className="mx-auto max-w-6xl px-3 py-8 sm:px-4">
        <div className="grid overflow-hidden rounded-[2rem] bg-white shadow-2xl lg:grid-cols-2">
          {/* الجانب التعريفي */}
          <div className="relative min-h-72 bg-emerald-950 text-white">
            <SafeImage
              src="/images/masmak.jpg"
              alt="قصر المصمك"
              fill
              className="object-cover opacity-40"
              priority
            />
            <div className="relative flex h-full flex-col justify-between p-7">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-400 px-4 py-1.5 text-sm font-black text-amber-950">
                <Sparkles className="size-4" /> بوابة الطالب
              </span>
              <div>
                <span className="grid size-16 place-items-center rounded-3xl bg-amber-400 text-amber-950 shadow-lg">
                  <Crown className="size-9" />
                </span>
                <h1 className="mt-4 text-3xl font-black leading-snug">
                  أهلًا بك في درس
                  <br />
                  ملوك المملكة العربية السعودية
                </h1>
                <p className="mt-2 max-w-md leading-8 text-emerald-100/90">
                  اكتب اسمك واختر شعبتك فقط بدون أي أرقام أكاديمية أو رموز، ليصل تقدّمك
                  ونتائجك في المسابقة إلى لوحة معلمك مباشرة.
                </p>
                <div className="mt-5 space-y-2 text-sm font-bold">
                  <p className="flex items-center gap-2">
                    <BookOpen className="size-4 text-amber-300" /> درس تفاعلي بأنشطة وتعليق صوتي على الشرائح
                  </p>
                  <p className="flex items-center gap-2">
                    <Trophy className="size-4 text-amber-300" /> مسابقة أجهزة حية بتحكم مباشر من المعلم
                  </p>
                  <p className="flex items-center gap-2">
                    <GraduationCap className="size-4 text-amber-300" /> الصف السادس • شعبتا سادس أ وسادس ب
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* نموذج الدخول المباشر بدون رقم أكاديمي وبدون رمز شعبة */}
          <div className="p-6 sm:p-8">
            {student ? (
              <div className="animate-pop">
                <span className="grid size-16 place-items-center rounded-full bg-emerald-100">
                  <UserRound className="size-8 text-emerald-700" />
                </span>
                <h2 className="mt-4 text-2xl font-black text-emerald-950">
                  مرحبًا {student.name} 👋
                </h2>
                <p className="mt-1 font-bold text-slate-500">
                  أنت مسجل في شعبة{" "}
                  <span className="text-emerald-700">{student.classSection}</span>. أكمل من
                  حيث توقفت!
                </p>
                <div className="mt-6 grid gap-3">
                  <Link
                    href="/lesson"
                    onClick={playClick}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3.5 font-black text-white shadow hover:bg-emerald-600"
                  >
                    <BookOpen className="size-5" /> دخول الدرس التفاعلي
                  </Link>
                  <Link
                    href="/competition"
                    onClick={playClick}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-amber-500 py-3.5 font-black text-white shadow hover:bg-amber-400"
                  >
                    <Trophy className="size-5" /> دخول المسابقة الحية
                  </Link>
                  <button
                    onClick={() => {
                      logoutStudent();
                      setStudentState(null);
                      playClick();
                    }}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-slate-100 py-3 font-black text-slate-600 hover:bg-slate-200"
                  >
                    <LogOut className="size-4" /> تسجيل الخروج وتبديل الطالب
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void login(name, cls);
                }}
                className="animate-pop"
              >
                <h2 className="flex items-center gap-2 text-2xl font-black text-emerald-950">
                  <LogIn className="size-6 text-emerald-700" /> دخول الطالب السريع
                </h2>
                <p className="mt-1 text-sm font-bold text-slate-500">
                  اكتب اسمك الثلاثي واختر شعبتك فقط لبدء الدرس أو المسابقة فورًا.
                </p>

                <label className="mt-5 mb-1.5 flex items-center gap-1.5 text-sm font-extrabold">
                  <UserRound className="size-4 text-emerald-700" /> اسم الطالب الكامل
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: محمد عبدالله السبيعي"
                  autoFocus
                  className="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 font-bold outline-none focus:border-emerald-500"
                />

                <label className="mt-4 mb-1.5 block text-sm font-extrabold">
                  الشعبة الدراسية{" "}
                  {lockedSection !== "الكل" && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs text-emerald-800">
                      محددة من المعلم: {lockedSection}
                    </span>
                  )}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {availableSections.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => {
                        setCls(c);
                        playClick();
                      }}
                      className={`rounded-2xl border-2 py-3.5 font-black transition ${
                        cls === c
                          ? "border-emerald-600 bg-emerald-600 text-white shadow"
                          : "border-slate-200 bg-slate-50 hover:border-emerald-300"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                {error && (
                  <p className="animate-pop mt-3 rounded-2xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-4 text-lg font-black text-white shadow disabled:opacity-50"
                >
                  <LogIn className="size-5" />{" "}
                  {loading
                    ? "جارٍ الدخول…"
                    : `دخول ${next === "/competition" ? "المسابقة" : "الدرس"}`}
                </button>
                <button
                  type="button"
                  onClick={() => void login("طالب تجريبي", cls)}
                  className="mt-2.5 w-full rounded-2xl bg-amber-100 py-2.5 text-sm font-black text-amber-800 hover:bg-amber-200"
                >
                  دخول تجريبي سريع للاستعراض
                </button>
              </form>
            )}
            <div className="mt-6 border-t pt-4 text-center">
              <Link
                href="/teacher"
                className="inline-flex items-center gap-2 text-sm font-black text-slate-500 hover:text-emerald-700"
              >
                <LayoutDashboard className="size-4" /> بوابة المعلم (بكلمة المرور)
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
