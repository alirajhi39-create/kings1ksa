import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * السماح بفتح الدرس والمسابقة ولوحة المعلم من أي جهاز (جوال، تابلت، حاسب، سبورة)
 * دون حظر الكوكيز في المتصفحات المقيدة، مع توفير تسجيل دخول فوري داخل كل صفحة.
 */
export function middleware(_req: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ["/lesson/:path*", "/competition/:path*"],
};
