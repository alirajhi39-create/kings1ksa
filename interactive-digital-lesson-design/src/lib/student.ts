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

export function getStudent(): StudentIdentity | null {
  if (typeof window === "undefined") return null;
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
        return { name: parsed.name, classSection: parsed.classSection };
      }
    }
  } catch {}
  return null;
}

export function saveStudent(s: StudentIdentity) {
  const clean: StudentIdentity = { name: s.name, classSection: s.classSection };
  window.localStorage.setItem(KEY, JSON.stringify(clean));
  const value = encodeURIComponent(JSON.stringify(clean));
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `${STUDENT_COOKIE}=${value}; expires=${expires}; path=/; SameSite=Lax`;
  window.dispatchEvent(new Event("student-changed"));
}

export function logoutStudent() {
  window.localStorage.removeItem(KEY);
  window.localStorage.removeItem("kings-done");
  document.cookie = `${STUDENT_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  window.dispatchEvent(new Event("student-changed"));
}

export async function submitAttempt(payload: {
  studentName: string;
  classSection: string;
  activityId: string;
  activityTitle: string;
  activityType: string;
  score: number;
  total: number;
  answers?: unknown;
}) {
  try {
    await fetch("/api/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // يعمل الدرس حتى بدون اتصال لحظي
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
  window.localStorage.setItem("kings-sound", c.soundEnabled ? "on" : "off");
  window.dispatchEvent(new Event("sound-changed"));
}

export function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleString("ar-SA", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}
