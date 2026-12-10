"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { BookOpen, Trophy, MonitorPlay, LayoutDashboard, Target, Lightbulb, Users, Map, Sparkles, Crown, ArrowLeft, Megaphone, ClipboardList, Puzzle, Timer, MessageCircleQuestion, LogOut, Eye, GitBranch } from "lucide-react";
import { useRouter } from "next/navigation";
import { CLASS_SECTIONS, KINGS } from "@/lib/lesson-data";
import {
  fetchControls,
  getStudent,
  saveStudent,
  syncSoundFromControls,
  type Controls,
  type StudentIdentity,
} from "@/lib/student";
import { playClick, playStart } from "@/lib/sounds";

const OBJECTIVES = [
  "يُعدّد الطالب ملوك المملكة العربية السعودية الذين تولّوا الحكم بعد الملك عبدالعزيز مرتبين زمنيًا.",
  "يتعرّف الطالب مولد الملك سعود بن عبدالعزيز ونشأته وأبرز إنجازاته.",
  "يتعرّف الطالب مولد الملك فيصل بن عبدالعزيز ونشأته وأبرز إنجازاته.",
  "يحسب الطالب مدة حكم كلٍّ من الملك سعود والملك فيصل بالسنوات الهجرية.",
  "يستنتج الطالب أثر إنجازات الملكين في تنمية البلاد وخدمة الحرمين الشريفين والإسلام.",
  "يُظهر الطالب الاعتزاز بقيادة وطنه وبالوحدة الوطنية واستقرار البلاد.",
];

const STRATEGIES = [
  { icon: Timer, color: "bg-emerald-600", title: "الخط الزمني التفاعلي", desc: "ترتيب الملوك على خط زمني حي لربط الأحداث بالسنوات الهجرية." },
  { icon: Lightbulb, color: "bg-amber-500", title: "العصف الذهني وKWL", desc: "تهيئة ذهنية: ماذا أعرف؟ ماذا أريد أن أعرف؟ قبل قراءة الدرس." },
  { icon: Users, color: "bg-sky-600", title: "فكّر – زاوج – شارك", desc: "تعلم تعاوني: يفكر الطالب منفردًا ثم يناقش زميله ثم يشارك الصف." },
  { icon: Eye, color: "bg-violet-600", title: "التعلم بالملاحظة والصور", desc: "مقارنة صور جامعة الملك سعود قديمًا وحديثًا وصورة مشروع الري بالأحساء." },
  { icon: Map, color: "bg-rose-500", title: "الخريطة الذهنية", desc: "تنظيم إنجازات كل ملك في خريطة مفاهيم بصرية سهلة التذكر." },
  { icon: Puzzle, color: "bg-teal-600", title: "التعلّم باللعب والمطابقة", desc: "لعبة مطابقة (ملك ↔ إنجاز) وفراغات بإجابات مقترحة بدل الأسطر الفارغة." },
  { icon: Trophy, color: "bg-orange-500", title: "المسابقات والتحفيز", desc: "مسابقة حية على أجهزة الطلاب مع لوحة شرف ونقاط وسرعة إجابة." },
  { icon: LogOut, color: "bg-indigo-600", title: "بطاقة الخروج", desc: "تقويم ختامي سريع: أهم إنجاز أعجبك ولماذا؟ قبل مغادرة الدرس." },
];

const PLAN = [
  { step: "١", title: "التهيئة (٥ دقائق)", desc: "صورة المصمك وسؤال: مَن تولّى الحكم بعد المؤسس؟ مع جدول KWL.", type: "تقويم تشخيصي" },
  { step: "٢", title: "العرض (١٥ دقيقة)", desc: "قراءة موجهة لقصة الملك سعود ثم الملك فيصل مع صور داعمة وقراءة صوتية.", type: "تعلم نشط" },
  { step: "٣", title: "الأنشطة (١٥ دقيقة)", desc: "نشاط الكتاب ١ و٢، فراغات مقترحة، مطابقة، وترتيب الخط الزمني.", type: "تقويم بنائي" },
  { step: "٤", title: "المسابقة (٧ دقائق)", desc: "سباق معرفي مباشر على جوالات الطلاب ولوحة شرف على السبورة.", type: "تحفيز" },
  { step: "٥", title: "الغلق والتقويم (٣ دقائق)", desc: "تقويم ختامي من ١٠ أسئلة مخلوطة الإجابات وبطاقة خروج.", type: "تقويم ختامي" },
];

