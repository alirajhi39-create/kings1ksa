import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * بوابة دخول الطالب: لا يمكن فتح الدرس التفاعلي أو المسابقة
 * قبل تسجيل الدخول (كوكيز kings_student الذي تضعه صفحة /login)
 */
export function middleware(req: NextRequest) {
  const cookie = req.cookies.get("kings_student")?.value;
  let logged = false;
  if (cookie) {
    try {
      const data = JSON.parse(decodeURIComponent(cookie)) as { name?: string; classSection?: string };
      logged = !!data.name && !!data.classSection;
    } catch {
      logged = false;
    }
  }
  if (!logged) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/lesson/:path*", "/competition/:path*"],
};
