"use client";
import { useState } from "react";

interface SafeImageProps {
  src: string;
  alt: string;
  fill?: boolean;
  className?: string;
  priority?: boolean;
  fallbackSrc?: string;
}

/**
 * مكوّن صورة مضمون العمل بعد النشر على Vercel وفي جميع شبكات المدارس:
 * يستخدم المسارات المحلية المباشرة من /images/ مع بديل تلقائي عند أي خطأ.
 */
export default function SafeImage({
  src,
  alt,
  fill = false,
  className = "",
  priority = false,
  fallbackSrc = "/images/masmak.jpg",
}: SafeImageProps) {
  const [imgSrc, setImgSrc] = useState(src);
  const [usedFallback, setUsedFallback] = useState(false);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imgSrc}
      alt={alt || "صورة توضيحية للدرس"}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => {
        if (!usedFallback && imgSrc !== fallbackSrc) {
          setUsedFallback(true);
          setImgSrc(fallbackSrc);
        }
      }}
      className={`${fill ? "absolute inset-0 h-full w-full" : ""} ${className}`}
    />
  );
}
