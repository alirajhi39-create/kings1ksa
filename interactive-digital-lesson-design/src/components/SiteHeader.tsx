"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Crown, LayoutDashboard, MonitorPlay, Trophy, BookOpen, Home, Volume2, VolumeX, UserRound, LogIn, LogOut } from "lucide-react";
import { getStudent, logoutStudent, type StudentIdentity } from "@/lib/student";
import { playClick } from "@/lib/sounds";

const LINKS = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/lesson", label: "الدرس التفاعلي", icon: BookOpen },
  { href: "/competition", label: "المسابقة الحية", icon: Trophy },
  { href: "/board", label: "وضع السبورة", icon: MonitorPlay },
  { href: "/teacher", label: "لوحة المعلم", icon: LayoutDashboard },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [student, setStudentState] = useState<StudentIdentity | null>(null);
  const [sound, setSound] = useState(true);

  useEffect(() => {
    const load = () => {
      setStudentState(getStudent());
      setSound(window.localStorage.getItem("kings-sound") !== "off");
    };
    load();
    window.addEventListener("student-changed", load);
    window.addEventListener("sound-changed", load);
    return () => { window.removeEventListener("student-changed", load); window.removeEventListener("sound-changed", load); };
  }, []);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    window.localStorage.setItem("kings-sound", next ? "on" : "off");
    if (next) setTimeout(playClick, 50);
  };

  const logout = () => {
    logoutStudent();
    playClick();
    router.push("/login");
  };

  if (pathname === "/board") return null; // السبورة بملء الشاشة بدون ترويسة

  return (
    <header className="no-print sticky top-0 z-40 border-b border-emerald-900/10 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-3 py-2 sm:px-4">
        <Link href="/" className="flex items-center gap-2" onClick={playClick}>
          <span className="grid size-10 place-items-center rounded-2xl bg-emerald-700 text-amber-300 shadow"><Crown className="size-6" /></span>
          <span className="leading-tight">
            <span className="block text-sm font-black text-emerald-950 sm:text-base">ملوك المملكة العربية السعودية</span>
            <span className="block text-[11px] font-bold text-emerald-700">الملك سعود – الملك فيصل • سادس أ / ب</span>
          </span>
        </Link>

        <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-1 lg:order-2 lg:w-auto lg:flex-1 lg:justify-center lg:pb-0">
          {LINKS.map((l) => {
            const active = pathname === l.href;
            return (
              <Link key={l.href} href={l.href} onClick={playClick}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-extrabold transition ${active ? "bg-emerald-700 text-white shadow" : "text-emerald-950 hover:bg-emerald-50"}`}>
                <l.icon className="size-4" /> {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="order-2 mr-auto flex items-center gap-2 lg:order-3 lg:mr-0">
          <button onClick={toggleSound} title={sound ? "كتم الأصوات" : "تشغيل الأصوات"}
            className={`grid size-10 place-items-center rounded-full border ${sound ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-600"}`}>
            {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
          </button>
          {student ? (
            <>
              <Link href="/login" onClick={playClick} className="flex items-center gap-2 rounded-full bg-emerald-700 px-3 py-2 text-[13px] font-black text-white shadow hover:bg-emerald-600">
                <UserRound className="size-4" /> {student.name} • {student.classSection}
              </Link>
              <button onClick={logout} title="تسجيل الخروج" className="grid size-10 place-items-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100">
                <LogOut className="size-5" />
              </button>
            </>
          ) : (
            <Link href="/login" onClick={playClick} className="flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-[13px] font-black text-amber-950 shadow hover:bg-amber-300">
              <LogIn className="size-4" /> دخول الطالب
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
