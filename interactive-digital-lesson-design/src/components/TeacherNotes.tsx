"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircleHeart, Play, Square, Volume2 } from "lucide-react";
import { speakArabic, stopSpeaking } from "@/lib/sounds";
import { SLIDE_VOICE_SCRIPTS } from "@/lib/lesson-data";
import { fetchControls, type Controls } from "@/lib/student";

export interface VoiceNote {
  id: number;
  title: string;
  body: string;
  targetSection: string;
  audioData: string | null;
  isPublished: boolean;
  createdAt: string;
}

export default function TeacherNotes({
  section,
  isBoardSlide = false,
}: {
  section: string;
  isBoardSlide?: boolean;
}) {
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [controls, setControls] = useState<Controls | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastCmdAtRef = useRef<string>("");
  const autoPlayedSlideRef = useRef<string>("");

  const defaultSlideScript = SLIDE_VOICE_SCRIPTS[section];
  const customSlideOverride = controls?.slideScripts?.[section];

  const activeSlideScript = defaultSlideScript
    ? {
        title: customSlideOverride?.title?.trim() || defaultSlideScript.title,
        text: customSlideOverride?.text?.trim() || defaultSlideScript.text,
        audioData: customSlideOverride?.audioData || null,
        isCustomized: !!(
          customSlideOverride?.title ||
          customSlideOverride?.text ||
          customSlideOverride?.audioData
        ),
      }
    : null;

  const stopAll = useCallback(() => {
    stopSpeaking();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingKey(null);
  }, []);

  const playSlideCommentary = useCallback(
    (
      customNotes: VoiceNote[],
      overrideScript?: {
        title: string;
        text: string;
        audioData: string | null;
      } | null
    ) => {
      stopAll();
      const slideScript = overrideScript ?? activeSlideScript;

      // ١) إذا خصص المعلم تسجيلاً صوتيًا مباشرًا للشريحة نفسها نشغله أولًا
      if (slideScript?.audioData) {
        try {
          const a = new Audio(slideScript.audioData);
          audioRef.current = a;
          setPlayingKey("slide-default");
          a.onended = () => setPlayingKey(null);
          void a.play().catch(() => setPlayingKey(null));
          return;
        } catch {}
      }

      // ٢) أو إذا أضاف المعلم ملاحظة صوتية مسجلة لهذه الشريحة نشغلها
      const withAudio = customNotes.find((n) => n.audioData);
      if (withAudio && withAudio.audioData) {
        try {
          const a = new Audio(withAudio.audioData);
          audioRef.current = a;
          setPlayingKey(`note-${withAudio.id}`);
          a.onended = () => setPlayingKey(null);
          void a.play().catch(() => setPlayingKey(null));
          return;
        } catch {}
      }

      // ٣) أو نقرأ النص الصوتي المعتمد للشريحة (سواء المعدّل من المعلم أو الافتراضي)
      const textToSpeak = slideScript
        ? `${slideScript.title}. ${slideScript.text}`
        : customNotes[0]
        ? `${customNotes[0].title}. ${customNotes[0].body}`
        : "";
      if (!textToSpeak) return;
      setPlayingKey("slide-default");
      speakArabic(textToSpeak);
      setTimeout(
        () => setPlayingKey((k) => (k === "slide-default" ? null : k)),
        Math.min(35000, 3000 + textToSpeak.length * 85)
      );
    },
    [activeSlideScript, stopAll]
  );

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [rows, ctrl] = await Promise.all([
          fetch("/api/voice-notes?published=1", { cache: "no-store" }).then((r) => r.json()),
          fetchControls(),
        ]);
        if (!mounted) return;
        const sectionNotes = Array.isArray(rows)
          ? (rows as VoiceNote[]).filter((n) => n.targetSection === section)
          : [];
        setNotes(sectionNotes);
        if (ctrl) {
          setControls(ctrl);
          const ov = ctrl.slideScripts?.[section];
          const computedScript = defaultSlideScript
            ? {
                title: ov?.title?.trim() || defaultSlideScript.title,
                text: ov?.text?.trim() || defaultSlideScript.text,
                audioData: ov?.audioData || null,
              }
            : null;

          // استجابة لأمر المعلم المباشر لتشغيل أو إيقاف التعليق الصوتي على الشريحة
          if (ctrl.voiceCommandAt && ctrl.voiceCommandAt !== lastCmdAtRef.current) {
            lastCmdAtRef.current = ctrl.voiceCommandAt;
            if (ctrl.voiceCommand === "stop") {
              stopAll();
            } else if (
              ctrl.voiceCommand === "play" &&
              (ctrl.voiceCommandSection === section || isBoardSlide)
            ) {
              playSlideCommentary(sectionNotes, computedScript);
            }
          }
          // تشغيل تلقائي عند الانتقال للشريحة على السبورة إن فعّله المعلم
          if (
            isBoardSlide &&
            ctrl.slideVoiceAutoPlay &&
            ctrl.soundEnabled &&
            autoPlayedSlideRef.current !== section
          ) {
            autoPlayedSlideRef.current = section;
            playSlideCommentary(sectionNotes, computedScript);
          }
        }
      } catch {}
    };
    void load();
    const t = setInterval(load, 3500);
    return () => {
      mounted = false;
      clearInterval(t);
    };
  }, [section, isBoardSlide, defaultSlideScript, playSlideCommentary, stopAll]);

  if (controls && !controls.slideVoiceShowBar) return null;

  const toggleNoteSpeak = (n: VoiceNote) => {
    const key = `note-${n.id}`;
    if (playingKey === key) {
      stopAll();
      return;
    }
    stopAll();
    if (n.audioData) {
      const a = new Audio(n.audioData);
      audioRef.current = a;
      setPlayingKey(key);
      a.onended = () => setPlayingKey(null);
      void a.play().catch(() => setPlayingKey(null));
    } else {
      setPlayingKey(key);
      speakArabic(`${n.title}. ${n.body}`);
      setTimeout(() => setPlayingKey(null), Math.min(25000, 2500 + n.body.length * 85));
    }
  };

  return (
    <div className="space-y-3">
      {/* شريط التعليق الصوتي الأساسي للشريحة (يدعم تعديل المعلم النصي والصوتي) */}
      {activeSlideScript && (
        <div
          className={`rounded-3xl border-2 p-4 transition ${
            isBoardSlide
              ? "border-amber-400/50 bg-white/10 text-white backdrop-blur"
              : "border-emerald-200 bg-emerald-50/90 text-emerald-950"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
                  playingKey === "slide-default"
                    ? "animate-pulse bg-amber-500 text-amber-950"
                    : "bg-emerald-700 text-white"
                }`}
              >
                <Volume2 className="size-6" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-black">{activeSlideScript.title}</p>
                  {activeSlideScript.isCustomized && (
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-black text-amber-950">
                      معدّل من المعلم ✨
                    </span>
                  )}
                </div>
                <p
                  className={`mt-0.5 text-sm leading-6 ${
                    isBoardSlide ? "text-emerald-100" : "text-emerald-900/80"
                  }`}
                >
                  {activeSlideScript.text}
                </p>
                {activeSlideScript.audioData && (
                  <audio
                    controls
                    src={activeSlideScript.audioData}
                    className="mt-2 h-9 max-w-xs"
                  />
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                playingKey === "slide-default" ? stopAll() : playSlideCommentary(notes)
              }
              className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-black shadow transition ${
                playingKey === "slide-default"
                  ? "bg-rose-600 text-white hover:bg-rose-500"
                  : "bg-amber-400 text-amber-950 hover:bg-amber-300"
              }`}
            >
              {playingKey === "slide-default" ? (
                <>
                  <Square className="size-4" /> إيقاف التعليق الصوتي
                </>
              ) : (
                <>
                  <Play className="size-4" /> تشغيل التعليق الصوتي للشريحة
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* تعليقات المعلم الإضافية / المسجلة على هذه الشريحة */}
      {notes.map((n) => {
        const key = `note-${n.id}`;
        const isPlaying = playingKey === key;
        return (
          <div
            key={n.id}
            className={`animate-pop rounded-3xl border-2 p-4 ${
              isBoardSlide
                ? "border-violet-400/50 bg-violet-950/60 text-white"
                : "border-violet-200 bg-violet-50 text-violet-950"
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white">
                <MessageCircleHeart className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-black">ملاحظة المعلم الصوتية: {n.title}</p>
                {n.body && (
                  <p
                    className={`mt-1 leading-7 ${
                      isBoardSlide ? "text-violet-100" : "text-violet-900/85"
                    }`}
                  >
                    {n.body}
                  </p>
                )}
                {n.audioData ? (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <audio controls src={n.audioData} className="h-10 max-w-xs" />
                    <button
                      type="button"
                      onClick={() => toggleNoteSpeak(n)}
                      className="flex items-center gap-1.5 rounded-full bg-violet-600 px-4 py-2 text-xs font-black text-white hover:bg-violet-500"
                    >
                      {isPlaying ? <Square className="size-3.5" /> : <Play className="size-3.5" />}
                      {isPlaying ? "إيقاف" : "تشغيل التسجيل"}
                    </button>
                  </div>
                ) : (
                  n.body && (
                    <button
                      type="button"
                      onClick={() => toggleNoteSpeak(n)}
                      className="mt-3 flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-black text-white hover:bg-violet-500"
                    >
                      {isPlaying ? (
                        <>
                          <Square className="size-4" /> إيقاف الاستماع
                        </>
                      ) : (
                        <>
                          <Play className="size-4" /> استمع لتعليق المعلم
                        </>
                      )}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
