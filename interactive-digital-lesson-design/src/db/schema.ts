import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

/** محاولات الطلاب في الأنشطة والتقويمات داخل الدرس */
export const attempts = pgTable("attempts", {
  id: serial("id").primaryKey(),
  studentName: text("student_name").notNull(),
  classSection: text("class_section").notNull(), // سادس أ | سادس ب
  activityId: text("activity_id").notNull(),
  activityTitle: text("activity_title").notNull(),
  activityType: text("activity_type").notNull(), // نشاط | تقويم بنائي | تقويم ختامي | مطابقة | خط زمني
  score: integer("score").notNull().default(0),
  total: integer("total").notNull().default(0),
  answers: jsonb("answers"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** الطلاب المسجلون عبر بوابة الدخول أو المتصلون من أي جهاز */
export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  studentName: text("student_name").notNull(),
  classSection: text("class_section").notNull(),
  studentCode: text("student_code").notNull().default(""),
  currentActivity: text("current_activity").notNull().default("متصل في الدرس"),
  deviceInfo: text("device_info").notNull().default("متصفح ويب"),
  lastLoginAt: timestamp("last_login_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** نتائج المسابقة الحية على أجهزة الطلاب (كل جولة لها معرّف خاص من المعلم) */
export const competitionEntries = pgTable("competition_entries", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull().default("default"),
  studentName: text("student_name").notNull(),
  classSection: text("class_section").notNull(),
  score: integer("score").notNull().default(0),
  correct: integer("correct").notNull().default(0),
  total: integer("total").notNull().default(0),
  durationSec: integer("duration_sec").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** تعليقات المعلم الصوتية / النصية المرتبطة بشرائح الدرس */
export const voiceNotes = pgTable("voice_notes", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  targetSection: text("target_section").notNull().default("intro"),
  audioData: text("audio_data"), // تسجيل صوتي بصيغة base64 (اختياري)
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** إعدادات تحكم المعلم العامة (صف واحد id=1) */
export const lessonControls = pgTable("lesson_controls", {
  id: integer("id").primaryKey().default(1),
  soundEnabled: boolean("sound_enabled").notNull().default(true),
  competitionOpen: boolean("competition_open").notNull().default(false),
  competitionStatus: text("competition_status").notNull().default("closed"), // closed | live | paused | ended
  competitionSession: text("competition_session").notNull().default("default"),
  competitionTitle: text("competition_title").notNull().default("مسابقة ملوك المملكة"),
  competitionTimePerQ: integer("competition_time_per_q").notNull().default(20),
  competitionAllowedClass: text("competition_allowed_class").notNull().default("الكل"), // الكل | سادس أ | سادس ب
  competitionMode: text("competition_mode").notNull().default("self"), // self | teacher
  competitionQuestionIndex: integer("competition_question_index").notNull().default(0),
  competitionAllowRetake: boolean("competition_allow_retake").notNull().default(true),
  activeClassSection: text("active_class_section").notNull().default("الكل"), // الكل | سادس أ | سادس ب
  announcement: text("announcement").notNull().default(""),
  boardSection: text("board_section").notNull().default("intro"),
  slideVoiceAutoPlay: boolean("slide_voice_auto_play").notNull().default(true),
  slideVoiceShowBar: boolean("slide_voice_show_bar").notNull().default(true),
  slideScripts: jsonb("slide_scripts"), // تعديلات المعلم على التعليق الصوتي الأساسي لجميع الشرائح
  voiceCommand: text("voice_command").notNull().default("idle"), // idle | play | stop
  voiceCommandSection: text("voice_command_section").notNull().default("intro"),
  voiceCommandAt: text("voice_command_at").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
