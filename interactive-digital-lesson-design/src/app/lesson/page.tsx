"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, Check, Crown, Lightbulb, Play, RotateCcw, Sparkles, Trophy, Volume2, X, ChevronDown, Flag, GraduationCap, Landmark, HeartHandshake, Send, Star } from "lucide-react";
import { KINGS, SAUD, FAISAL, FINAL_QUIZ, shuffle } from "@/lib/lesson-data";
import { getStudent, submitAttempt, fetchControls, syncSoundFromControls } from "@/lib/student";
import { playClick, playCorrect, playWrong, playCelebrate, playPop, speakArabic, stopSpeaking } from "@/lib/sounds";
import TeacherNotes from "@/components/TeacherNotes";
import Confetti from "@/components/Confetti";

const ACTIVITY_IDS = ["activity1", "fill-saud", "activity2", "fill-faisal", "matching", "timeline", "final-quiz", "exit"];

function useStudentName() {
  const [s, setS] = useState(getStudent());
  useEffect(() => {
    const load = () => setS(getStudent());
    window.addEventListener("student-changed", load);
    return () => window.removeEventListener("student-changed", load);
  }, []);
  return s;
}

function SectionTitle({ icon: Icon, title, sub, color = "bg-emerald-700" }: { icon: typeof Crown; title: string; sub?: string; color?: string }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className={`grid size-12 shrink-0 place-items-center rounded-2xl text-white shadow ${color}`}><Icon className="size-6" /></span>
      <div><h2 className="text-2xl font-black text-emerald-950">{title}</h2>{sub && <p className="text-slate-500">{sub}</p>}</div>
    </div>
  );
}

function ReadButton({ text, label = "استمع للقراءة" }: { text: string; label?: string }) {
  const [on, setOn] = useState(false);
  return (
    <button onClick={() => { if (on) { stopSpeaking(); setOn(false); } else { speakArabic(text); setOn(true); setTimeout(() => setOn(false), 30000); } }}
      className="flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-black text-white shadow hover:bg-emerald-600">
      <Volume2 className="size-4" /> {on ? "إيقاف القراءة" : label}
    </button>
  );
}

function ResultBanner({ score, total }: { score: number; total: number }) {
  const pct = Math.round((score / total) * 100);
  return (
    <div className={`animate-pop mt-4 rounded-2xl p-4 text-center font-black ${pct >= 70 ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
      نتيجتك: {score} من {total} ({pct}٪) {pct >= 90 ? "— ممتاز! أنت نجم التاريخ 🌟" : pct >= 70 ? "— أحسنت! واصل التقدم" : "— راجع الدرس وحاول مرة أخرى، تستطيع!"}
    </div>
  );
}

/* ---------- نشاط اختيار من إجابات مقترحة ---------- */
function ChoiceActivity({ id, title, type = "نشاط", questions, onDone }: {
  id: string; title: string; type?: string;
  questions: { q: string; options: string[]; correct: string; explain: string }[];
  onDone: (id: string) => void;
}) {
  const student = useStudentName();
  const shuffled = useMemo(() => questions.map((q) => ({ ...q, opts: shuffle(q.options) })), [questions]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const score = shuffled.reduce((s, q, i) => s + (answers[i] === q.correct ? 1 : 0), 0);

  const check = async () => {
    setChecked(true);
    if (score === shuffled.length) playCelebrate(); else if (score >= shuffled.length / 2) playCorrect(); else playWrong();
    onDone(id);
    if (student) await submitAttempt({ studentName: student.name, classSection: student.classSection, activityId: id, activityTitle: title, activityType: type, score, total: shuffled.length, answers });
  };

  return (
    <div className="rounded-3xl border-2 border-amber-200 bg-amber-50/60 p-5">
      <p className="mb-4 flex items-center gap-2 font-black text-amber-900"><Lightbulb className="size-5" /> {title} <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs text-amber-950">اختر الإجابة المقترحة الصحيحة</span></p>
      <div className="space-y-5">
        {shuffled.map((q, i) => (
          <div key={i} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-extrabold leading-7 text-emerald-950">{i + 1}. {q.q}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {q.opts.map((o) => {
                const selected = answers[i] === o;
                const isRight = checked && o === q.correct;
                const isWrongPick = checked && selected && o !== q.correct;
                return (
                  <button key={o} disabled={checked} onClick={() => { setAnswers({ ...answers, [i]: o }); playPop(); }}
                    className={`rounded-full border-2 px-4 py-2 text-sm font-bold transition ${isRight ? "border-emerald-600 bg-emerald-600 text-white" : isWrongPick ? "border-rose-500 bg-rose-500 text-white" : selected ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-slate-50 hover:border-emerald-300"}`}>
                    {o} {isRight && <Check className="mr-1 inline size-4" />}{isWrongPick && <X className="mr-1 inline size-4" />}
                  </button>
                );
              })}
            </div>
            {checked && <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm leading-6 text-emerald-900">💡 {q.explain}</p>}
          </div>
        ))}
      </div>
      {!checked ? (
        <button onClick={check} disabled={Object.keys(answers).length < shuffled.length} className="mt-4 w-full rounded-2xl bg-amber-500 py-3 font-black text-white shadow disabled:opacity-40">تحقق من إجاباتي</button>
      ) : (<>
        <ResultBanner score={score} total={shuffled.length} />
        <button onClick={() => { setAnswers({}); setChecked(false); playClick(); }} className="mt-3 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-black text-emerald-800 shadow"><RotateCcw className="size-4" /> إعادة المحاولة (تُخلط الإجابات من جديد)</button>
      </>)}
      <Confetti show={checked && score === shuffled.length} />
    </div>
  );
}