export default function HomePage() {
  const router = useRouter();
  const [controls, setControls] = useState<Controls | null>(null);
  const [student, setStudent] = useState<StudentIdentity | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [clsInput, setClsInput] = useState<string>("سادس أ");
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    const s = getStudent();
    setStudent(s);
    if (s) {
      setNameInput(s.name);
      setClsInput(s.classSection);
    }
    const load = async () => {
      const c = await fetchControls();
      setControls(c);
      syncSoundFromControls(c);
      if (c?.activeClassSection && c.activeClassSection !== "الكل" && !s) {
        setClsInput(c.activeClassSection);
      }
    };
    void load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  const handleDirectStart = async (targetPath: "/lesson" | "/competition") => {
    const cleanName = nameInput.trim();
    if (cleanName.length < 2) return;
    setJoining(true);
    playStart();
    saveStudent(
      { name: cleanName, classSection: clsInput },
      targetPath === "/competition" ? "دخل المسابقة الحية" : "دخل الدرس التفاعلي مباشرة"
    );
    router.push(targetPath);
  };

  return (
    <div>
      {/* البطل */}
      <section className="relative overflow-hidden bg-emerald-950 text-white">
        <SafeImage src="/images/masmak.jpg" alt="قصر المصمك التاريخي في الرياض" fill className="object-cover opacity-35" priority />
        <div className="pattern-dark absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-1.5 text-sm font-black text-amber-950"><Sparkles className="size-4" /> الوحدة الرابعة • الدرس الثاني عشر</span>
            <h1 className="mt-5 text-4xl font-black leading-[1.25] sm:text-5xl">ملوك المملكة العربية السعودية<br /><span className="text-amber-300">الملك سعود – الملك فيصل</span></h1>
            <p className="mt-4 text-lg leading-9 text-emerald-50/90">
              تتميز المملكة بأن فيها الأسرة المالكة (آل سعود) التي تحكم بالشريعة الإسلامية، وتعمل لتنمية البلاد ورُقيّها، وخدمة الإسلام والمسلمين والحرمين الشريفين. رحلة تفاعلية مشوّقة مع أنشطة ومسابقة حية وتقارير تقدم فورية.
            </p>
            {/* بطاقة الربط المباشر الفوري بالطالب والمعلم عند دخول الدرس */}
            <div className="mt-6 rounded-3xl border border-white/20 bg-white/10 p-4 backdrop-blur-md sm:p-5">
              <p className="text-sm font-black text-amber-300">
                📡 الدخول والربط المباشر بلوحة المعلم (اكتب اسمك واختر شعبتك وابدأ فورًا):
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="اكتب اسمك الثلاثي هنا…"
                  className="min-w-52 flex-1 rounded-2xl bg-white px-4 py-3 text-sm font-black text-emerald-950 placeholder:text-slate-400 outline-none ring-2 ring-transparent focus:ring-amber-400"
                />
                <div className="flex gap-1.5">
                  {CLASS_SECTIONS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => {
                        setClsInput(c);
                        playClick();
                      }}
                      className={`rounded-2xl px-4 py-3 text-sm font-black transition ${
                        clsInput === c
                          ? "bg-amber-400 text-amber-950 shadow"
                          : "bg-emerald-900/80 text-white hover:bg-emerald-800"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={nameInput.trim().length < 2 || joining}
                  onClick={() => void handleDirectStart("/lesson")}
                  className="flex items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 font-black text-amber-950 shadow-lg transition hover:bg-amber-300 disabled:opacity-45"
                >
                  <BookOpen className="size-5" />{" "}
                  {joining ? "جارٍ الربط…" : "دخول الدرس والربط بالمعلم"}
                </button>
              </div>
              {student && (
                <p className="mt-2 text-xs font-bold text-emerald-200">
                  ✅ أنت مرتبط حاليًا باسم:{" "}
                  <strong className="text-amber-300">{student.name}</strong> ({student.classSection})
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/lesson" onClick={playStart} className="flex items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 font-black text-amber-950 shadow-lg transition hover:-translate-y-0.5 hover:bg-amber-300"><BookOpen className="size-5" /> ابدأ الدرس التفاعلي</Link>
              <Link href="/competition" onClick={playClick} className="flex items-center gap-2 rounded-2xl bg-white/10 px-6 py-3.5 font-black text-white ring-1 ring-white/40 backdrop-blur transition hover:bg-white/20"><Trophy className="size-5" /> ادخل المسابقة</Link>
              <Link href="/board" onClick={playClick} className="flex items-center gap-2 rounded-2xl bg-white/10 px-6 py-3.5 font-black text-white ring-1 ring-white/40 backdrop-blur transition hover:bg-white/20"><MonitorPlay className="size-5" /> عرض السبورة</Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-2 text-sm font-bold">
              {["الصف السادس", "شعبة سادس أ", "شعبة سادس ب", "يعمل على الجوال والحاسب"].map((t) => (
                <span key={t} className="rounded-full bg-emerald-900/80 px-3 py-1.5 ring-1 ring-emerald-700">{t}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {controls?.announcement && (
        <div className="bg-amber-400 text-amber-950">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 font-black"><Megaphone className="size-5 shrink-0" /> إعلان المعلم: {controls.announcement}</div>
        </div>
      )}

      {/* الخط الزمني */}
      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-emerald-700 text-white"><Crown className="size-6" /></span>
          <div>
            <h2 className="text-2xl font-black text-emerald-950">مَن تولّى الحكم بعد الملك عبدالعزيز؟</h2>
            <p className="text-slate-500">تولّى أبناؤه الحكم من بعده، فحملوا المسؤولية وواصلوا مسيرة العطاء والتقدم. اضغط أي ملك للانتقال لقسمه في الدرس.</p>
          </div>
        </div>
        <div className="relative">
          <div className="absolute right-6 top-0 h-full w-1.5 rounded bg-emerald-200 lg:right-0 lg:top-8 lg:h-1.5 lg:w-full" />
          <div className="grid gap-4 lg:grid-cols-6">
            {KINGS.map((k, i) => (
              <Link key={k.id} href={k.id === "saud" || k.id === "faisal" ? `/lesson#${k.id}` : "/lesson"} onClick={playClick}
                className="group relative rounded-3xl border-2 border-white bg-white p-4 shadow-md transition hover:-translate-y-1 hover:shadow-xl">
                <span className="absolute -top-3 right-6 grid size-7 place-items-center rounded-full text-sm font-black text-white lg:right-1/2 lg:translate-x-1/2" style={{ background: k.color }}>{i + 1}</span>
                <span className="mx-auto grid size-16 place-items-center rounded-full text-white shadow" style={{ background: k.color }}><Crown className="size-8" /></span>
                <p className="mt-3 text-center font-black leading-6 text-emerald-950">{k.shortName}</p>
                <p className="mt-1 text-center text-sm font-bold text-slate-500">تولّى الحكم في {k.periodLabel}</p>
                {k.current && <p className="mt-2 text-center text-xs font-black text-emerald-700">الملك الحالي – حفظه الله</p>}
                {(k.id === "saud" || k.id === "faisal") && <p className="mt-2 flex items-center justify-center gap-1 text-center text-xs font-black text-amber-600">نجما درس اليوم <ArrowLeft className="size-3.5 transition group-hover:-translate-x-1" /></p>}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* الأهداف والاستراتيجيات */}
      <section className="bg-white py-12">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-amber-500 text-white"><Target className="size-6" /></span><h2 className="text-2xl font-black text-emerald-950">أهداف الدرس</h2></div>
            <p className="mt-2 text-slate-500">بنهاية الدرس سيكون الطالب قادرًا – بإذن الله – على أن:</p>
            <ul className="mt-4 space-y-2.5">
              {OBJECTIVES.map((o, i) => (
                <li key={i} className="flex gap-3 rounded-2xl bg-[#f7f4ec] p-3.5 leading-7"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-700 text-sm font-black text-white">{i + 1}</span>{o}</li>
              ))}
            </ul>
            <div className="mt-5 rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50 p-4">
              <p className="flex items-center gap-2 font-black text-amber-900"><MessageCircleQuestion className="size-5" /> سؤال التهيئة (تقويم تشخيصي)</p>
              <p className="mt-1 leading-7 text-amber-900/80">تتميز المملكة بأن الأسرة المالكة تحكم بالشريعة الإسلامية وتخدم الحرمين الشريفين… فمَن الملوك الذين تولّوا الحكم بعد الملك عبدالعزيز؟ وما أبرز إنجازاتهم؟ فكّر، ثم زاوج زميلك، ثم شارك الصف.</p>
            </div>
          </div>
          <div className="lg:col-span-3">
            <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-emerald-700 text-white"><GitBranch className="size-6" /></span><h2 className="text-2xl font-black text-emerald-950">الاستراتيجيات التربوية المستخدمة</h2></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {STRATEGIES.map((s) => (
                <div key={s.title} className="rounded-3xl border border-slate-100 bg-[#fbfaf7] p-4 shadow-sm">
                  <span className={`grid size-10 place-items-center rounded-xl text-white ${s.color}`}><s.icon className="size-5" /></span>
                  <p className="mt-2.5 font-black text-emerald-950">{s.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-500">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* خطة سير الدرس */}
      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-emerald-700 text-white"><ClipboardList className="size-6" /></span><h2 className="text-2xl font-black text-emerald-950">خطة سير الدرس والتقويم</h2></div>
        <div className="mt-6 grid gap-3 md:grid-cols-5">
          {PLAN.map((p) => (
            <div key={p.step} className="relative rounded-3xl bg-emerald-950 p-4 pt-6 text-white shadow">
              <span className="absolute -top-3 right-4 grid size-8 place-items-center rounded-full bg-amber-400 font-black text-amber-950">{p.step}</span>
              <p className="font-black">{p.title}</p>
              <p className="mt-1.5 text-sm leading-6 text-emerald-100/80">{p.desc}</p>
              <span className="mt-3 inline-block rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-amber-300">{p.type}</span>
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <Link href="/lesson" onClick={playClick} className="rounded-3xl bg-gradient-to-br from-emerald-600 to-emerald-800 p-6 text-white shadow-lg transition hover:-translate-y-1">
            <BookOpen className="size-9" /><p className="mt-3 text-xl font-black">للطلاب: الدرس والأنشطة</p><p className="mt-1 text-emerald-100/85">قراءة صوتية، صور داعمة، فراغات بإجابات مقترحة، وألعاب مطابقة بانتظارك.</p>
          </Link>
          <Link href="/competition" onClick={playClick} className="rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 p-6 text-white shadow-lg transition hover:-translate-y-1">
            <Trophy className="size-9" /><p className="mt-3 text-xl font-black">مسابقة الملوك الحية</p><p className="mt-1 text-amber-50/90">٨ أسئلة سريعة مخلوطة على جهازك، نقاط وسرعة، ولوحة شرف مباشرة.</p>
          </Link>
          <Link href="/teacher" onClick={playClick} className="rounded-3xl bg-gradient-to-br from-slate-700 to-slate-900 p-6 text-white shadow-lg transition hover:-translate-y-1">
            <LayoutDashboard className="size-9" /><p className="mt-3 text-xl font-black">للمعلم: المتابعة والتقارير</p><p className="mt-1 text-slate-300">تقدّم سادس أ وب لحظيًا من أي جهاز، تحكم بالأصوات والسبورة، واطبع التقارير.</p>
          </Link>
        </div>
      </section>
    </div>
  );
}
