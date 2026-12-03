/**
 * Ngôn ngữ của site public: tiếng Anh là bản gốc ở URL không tiền tố (/about/), tiếng Việt ở URL có tiền tố /vi (/vi/about/).
 * Dùng bởi: src/middleware.ts (đổi /vi/... về trang gốc + gắn header ngôn ngữ), app/(site)/_lib (site-lang, seo, cms, menu),
 * component có link của app/(site), settings/site-settings.ts, settings/contact-page.ts.
 * Lưu ý: link nội bộ trong site phải đi qua localizeHref để khách đang đọc tiếng Việt ở lại bản tiếng Việt. Đường dẫn file
 * (/uploads, /images), /api, /admin không bao giờ có tiền tố. Bản dịch nội dung CMS lưu ở cột translations phía backend, đọc qua ?lang=vi.
 */
export const LANGS = ["en", "vi"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";

export const LANG_HEADER = "x-site-lang";
export const VI_PATH_PREFIX = "/vi";

export const HTML_LANG: Record<Lang, string> = { en: "en", vi: "vi" };
export const INTL_LOCALE: Record<Lang, string> = { en: "en-US", vi: "vi-VN" };
export const OG_LOCALE: Record<Lang, string> = { en: "en_US", vi: "vi_VN" };
export const HREFLANG: Record<Lang, string> = { en: "en-US", vi: "vi-VN" };

const UNLOCALIZED_PREFIXES = ["/uploads", "/images", "/api", "/admin", "/_next"];

export function isLang(value: unknown): value is Lang {
  return value === "en" || value === "vi";
}

export function hasViPrefix(pathname: string): boolean {
  return pathname === VI_PATH_PREFIX || pathname.startsWith(`${VI_PATH_PREFIX}/`) || /^\/vi[?#]/.test(pathname);
}

export function stripLangPrefix(href: string): string {
  if (!hasViPrefix(href)) return href;
  const rest = href.slice(VI_PATH_PREFIX.length);
  return rest.startsWith("/") ? rest : `/${rest}`;
}

function isLocalizableHref(href: string): boolean {
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  return !UNLOCALIZED_PREFIXES.some((prefix) => href === prefix || href.startsWith(`${prefix}/`));
}

export function localizeHref(href: string, lang: Lang): string {
  if (!isLocalizableHref(href)) return href;
  const basePath = stripLangPrefix(href);
  if (lang === DEFAULT_LANG) return basePath;
  return `${VI_PATH_PREFIX}${basePath}`;
}

export function localizeOptionalHref<T extends string | null | undefined>(href: T, lang: Lang): T {
  return (href ? localizeHref(href, lang) : href) as T;
}
