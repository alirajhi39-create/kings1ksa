export interface StudentIdentity {
  name: string;
  classSection: string;
}

const KEY = "kings-student";
export const STUDENT_COOKIE = "kings_student";
export const TEACHER_PASSWORD = "139613";
export const TEACHER_AUTH_KEY = "kings-teacher-unlocked";

export function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .trim();
}

export function detectDeviceLabel(): string {
  if (typeof window === "undefined") return "متصفح ويب";
  const ua = window.navigator.userAgent || "";
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1)) {
    return "جهاز لوحي 📟";
  }
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) {
    return "جوال 📱";
  }
  return "حاسب 💻";
}

export function getStudent(): StudentIdentity | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const qName = params.get("student")?.trim();
    const qClass = params.get("class")?.trim();
    if (qName && qClass) {
      const fromUrl = { name: qName, classSection: qClass };
      window.localStorage.setItem(KEY, JSON.stringify(fromUrl));
      return fromUrl;
    }
  } catch {}
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { name?: string; classSection?: string };
      if (parsed?.name && parsed?.classSection) {
        return { name: parsed.name, classSection: parsed.classSection };
      }
    }
  } catch {}
  try {
    const m = document.cookie.match(new RegExp(`${STUDENT_COOKIE}=([^;]+)`));
    if (m) {
      const parsed = JSON.parse(decodeURIComponent(m[1])) as { name?: string; classSection?: string };
      if (parsed?.name && parsed?.classSection) {
        const clean = { name: parsed.name, classSection: parsed.classSection };
        window.localStorage.setItem(KEY, JSON.stringify(clean));
        return clean;
      }
    }
  } catch {}
  return null;
}

export function saveStudent(s: StudentIdentity, currentActivity = "دخل الدرس التفاعلي") {
  const clean: StudentIdentity = { name: s.name.trim(), classSection: s.classSection.trim() };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(clean));
  } catch {}
  try {
    const value = encodeURIComponent(JSON.stringify(clean));
    const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = `${STUDENT_COOKIE}=${value}; expires=${expires}; path=/; SameSite=Lax`;
  } catch {}
  window.dispatchEvent(new Event("student-changed"));
  void connectStudentToLesson(clean, currentActivity);
}

/**
 * ربط فوري ومباشر للطالب عند دخوله للدرس:
 * يسجل حضوره وجهازه في جدول الطلاب + يسجل محطة دخول الدرس والتهيئة في جدول التقدم
 * ليظهر فورًا في لوحة المعلم بنسبة تقدم وحالة اتصال حية.
 */
export async function connectStudentToLesson(
  student?: StudentIdentity | null,
  activityLabel = "متصل الآن في الدرس التفاعلي"
) {
  const s = student || getStudent();
  if (!s?.name) return;
  const deviceInfo = detectDeviceLabel();
  try {
    await Promise.all([
      fetch("/api/students/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: s.name,
          classSection: s.classSection,
          currentActivity: activityLabel,
          deviceInfo,
        }),
      }),
      fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: s.name,
          classSection: s.classSection,
          activityId: "intro-entry",
          activityTitle: "دخول الدرس والتهيئة",
          activityType: "تهيئة",
          score: 1,
          total: 1,
          deviceInfo,
        }),
      }),
    ]);
    window.dispatchEvent(new CustomEvent("attempt-submitted", { detail: "intro-entry" }));
  } catch {}
}

export function logoutStudent() {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem("kings-done");
  } catch {}
  try {
    document.cookie = `${STUDENT_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  } catch {}
  window.dispatchEvent(new Event("student-changed"));
}

export async function sendStudentHeartbeat(
  currentActivity: string,
  override?: StudentIdentity | null
) {
  try {
    const s = override || getStudent();
    if (!s?.name) return;
    await fetch("/api/students/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentName: s.name,
        classSection: s.classSection,
        currentActivity,
        deviceInfo: detectDeviceLabel(),
      }),
    });
  } catch {}
}

export async function submitAttempt(payload: {
  studentName?: string;
  classSection?: string;
  activityId: string;
  activityTitle: string;
  activityType: string;
  score: number;
  total: number;
  answers?: unknown;
}) {
  try {
    const current = getStudent();
    const studentName = (payload.studentName || current?.name || "").trim();
    const classSection = (payload.classSection || current?.classSection || "سادس أ").trim();
    if (!studentName) return null;

    const r = await fetch("/api/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        studentName,
        classSection,
        deviceInfo: detectDeviceLabel(),
      }),
    });
    if (r.ok) {
      window.dispatchEvent(new CustomEvent("attempt-submitted", { detail: payload.activityId }));
      return await r.json();
    }
    return null;
  } catch {
    return null;
  }
}

export interface Controls {
  soundEnabled: boolean;
  competitionOpen: boolean;
  competitionStatus: "closed" | "live" | "paused" | "ended";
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

export async function fetchControls(): Promise<Controls | null> {
  try {
    const r = await fetch("/api/controls", { cache: "no-store" });
    if (!r.ok) return null;
    return (await r.json()) as Controls;
  } catch {
    return null;
  }
}

/** يزامن إعداد الصوت القادم من لوحة المعلم مع هذا الجهاز */
export function syncSoundFromControls(c: Controls | null) {
  if (!c || typeof window === "undefined") return;
  try {
    window.localStorage.setItem("kings-sound", c.soundEnabled ? "on" : "off");
  } catch {}
  window.dispatchEvent(new Event("sound-changed"));
}

export function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleString("ar-SA", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}

export function isOnlineRecently(iso: string, thresholdMinutes = 5): boolean {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    return diff >= 0 && diff <= thresholdMinutes * 60 * 1000;
  } catch {
    return false;
  }
}
