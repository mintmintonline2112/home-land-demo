/**
 * Đổi đường dẫn media (uploads/... của backend, /images/... tĩnh của frontend) thành URL dùng được trên site.
 * Dùng bởi: _lib/cms.ts, _lib/properties.ts, _lib/menu.ts, _lib/seo.ts, layout.tsx, các page và section có ảnh.
 * Lưu ý: tách khỏi cms.ts để component client (qua properties.ts) dùng được mà không kéo theo code đọc header phía server.
 */
import { env } from "@/config/env";

export function toMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const apiOrigin = env.publicApiUrl.replace(/\/api$/, "");
  return `${apiOrigin}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function toHeroImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.startsWith("/images/") ? path : toMediaUrl(path);
}