/* ---------- أكمل الفراغات بإجابات مقترحة ---------- */
function FillBlanks({ id, title, items, onDone }: { id: string; title: string; items: { before: string; after: string; options: string[]; correct: string }[]; onDone: (id: string) => void }) {
  const student = useStudentName();
  const shuffled = useMemo(() => items.map((it) => ({ ...it, opts: shuffle(it.options) })), [items]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const score = shuffled.reduce((s, q, i) => s + (answers[i] === q.correct ? 1 : 0), 0);

  const check = async () => {
    setChecked(true);
    if (score === shuffled.length) playCelebrate(); else playCorrect();
    onDone(id);
    if (student) await submitAttempt({ studentName: student.name, classSection: student.classSection, activityId: id, activityTitle: title, activityType: "تقويم بنائي", score, total: shuffled.length, answers });
  };

  return (
    <div className="rounded-3xl border-2 border-sky-200 bg-sky-50/60 p-5">
      <p className="mb-1 flex items-center gap-2 font-black text-sky-950"><Sparkles className="size-5 text-sky-600" /> {title}</p>
      <p className="mb-4 text-sm text-slate-500">لا توجد أسطر فارغة! اضغط الكلمة المقترحة المناسبة لتعبئة كل فراغ.</p>
      <div className="space-y-4">
        {shuffled.map((it, i) => (
          <div key={i} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-lg font-bold leading-9 text-emerald-950">
              {it.before}{" "}
              <span className={`inline-block min-w-28 rounded-xl border-b-4 px-3 text-center ${checked ? (answers[i] === it.correct ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-rose-400 bg-rose-50 text-rose-700") : "border-sky-400 bg-sky-50 text-sky-900"}`}>
                {answers[i] || "……"}
              </span>{" "}{it.after}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {it.opts.map((o) => (
                <button key={o} disabled={checked} onClick={() => { setAnswers({ ...answers, [i]: o }); playPop(); }}
                  className={`rounded-full px-4 py-1.5 text-sm font-bold shadow-sm transition ${answers[i] === o ? "bg-sky-600 text-white" : "bg-sky-100 text-sky-900 hover:bg-sky-200"}`}>{o}</button>
              ))}
              {checked && answers[i] !== it.correct && <span className="text-sm font-bold text-emerald-700">الإجابة الصحيحة: {it.correct}</span>}
            </div>
          </div>
        ))}
      </div>
      {!checked ? <button onClick={check} disabled={Object.keys(answers).length < shuffled.length} className="mt-4 w-full rounded-2xl bg-sky-600 py-3 font-black text-white shadow disabled:opacity-40">تحقق من إجاباتي</button>
        : <ResultBanner score={score} total={shuffled.length} />}
    </div>
  );
}

/* ---------- لعبة المطابقة ---------- */
const MATCH_PAIRS = [
  { king: "الملك سعود", ach: "أول جامعة في المملكة (جامعة الملك سعود)" },
  { king: "الملك سعود", ach: "تحويل مديرية المعارف إلى وزارة المعارف" },
  { king: "الملك سعود", ach: "تأسيس الرئاسة العامة لتعليم البنات" },
  { king: "الملك فيصل", ach: "مشروع الري والصرف في الأحساء" },
  { king: "الملك فيصل", ach: "افتتاح ميناء جدة الإسلامي ومحطة التلفزيون" },
  { king: "الملك فيصل", ach: "الدعوة إلى التضامن الإسلامي" },
];

function MatchingGame({ onDone }: { onDone: (id: string) => void }) {
  const student = useStudentName();
  const rights = useMemo(() => shuffle(MATCH_PAIRS.map((p, i) => ({ ...p, idx: i }))), []);
  const [selected, setSelected] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [wrongPair, setWrongPair] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const done = matched.size === MATCH_PAIRS.length;

  useEffect(() => { if (done) playCelebrate(); }, [done]);

  const pickRight = async (rIdx: number, pairIdx: number) => {
    if (selected === null || matched.has(pairIdx)) return;
    if (selected === pairIdx) {
      const next = new Set(matched); next.add(pairIdx); setMatched(next); playCorrect(); setSelected(null);
      if (next.size === MATCH_PAIRS.length && student) {
        await submitAttempt({ studentName: student.name, classSection: student.classSection, activityId: "matching", activityTitle: "لعبة المطابقة: ملك وإنجاز", activityType: "نشاط", score: Math.max(1, 6 - Math.floor(mistakes / 2)), total: 6, answers: { mistakes } });
        onDone("matching");
      }
    } else {
      setWrongPair(rIdx); setMistakes((m) => m + 1); playWrong();
      setTimeout(() => setWrongPair(null), 600);
    }
  };

  return (
    <div className="rounded-3xl border-2 border-violet-200 bg-violet-50/60 p-5">
      <p className="font-black text-violet-950">🎯 لعبة المطابقة: صِل كل إنجاز بالملك صاحبِه (اضغط الإنجاز ثم اضغط الملك الصحيح — أو العكس)</p>
      <p className="mt-1 text-sm text-slate-500">الأخطاء حتى الآن: {mistakes} • أُنجز {matched.size} من {MATCH_PAIRS.length}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          {rights.map((r) => (
            <button key={r.idx} disabled={matched.has(r.idx)} onClick={() => { setSelected(r.idx); playClick(); }}
              className={`w-full rounded-2xl border-2 p-3 text-right font-bold transition ${matched.has(r.idx) ? "border-emerald-500 bg-emerald-100 text-emerald-800 line-through opacity-70" : wrongPair === r.idx ? "border-rose-500 bg-rose-100" : selected === r.idx ? "border-violet-600 bg-violet-600 text-white" : "border-white bg-white shadow hover:border-violet-300"}`}>
              {r.ach} {matched.has(r.idx) && <Check className="mr-1 inline size-4" />}
            </button>
          ))}
        </div>
        <div className="grid content-start gap-3">
          {["الملك سعود", "الملك فيصل"].map((k) => (
            <button key={k} onClick={() => { if (selected !== null) { const pair = MATCH_PAIRS[selected]; if (pair.king === k) void pickRight(-1, selected); else { setMistakes((m) => m + 1); playWrong(); } } }}
              className="flex items-center justify-center gap-2 rounded-3xl bg-violet-700 py-6 text-xl font-black text-white shadow transition hover:bg-violet-600">
              <Crown className="size-7 text-amber-300" /> {k} بن عبدالعزيز
            </button>
          ))}
          <p className="rounded-2xl bg-white p-3 text-center text-sm font-bold text-slate-500">اختر إنجازًا من القائمة ثم اضغط اسم الملك الذي حقّقه</p>
        </div>
      </div>
      {done && <ResultBanner score={6} total={6} />}
    </div>
  );
}

/* ---------- ترتيب الخط الزمني ---------- */
function TimelineGame({ onDone }: { onDone: (id: string) => void }) {
  const student = useStudentName();
  const shuffled = useMemo(() => shuffle(KINGS), []);
  const [order, setOrder] = useState<string[]>([]);
  const [shake, setShake] = useState<string | null>(null);
  const done = order.length === KINGS.length;

  const pick = async (id: string) => {
    const expected = KINGS[order.length].id;
    if (id === expected) {
      const next = [...order, id]; setOrder(next); playCorrect();
      if (next.length === KINGS.length) {
        playCelebrate(); onDone("timeline");
        if (student) await submitAttempt({ studentName: student.name, classSection: student.classSection, activityId: "timeline", activityTitle: "ترتيب الملوك على الخط الزمني", activityType: "نشاط", score: 6, total: 6, answers: { order: next } });
      }
    } else { setShake(id); playWrong(); setTimeout(() => setShake(null), 500); }
  };

  return (
    <div className="rounded-3xl border-2 border-teal-200 bg-teal-50/60 p-5">
      <p className="font-black text-teal-950">⏳ تحدّي الخط الزمني: اضغط الملوك بالترتيب الصحيح من الأقدم إلى الأحدث</p>
      <div className="mt-4 flex min-h-16 flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-inner">
        {order.length === 0 && <span className="text-slate-400">ابدأ باختيار أول ملك تولّى الحكم بعد الملك عبدالعزيز…</span>}
        {order.map((id, i) => { const k = KINGS.find((x) => x.id === id)!; return <span key={id} className="animate-pop rounded-full px-3 py-1.5 font-black text-white" style={{ background: k.color }}>{i + 1}. {k.shortName} ({k.periodLabel})</span>; })}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {shuffled.filter((k) => !order.includes(k.id)).map((k) => (
          <button key={k.id} onClick={() => pick(k.id)} style={shake === k.id ? { transform: "translateX(4px)", borderColor: "#f43f5e" } : {}}
            className="rounded-2xl border-2 border-white bg-white px-4 py-3 font-black text-emerald-950 shadow transition hover:-translate-y-0.5">
            <Crown className="ml-1 inline size-4" style={{ color: k.color }} /> {k.shortName}
          </button>
        ))}
      </div>
      {done && <ResultBanner score={6} total={6} />}
    </div>
  );
}

/* ---------- بطاقة الخروج ---------- */
function ExitTicket({ onDone }: { onDone: (id: string) => void }) {
  const student = useStudentName();
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const chips = ["أعجبني إنشاء أول جامعة لأن", "أعجبني مشروع الري والصرف لأن", "أعجبني دعم التضامن الإسلامي لأن", "تعلّمت أن مدة حكم الملكين", "أريد أن أعرف أكثر عن"];
  const send = async () => {
    if (!text.trim()) return;
    setSent(true); playCelebrate(); onDone("exit");
    if (student) await submitAttempt({ studentName: student.name, classSection: student.classSection, activityId: "exit", activityTitle: "بطاقة الخروج", activityType: "تقويم ختامي", score: 1, total: 1, answers: { text } });
  };
  return (
    <div className="rounded-3xl border-2 border-indigo-200 bg-indigo-50/60 p-5">
      <p className="font-black text-indigo-950">🎫 بطاقة الخروج: أكمل بجملة من عندك (اضغط بداية مقترحة ثم أكملها)</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {chips.map((c) => <button key={c} onClick={() => { setText(c + " "); playPop(); }} className="rounded-full bg-indigo-100 px-3 py-1.5 text-sm font-bold text-indigo-900 hover:bg-indigo-200">{c}…</button>)}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="اكتب هنا أهم ما تعلمته اليوم…"
        className="mt-3 w-full rounded-2xl border-2 border-indigo-100 bg-white p-3 font-bold outline-none focus:border-indigo-400" />
      {!sent ? <button onClick={send} disabled={!text.trim()} className="mt-3 flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 font-black text-white disabled:opacity-40"><Send className="size-4" /> إرسال بطاقة الخروج للمعلم</button>
        : <p className="animate-pop mt-3 rounded-2xl bg-emerald-100 p-3 text-center font-black text-emerald-900">وصلت بطاقتك إلى لوحة المعلم. أحسنت يا بطل! 🎉</p>}
    </div>
  );
}

interface KingData {
  name: string; born: string; bornPlace: string; bornYear: string; reign: string; reignYears: number;
  achievements: string[]; extra: string[]; abdication?: string; death: string;
}

/* ---------- قسم ملك ---------- */
function KingCard({ data, imgMain, imgCaption, gallery, sectionId }: {
  data: KingData; imgMain: string; imgCaption: string;
  gallery: { src: string; caption: string }[]; sectionId: string;
}) {
  const [learned, setLearned] = useState<Set<number>>(new Set());
  const readText = `${data.name}. مولده ونشأته: ${data.born} أبرز إنجازاته: ${data.achievements.join("، ")} ${"death" in data ? data.death : ""}`;
  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-emerald-900/5">
      <div className="relative h-56 sm:h-72">
        <Image src={imgMain} alt={imgCaption} fill className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/85 via-emerald-950/20 to-transparent" />
        <div className="absolute bottom-4 right-4 left-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-2xl font-black text-white sm:text-3xl">{data.name}</h3>
            <p className="mt-1 font-bold text-amber-300">تولّى الحكم في الفترة {data.reign} • مدة الحكم {data.reignYears} سنة</p>
          </div>
          <ReadButton text={readText} />
        </div>
        <span className="absolute left-4 top-4 rounded-full bg-black/45 px-3 py-1 text-xs font-bold text-white backdrop-blur">{imgCaption}</span>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-3">
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#f7f4ec] p-4">
            <p className="flex items-center gap-2 font-black text-emerald-900"><GraduationCap className="size-5" /> مولده ونشأته</p>
            <p className="mt-2 leading-8 text-slate-700">{data.born}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white p-2 shadow-sm"><p className="text-xs text-slate-400">مكان الميلاد</p><p className="font-black text-emerald-800">{data.bornPlace}</p></div>
              <div className="rounded-xl bg-white p-2 shadow-sm"><p className="text-xs text-slate-400">سنة الميلاد</p><p className="font-black text-emerald-800">{data.bornYear}</p></div>
            </div>
          </div>
          <div className="rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50 p-4">
            <p className="font-black text-violet-900">📖 للاطّلاع: مهام تولّاها قبل الحكم</p>
            <ul className="mt-2 list-inside list-disc space-y-1.5 leading-7 text-violet-900/80">{data.extra.map((e, i) => <li key={i}>{e}</li>)}</ul>
          </div>
          <TeacherNotes section={sectionId} />
        </div>
        <div className="lg:col-span-2">
          <p className="flex items-center gap-2 font-black text-emerald-900"><Star className="size-5 text-amber-500" /> أبرز إنجازاته <span className="text-sm font-bold text-slate-400">(اضغط كل إنجاز عند فهمه لتتبع تقدمك)</span></p>
          <div className="mt-3 space-y-2.5">
            {data.achievements.map((a, i) => {
              const on = learned.has(i);
              return (
                <button key={i} onClick={() => { const n = new Set(learned); if (on) n.delete(i); else { n.add(i); playCorrect(); } setLearned(n); }}
                  className={`flex w-full items-start gap-3 rounded-2xl border-2 p-3.5 text-right leading-7 transition ${on ? "border-emerald-500 bg-emerald-50" : "border-slate-100 bg-white hover:border-emerald-200"}`}>
                  <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${on ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-500"}`}>{on ? <Check className="size-4" /> : i + 1}</span>
                  <span className={on ? "font-bold text-emerald-950" : "text-slate-700"}>{a}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${(learned.size / data.achievements.length) * 100}%` }} /></div>
          <p className="mt-1 text-sm font-bold text-slate-500">فهمت {learned.size} من {data.achievements.length} إنجازات</p>
          {"abdication" in data && data.abdication && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-amber-50 p-4"><p className="font-black text-amber-900">تنازله عن الحكم</p><p className="mt-1 leading-7 text-amber-900/80">{data.abdication}</p></div>
              <div className="rounded-2xl bg-slate-50 p-4"><p className="font-black text-slate-800">وفاته</p><p className="mt-1 leading-7 text-slate-600">{data.death}</p></div>
            </div>
          )}
          {!("abdication" in data && data.abdication) && (
            <div className="mt-4 rounded-2xl bg-slate-50 p-4"><p className="font-black text-slate-800">وفاته</p><p className="mt-1 leading-7 text-slate-600">{data.death}</p></div>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {gallery.map((g) => (
              <figure key={g.src} className="overflow-hidden rounded-2xl shadow">
                <div className="relative h-32"><Image src={g.src} alt={g.caption} fill className="object-cover" /></div>
                <figcaption className="bg-emerald-950 px-2 py-1.5 text-center text-xs font-bold text-white">{g.caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- الصفحة ---------- */
export default function LessonPage() {
  const student = useStudentName();
  const [done, setDone] = useState<Set<string>>(new Set());
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizChecked, setQuizChecked] = useState(false);
  const quizShuffled = useMemo(() => FINAL_QUIZ.map((q) => ({ ...q, opts: shuffle(q.options) })), []);
  const quizScore = quizShuffled.reduce((s, q, i) => s + (quizAnswers[i] === q.correct ? 1 : 0), 0);
  const quizRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { const raw = window.localStorage.getItem("kings-done"); if (raw) setDone(new Set(JSON.parse(raw))); } catch {}
    const load = async () => syncSoundFromControls(await fetchControls());
    load(); const t = setInterval(load, 12000); return () => clearInterval(t);
  }, []);

  const markDone = (id: string) => setDone((prev) => { const n = new Set(prev); n.add(id); window.localStorage.setItem("kings-done", JSON.stringify([...n])); return n; });

  const submitQuiz = async () => {
    setQuizChecked(true); markDone("final-quiz");
    if (quizScore >= 8) playCelebrate(); else if (quizScore >= 5) playCorrect(); else playWrong();
    if (student) await submitAttempt({ studentName: student.name, classSection: student.classSection, activityId: "final-quiz", activityTitle: "التقويم الختامي (١٠ أسئلة)", activityType: "تقويم ختامي", score: quizScore, total: 10, answers: quizAnswers });
    quizRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const pct = Math.round((done.size / ACTIVITY_IDS.length) * 100);

  const navItems = [
    { id: "intro", label: "التهيئة" }, { id: "saud", label: "الملك سعود" }, { id: "act1", label: "نشاط ١" },
    { id: "faisal", label: "الملك فيصل" }, { id: "act2", label: "نشاط ٢" }, { id: "games", label: "ألعاب التعلم" },
    { id: "quiz", label: "التقويم الختامي" }, { id: "exit-ticket", label: "بطاقة الخروج" },
  ];

  return (
    <div className="pattern-bg">
      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-4">
        <div className="rounded-3xl bg-emerald-950 p-5 text-white shadow-lg sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-black sm:text-3xl"><BookOpen className="size-8 text-amber-400" /> الدرس التفاعلي: الملك سعود – الملك فيصل</h1>
              <p className="mt-1 text-emerald-100/80">{student ? `أهلًا ${student.name} • ${student.classSection} — تقدمك يُحفظ تلقائيًا في لوحة المعلم` : "سجّل اسمك وشعبتك من أعلى الصفحة ليصل تقدمك إلى معلمك"}</p>
            </div>
            <div className="min-w-56 flex-1 sm:max-w-xs">
              <div className="flex justify-between text-sm font-black"><span>تقدمي في الدرس</span><span>{pct}٪</span></div>
              <div className="mt-1.5 h-4 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-l from-amber-400 to-emerald-400 transition-all duration-500" style={{ width: `${pct}%` }} /></div>
              <p className="mt-1 text-xs text-emerald-200">أكملت {done.size} من {ACTIVITY_IDS.length} أنشطة وتقويمات</p>
            </div>
          </div>
          <nav className="mt-5 flex flex-wrap gap-2">
            {navItems.map((n) => (
              <a key={n.id} href={`#${n.id}`} onClick={playClick} className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-bold ring-1 ring-white/25 transition hover:bg-white/25">{n.label}</a>
            ))}
          </nav>
        </div>

        {/* التهيئة */}
        <section id="intro" className="mt-8 scroll-mt-32">
          <SectionTitle icon={Lightbulb} title="أولًا: التهيئة والتفكير" sub="استراتيجية KWL وفكّر – زاوج – شارك" color="bg-amber-500" />
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="relative min-h-72 overflow-hidden rounded-3xl shadow-lg">
              <Image src="/images/masmak.jpg" alt="قصر المصمك" fill className="object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-5 pt-16">
                <p className="font-black text-white">قصر المصمك بالرياض: من هنا بدأت ملحمة التوحيد عام ١٣١٩هـ — وهو العام نفسه الذي وُلد فيه الملك سعود!</p>
              </div>
            </div>
            <div className="rounded-3xl bg-white p-5 shadow">
              <p className="font-black text-emerald-950">🤔 فكّر ثم ناقش زميلك:</p>
              <p className="mt-2 leading-8 text-slate-600">بعد وفاة المؤسس الملك عبدالعزيز – رحمه الله – تولّى أبناؤه الحكم من بعده، فحملوا المسؤولية وواصلوا مسيرة العطاء والتقدم التي بدأها، مستنيرين بمنهج الشريعة الإسلامية، وملتزمين بقيمها ومبادئها، وتعزيز الوحدة الوطنية، والحفاظ على أمن البلاد واستقرارها ورخاء مواطنيها.</p>
              <div className="mt-3"><ReadButton text="بعد وفاة المؤسس الملك عبدالعزيز تولى أبناؤه الحكم من بعده، فحملوا المسؤولية وواصلوا مسيرة العطاء والتقدم التي بدأها الملك المؤسس، مستنيرين بمنهج الشريعة الإسلامية، وملتزمين بقيمها ومبادئها، وتعزيز الوحدة الوطنية، والحفاظ على أمن البلاد واستقرارها ورخاء مواطنيها." /></div>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {[["أعرف", "أسماء بعض ملوك المملكة"], ["أريد أن أعرف", "إنجازات الملك سعود والملك فيصل"], ["تعلّمت", "ستكتبها في بطاقة الخروج"]].map(([h, b]) => (
                  <div key={h} className="rounded-2xl bg-[#f7f4ec] p-3 text-center"><p className="font-black text-emerald-800">{h}</p><p className="mt-1 text-sm text-slate-500">{b}</p></div>
                ))}
              </div>
              <div className="mt-4"><TeacherNotes section="intro" /></div>
            </div>
          </div>
        </section>

        {/* الملك سعود */}
        <section id="saud" className="mt-10 scroll-mt-32">
          <SectionTitle icon={Crown} title="ثانيًا: الملك سعود بن عبدالعزيز" sub="نهضة التعليم وتأسيس الوزارات وتوسعة الحرمين" />
          <KingCard sectionId="saud" data={SAUD} imgMain="https://images.pexels.com/photos/16420473/pexels-photo-16420473.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200" imgCaption="ثمرة نهضة التعليم: الجامعات والمكتبات"
            gallery={[
              { src: "https://images.pexels.com/photos/35332382/pexels-photo-35332382.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200", caption: "توسعة المسجد الحرام بمكة المكرمة" },
              { src: "https://images.pexels.com/photos/38498727/pexels-photo-38498727.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200", caption: "توسعة المسجد النبوي بالمدينة المنورة" },
              { src: "https://images.pexels.com/photos/38096888/pexels-photo-38096888.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200", caption: "الرياض اليوم: عاصمة النهضة والجامعات" },
            ]} />
        </section>

        <section id="act1" className="mt-8 scroll-mt-32 space-y-5">
          <TeacherNotes section="activity1" />
          <ChoiceActivity id="activity1" title="نشاط (١) من الكتاب: الملك سعود" onDone={markDone} questions={[
            { q: "تزامن مولد الملك سعود بن عبدالعزيز (١٣١٩هـ) مع حدث تاريخي وطني مهم، فما هو؟", options: ["استرداد الرياض وبداية توحيد البلاد", "إعلان توحيد المملكة عام ١٣٥١هـ", "اكتشاف النفط", "افتتاح جامعة الملك سعود"], correct: "استرداد الرياض وبداية توحيد البلاد", explain: "وُلد الملك سعود عام ١٣١٩هـ وهو العام الذي استرد فيه والده الملك عبدالعزيز الرياض وبدأ توحيد البلاد." },
            { q: "اختر الجملة التي تصف شخصية الملك سعود بما يتوافق مع إنجازاته:", options: ["كان قائدًا محبًّا للعلم، فنشر التعليم وأنشأ أول جامعة ووسّع الحرمين الشريفين", "كان قائدًا اهتم بالتجارة البحرية فقط", "كان قائدًا لم يهتم بالتعليم", "كان قائدًا عاش خارج البلاد طوال حياته"], correct: "كان قائدًا محبًّا للعلم، فنشر التعليم وأنشأ أول جامعة ووسّع الحرمين الشريفين", explain: "إنجازاته في التعليم والحرمين تدل على حبه للعلم وخدمة الإسلام." },
          ]} />
          <FillBlanks id="fill-saud" title="أكمل الفراغات: الملك سعود بن عبدالعزيز" onDone={markDone} items={[
            { before: "وُلد الملك سعود بن عبدالعزيز في", after: "عام ١٣١٩هـ.", options: ["الكويت", "الرياض", "جدة"], correct: "الكويت" },
            { before: "حُوّلت مديرية المعارف إلى", after: "عام ١٣٧٣هـ.", options: ["وزارة المعارف", "وزارة الصحة", "وزارة التجارة"], correct: "وزارة المعارف" },
            { before: "أول جامعة في المملكة هي جامعة الملك سعود في مدينة", after: ".", options: ["الرياض", "المدينة المنورة", "جدة"], correct: "الرياض" },
            { before: "تنازل الملك سعود عن الحكم عام ١٣٨٤هـ وتولّى الحكم بعده الملك", after: ".", options: ["فيصل بن عبدالعزيز", "خالد بن عبدالعزيز", "فهد بن عبدالعزيز"], correct: "فيصل بن عبدالعزيز" },
          ]} />
        </section>

        {/* الملك فيصل */}
        <section id="faisal" className="mt-10 scroll-mt-32">
          <SectionTitle icon={Crown} title="ثالثًا: الملك فيصل بن عبدالعزيز" sub="نهضة زراعية وتضامن إسلامي وخدمة للحرمين" color="bg-amber-600" />
          <KingCard sectionId="faisal" data={FAISAL} imgMain="/images/irrigation.jpg" imgCaption="مشروع الري والصرف بالأحساء — من إنجازات الملك فيصل"
            gallery={[
              { src: "/images/irrigation.jpg", caption: "قنوات الري في واحة الأحساء" },
              { src: "https://images.pexels.com/photos/37601393/pexels-photo-37601393.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200", caption: "ميناء جدة الإسلامي على البحر الأحمر" },
              { src: "https://images.pexels.com/photos/37985192/pexels-photo-37985192.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200", caption: "نخيل الأحساء: ثمرة تطوير الزراعة" },
            ]} />
        </section>

        <section id="act2" className="mt-8 scroll-mt-32 space-y-5">
          <TeacherNotes section="activity2" />
          <div className="rounded-3xl border-2 border-amber-200 bg-amber-50 p-4 text-center font-bold text-amber-900">
            🧮 مهارة حسابية: مدة حكم الملك فيصل = سنة الوفاة ١٣٩٥هـ − سنة تولي الحكم ١٣٨٤هـ = ؟ جرّب الحساب بنفسك ثم اختر الإجابة في النشاط!
          </div>
          <ChoiceActivity id="activity2" title="نشاط (٢) من الكتاب: الملك فيصل" onDone={markDone} questions={[
            { q: "كم سنة دام حكم الملك فيصل بن عبدالعزيز؟ (١٣٩٥ − ١٣٨٤)", options: ["١١ سنة", "٢١ سنة", "٩ سنوات", "١٥ سنة"], correct: "١١ سنة", explain: "١٣٩٥ − ١٣٨٤ = ١١ سنة من العطاء والإنجاز." },
            { q: "اختر الجملة التي تصف شخصية الملك فيصل بما يتوافق مع إنجازاته:", options: ["كان قائدًا حكيمًا خدم الإسلام ودعا إلى التضامن الإسلامي وطوّر الزراعة والتعليم", "كان قائدًا اهتم بالمباني فقط", "كان قائدًا لم يخرج من الرياض أبدًا", "كان قائدًا تجاهل قضايا المسلمين"], correct: "كان قائدًا حكيمًا خدم الإسلام ودعا إلى التضامن الإسلامي وطوّر الزراعة والتعليم", explain: "جمع الملك فيصل بين خدمة الحرمين ونصرة قضايا المسلمين وتنمية الزراعة والتعليم." },
          ]} />
          <FillBlanks id="fill-faisal" title="أكمل الفراغات: الملك فيصل بن عبدالعزيز" onDone={markDone} items={[
            { before: "وُلد الملك فيصل بن عبدالعزيز في مدينة", after: "عام ١٣٢٤هـ.", options: ["الرياض", "الكويت", "الأحساء"], correct: "الرياض" },
            { before: "أنشأ الملك فيصل مشروع الري والصرف في", after: ".", options: ["الأحساء", "جدة", "حائل"], correct: "الأحساء" },
            { before: "افتتح الملك فيصل محطة التلفزيون في مدينة", after: ".", options: ["الرياض", "الدمام", "مكة المكرمة"], correct: "الرياض" },
            { before: "استُشهد الملك فيصل عام ١٣٩٥هـ وتولّى الحكم بعده الأمير", after: "بن عبدالعزيز.", options: ["خالد", "فهد", "عبدالله"], correct: "خالد" },
          ]} />
        </section>

        {/* ألعاب */}
        <section id="games" className="mt-10 scroll-mt-32">
          <SectionTitle icon={Trophy} title="رابعًا: ألعاب التعلم النشط" sub="طابِق ورتّب لتثبيت ما تعلمته" color="bg-violet-600" />
          <div className="space-y-5">
            <MatchingGame onDone={markDone} />
            <TimelineGame onDone={markDone} />
          </div>
          <div className="mt-5"><TeacherNotes section="games" /></div>
        </section>

        {/* التقويم الختامي */}
        <section id="quiz" ref={quizRef} className="mt-10 scroll-mt-32">
          <SectionTitle icon={Flag} title="خامسًا: التقويم الختامي" sub="١٠ أسئلة بإجابات مخلوطة — ركّز واختر الأفضل" color="bg-rose-600" />
          <div className="rounded-3xl border-2 border-rose-200 bg-white p-5 shadow">
            <div className="space-y-5">
              {quizShuffled.map((q, i) => (
                <div key={q.id} className="rounded-2xl bg-[#fbfaf7] p-4">
                  <p className="font-extrabold leading-7 text-emerald-950">{i + 1}. {q.question}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.opts.map((o) => {
                      const selected = quizAnswers[i] === o;
                      const right = quizChecked && o === q.correct;
                      const wrongPick = quizChecked && selected && o !== q.correct;
                      return (
                        <button key={o} disabled={quizChecked} onClick={() => { setQuizAnswers({ ...quizAnswers, [i]: o }); playPop(); }}
                          className={`rounded-2xl border-2 p-3 text-right font-bold transition ${right ? "border-emerald-600 bg-emerald-600 text-white" : wrongPick ? "border-rose-500 bg-rose-500 text-white" : selected ? "border-rose-400 bg-rose-50" : "border-slate-200 bg-white hover:border-rose-300"}`}>
                          {o} {right && <Check className="mr-1 inline size-4" />}{wrongPick && <X className="mr-1 inline size-4" />}
                        </button>
                      );
                    })}
                  </div>
                  {quizChecked && <p className="mt-2 rounded-xl bg-emerald-50 p-2.5 text-sm leading-6 text-emerald-900">💡 {q.explain}</p>}
                </div>
              ))}
            </div>
            {!quizChecked ? (
              <button onClick={submitQuiz} disabled={Object.keys(quizAnswers).length < 10} className="mt-5 w-full rounded-2xl bg-rose-600 py-3.5 font-black text-white shadow disabled:opacity-40">
                إنهاء التقويم وعرض النتيجة ({Object.keys(quizAnswers).length}/١٠)
              </button>
            ) : (<>
              <ResultBanner score={quizScore} total={10} />
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/competition" onClick={playClick} className="flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 font-black text-white shadow"><Trophy className="size-5" /> تحدَّ زملاءك في المسابقة الحية الآن</Link>
                <button onClick={() => { setQuizAnswers({}); setQuizChecked(false); }} className="flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-black text-rose-700 shadow"><RotateCcw className="size-4" /> إعادة التقويم</button>
              </div>
            </>)}
            <Confetti show={quizChecked && quizScore >= 8} />
          </div>
          <div className="mt-5"><TeacherNotes section="quiz" /></div>
        </section>

        <section id="exit-ticket" className="mt-10 scroll-mt-32 pb-4">
          <SectionTitle icon={HeartHandshake} title="أخيرًا: بطاقة الخروج وملخص الدرس" sub="ماذا تعلمت اليوم؟" color="bg-indigo-600" />
          <div className="mb-5 grid gap-3 md:grid-cols-2">
            <div className="rounded-3xl bg-emerald-950 p-5 text-white">
              <p className="flex items-center gap-2 font-black text-amber-300"><Landmark className="size-5" /> ملخص الملك سعود (١٣٧٣–١٣٨٤هـ)</p>
              <ul className="mt-2 list-inside list-disc space-y-1 leading-7 text-emerald-50/90"><li>وُلد بالكويت ١٣١٩هـ • وزارة المعارف ١٣٧٣هـ</li><li>أول جامعة: جامعة الملك سعود • توسعة الحرمين</li><li>وزارات جديدة وتعليم البنات • توفي ١٣٨٨هـ</li></ul>
            </div>
            <div className="rounded-3xl bg-amber-500 p-5 text-amber-950">
              <p className="flex items-center gap-2 font-black"><Landmark className="size-5" /> ملخص الملك فيصل (١٣٨٤–١٣٩٥هـ)</p>
              <ul className="mt-2 list-inside list-disc space-y-1 leading-7"><li>وُلد بالرياض ١٣٢٤هـ • حكم ١١ سنة</li><li>ري وزراعة الأحساء • ميناء جدة الإسلامي والتلفزيون</li><li>التضامن الإسلامي وفلسطين • استُشهد ١٣٩٥هـ</li></ul>
            </div>
          </div>
          <ExitTicket onDone={markDone} />
          <p className="mt-5 flex items-center justify-center gap-2 text-center font-black text-emerald-900">أحسنت إكمال الدرس! <ChevronDown className="size-4 animate-bounce" /> تابع تقدمك عند معلمك وشارك في المسابقة</p>
        </section>
      </div>
    </div>
  );
}
