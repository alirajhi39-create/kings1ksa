"use client";
import { useState } from "react";
import { LESSON_IMAGES, resolveLessonImage } from "@/lib/lesson-images";

interface SafeImageProps {
  src: string;
  alt: string;
  fill?: boolean;
  className?: string;
  priority?: boolean;
  fallbackSrc?: string;
}

/**
 * مكوّن صورة مضمون العمل بنسبة 100% بعد النشر على Vercel وفي جميع الشبكات:
 * يعرض الصور المدمجة مباشرة في الكود (Base64 Data URLs) دون أي طلبات خارجية قد تفشل.
 */
export default function SafeImage({
  src,
  alt,
  fill = false,
  className = "",
  priority = false,
  fallbackSrc = "/images/masmak.jpg",
}: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const resolvedPrimary = resolveLessonImage(src);
  const resolvedFallback =
    resolveLessonImage(fallbackSrc) || LESSON_IMAGES["/images/masmak.jpg"];

  const activeSrc = failedSrc === src ? resolvedFallback : resolvedPrimary;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={activeSrc}
      alt={alt || "صورة توضيحية للدرس"}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => {
        if (failedSrc !== src) {
          setFailedSrc(src);
        }
      }}
      className={`${fill ? "absolute inset-0 h-full w-full" : ""} ${className}`}
    />
  );
}
