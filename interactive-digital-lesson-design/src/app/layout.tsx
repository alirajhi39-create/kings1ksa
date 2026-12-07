import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Cairo } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";

const cairo = Cairo({ subsets: ["arabic"], weight: ["400", "600", "700", "800", "900"], display: "swap" });

export const metadata: Metadata = {
  title: "درس ملوك المملكة العربية السعودية | الملك سعود – الملك فيصل",
  description: "درس تفاعلي للصف السادس في الدراسات الاجتماعية: أنشطة، مسابقة حية، لوحة معلم، وتقارير قابلة للطباعة.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${cairo.className} bg-[#f7f4ec] text-slate-900 antialiased`}>
        <SiteHeader />
        <main className="min-h-[70vh]">{children}</main>
        <footer className="no-print mt-10 border-t border-emerald-900/10 bg-emerald-950 text-emerald-50">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-center sm:flex-row sm:text-right">
            <p className="font-bold">الوحدة الرابعة • الدرس الثاني عشر: ملوك المملكة العربية السعودية (الملك سعود – الملك فيصل)</p>
            <p className="text-sm text-emerald-200">الدراسات الاجتماعية • الصف السادس الابتدائي • شعبتي سادس أ وسادس ب</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
