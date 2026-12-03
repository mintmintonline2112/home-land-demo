/**
 * Đọc ngôn ngữ của request hiện tại (header x-site-lang do src/middleware.ts gắn: /vi/... là "vi", còn lại "en").
 * Dùng bởi: app/layout.tsx (thuộc tính lang của <html>), app/(site)/layout.tsx, các page.tsx của site, _lib/seo.ts, _lib/cms.ts, _lib/menu.ts, section server.
 * Lưu ý: gọi headers() nên trang dùng nó render theo từng request (dữ liệu API vẫn cache 60 giây theo fetch). Không gọi ở sitemap.ts / robots.ts
 * (chạy ngoài request); ở đó truyền ngôn ngữ tường minh cho hàm đọc dữ liệu.
 */
import { headers } from "next/headers";
import { DEFAULT_LANG, LANG_HEADER, isLang, type Lang } from "@/config/i18n";

export async function getSiteLang(): Promise<Lang> {
  const requestHeaders = await headers();
  const lang = requestHeaders.get(LANG_HEADER);
  return isLang(lang) ? lang : DEFAULT_LANG;
}
