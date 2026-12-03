/**
 * Định tuyến tiếng Việt: URL /vi/... được phục vụ bằng chính trang gốc (rewrite, URL trên trình duyệt giữ nguyên), kèm header
 * x-site-lang=vi để layout / page đọc ngôn ngữ (app/(site)/_lib/site-lang.ts). URL không tiền tố là tiếng Anh.
 * Dùng bởi: Next.js (chạy trước mọi request khớp `matcher`).
 * Lưu ý: header khách tự gửi lên bị ghi đè, nên không thể ép tiếng Việt ở URL tiếng Anh (tránh trùng nội dung cho SEO).
 * matcher bỏ qua /admin, /api, file tĩnh (_next, uploads, images, có đuôi file) để không tốn middleware.
 */
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LANG, LANG_HEADER, hasViPrefix, stripLangPrefix } from "@/config/i18n";

export function middleware(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  const { pathname } = request.nextUrl;

  if (!hasViPrefix(pathname)) {
    requestHeaders.set(LANG_HEADER, DEFAULT_LANG);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  requestHeaders.set(LANG_HEADER, "vi");
  const rewrittenUrl = request.nextUrl.clone();
  rewrittenUrl.pathname = stripLangPrefix(pathname);
  return NextResponse.rewrite(rewrittenUrl, { request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!admin|api|_next|uploads|images|.*\\.[a-zA-Z0-9]+$).*)"],
};
