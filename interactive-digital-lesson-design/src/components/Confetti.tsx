"use client";
import { useMemo } from "react";

const COLORS = ["#0e7a5f", "#f2b824", "#256d8a", "#e4572e", "#7a4a8a", "#16a34a"];

export default function Confetti({ show }: { show: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.7,
        dur: 2.2 + Math.random() * 1.8,
        size: 7 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
      })),
    []
  );
  if (!show) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <span key={p.id} className="confetti-piece"
          style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.55, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} />
      ))}
    </div>
  );
}
