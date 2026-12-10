import { sql } from "drizzle-orm";
import { db } from "./index";

/**
 * إنشاء تلقائي للجداول والأعمدة عند أول طلب — يجعل ربط Neon/Vercel فوريًا:
 * يكفي ضبط DATABASE_URL وستظهر الجداول دون أي خطوات يدوية.
 */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS students (
    id serial PRIMARY KEY, student_name text NOT NULL, class_section text NOT NULL,
    student_code text NOT NULL DEFAULT '',
    current_activity text NOT NULL DEFAULT 'متصل في الدرس',
    device_info text NOT NULL DEFAULT 'متصفح ويب',
    last_login_at timestamp NOT NULL DEFAULT now(),
    created_at timestamp NOT NULL DEFAULT now())`,
  `ALTER TABLE students ADD COLUMN IF NOT EXISTS current_activity text NOT NULL DEFAULT 'متصل في الدرس'`,
  `ALTER TABLE students ADD COLUMN IF NOT EXISTS device_info text NOT NULL DEFAULT 'متصفح ويب'`,
  `CREATE TABLE IF NOT EXISTS attempts (
    id serial PRIMARY KEY, student_name text NOT NULL, class_section text NOT NULL,
    activity_id text NOT NULL, activity_title text NOT NULL, activity_type text NOT NULL,
    score integer NOT NULL DEFAULT 0, total integer NOT NULL DEFAULT 0,
    answers jsonb, created_at timestamp NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS competition_entries (
    id serial PRIMARY KEY, session_id text NOT NULL DEFAULT 'default',
    student_name text NOT NULL, class_section text NOT NULL,
    score integer NOT NULL DEFAULT 0, correct integer NOT NULL DEFAULT 0,
    total integer NOT NULL DEFAULT 0, duration_sec integer NOT NULL DEFAULT 0,
    created_at timestamp NOT NULL DEFAULT now())`,
  `ALTER TABLE competition_entries ADD COLUMN IF NOT EXISTS session_id text NOT NULL DEFAULT 'default'`,
  `CREATE TABLE IF NOT EXISTS voice_notes (
    id serial PRIMARY KEY, title text NOT NULL, body text NOT NULL DEFAULT '',
    target_section text NOT NULL DEFAULT 'intro', audio_data text,
    is_published boolean NOT NULL DEFAULT true, created_at timestamp NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS lesson_controls (
    id integer PRIMARY KEY DEFAULT 1, sound_enabled boolean NOT NULL DEFAULT true,
    competition_open boolean NOT NULL DEFAULT false,
    competition_status text NOT NULL DEFAULT 'closed',
    competition_session text NOT NULL DEFAULT 'default',
    competition_title text NOT NULL DEFAULT 'مسابقة ملوك المملكة',
    competition_time_per_q integer NOT NULL DEFAULT 20,
    competition_allowed_class text NOT NULL DEFAULT 'الكل',
    competition_mode text NOT NULL DEFAULT 'self',
    competition_question_index integer NOT NULL DEFAULT 0,
    competition_allow_retake boolean NOT NULL DEFAULT true,
    active_class_section text NOT NULL DEFAULT 'الكل',
    announcement text NOT NULL DEFAULT '', board_section text NOT NULL DEFAULT 'intro',
    slide_voice_auto_play boolean NOT NULL DEFAULT true,
    slide_voice_show_bar boolean NOT NULL DEFAULT true,
    voice_command text NOT NULL DEFAULT 'idle',
    voice_command_section text NOT NULL DEFAULT 'intro',
    voice_command_at text NOT NULL DEFAULT '',
    updated_at timestamp NOT NULL DEFAULT now())`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS competition_status text NOT NULL DEFAULT 'closed'`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS competition_session text NOT NULL DEFAULT 'default'`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS competition_title text NOT NULL DEFAULT 'مسابقة ملوك المملكة'`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS competition_time_per_q integer NOT NULL DEFAULT 20`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS competition_allowed_class text NOT NULL DEFAULT 'الكل'`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS competition_mode text NOT NULL DEFAULT 'self'`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS competition_question_index integer NOT NULL DEFAULT 0`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS competition_allow_retake boolean NOT NULL DEFAULT true`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS active_class_section text NOT NULL DEFAULT 'الكل'`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS slide_voice_auto_play boolean NOT NULL DEFAULT true`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS slide_voice_show_bar boolean NOT NULL DEFAULT true`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS slide_scripts jsonb`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS voice_command text NOT NULL DEFAULT 'idle'`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS voice_command_section text NOT NULL DEFAULT 'intro'`,
  `ALTER TABLE lesson_controls ADD COLUMN IF NOT EXISTS voice_command_at text NOT NULL DEFAULT ''`,
];

let ensured: Promise<void> | null = null;

export function ensureDb(): Promise<void> {
  if (!ensured) {
    ensured = (async () => {
      for (const stmt of STATEMENTS) await db.execute(sql.raw(stmt));
    })().catch((e) => {
      ensured = null;
      throw e;
    });
  }
  return ensured;
}
