// أصوات تفاعلية مولّدة برمجيًا عبر Web Audio API (بدون ملفات خارجية)
let ctx: AudioContext | null = null;

export function soundAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem("kings-sound") !== "off";
}

function ac(): AudioContext | null {
  if (typeof window === "undefined" || !soundAllowed()) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", vol = 0.16) {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, a.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, a.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + start);
  o.stop(a.currentTime + start + dur + 0.05);
}

export const playClick = () => tone(620, 0, 0.08, "triangle", 0.1);
export const playPop = () => { tone(420, 0, 0.08, "sine", 0.14); tone(760, 0.06, 0.1, "sine", 0.12); };
export const playCorrect = () => { tone(523, 0, 0.14); tone(659, 0.1, 0.14); tone(784, 0.2, 0.22); };
export const playWrong = () => { tone(220, 0, 0.18, "sawtooth", 0.08); tone(160, 0.12, 0.24, "sawtooth", 0.08); };
export const playCelebrate = () => { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.11, 0.2, "triangle", 0.16)); };
export const playTick = () => tone(980, 0, 0.05, "square", 0.05);
export const playStart = () => { tone(392, 0, 0.12); tone(523, 0.1, 0.12); tone(659, 0.2, 0.2); };

// قراءة صوتية عربية للنصوص وتعليقات المعلم
export function speakArabic(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !soundAllowed()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ar-SA";
  u.rate = 0.92;
  const voices = window.speechSynthesis.getVoices();
  const ar = voices.find((v) => v.lang.startsWith("ar"));
  if (ar) u.voice = ar;
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
