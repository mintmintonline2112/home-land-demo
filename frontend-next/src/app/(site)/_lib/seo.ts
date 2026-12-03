/**
 * Dựng metadata SEO (title, description, canonical, hreflang en / vi, Open Graph, Twitter) cho từng trang public.
 * Dùng bởi: mọi page.tsx và layout.tsx trong app/(site), src/app/sitemap.ts (toAbsoluteUrl, buildLanguageAlternates).
 * Lưu ý: openGraph / twitter của page GHI ĐÈ nguyên khối của layout (Next.js không merge sâu) nên phải điền đủ mọi field.
 * toAbsoluteUrl thêm "/" cuối theo `trailingSlash: true` để canonical không bị redirect. Tiêu đề đã chứa tên brand thì không gắn đuôi.
 * `path` luôn là đường dẫn tiếng Anh; bản tiếng Việt tự thêm /vi. Mỗi trang khai cả hai bản qua alternates.languages (x-default = tiếng Anh)
 * và canonical trỏ về chính ngôn ngữ đang xem, để Google lập chỉ mục riêng bản tiếng Việt. canonicalUrl tuyệt đối do admin nhập chỉ áp
 * cho bản tiếng Anh.
 */
import type { Metadata } from "next";
import { env } from "@/config/env";
import { DEFAULT_LANG, HREFLANG, OG_LOCALE, localizeHref, type Lang } from "@/config/i18n";
import {
  brandNameOf,
  DEFAULT_BRAND_NAME,
  getSiteSettings,
  type SiteSettings,
} from "@/settings/site-settings";
import { toMediaUrl } from "./media-url";
import { getSiteLang } from "./site-lang";

export const SITE_NAME = DEFAULT_BRAND_NAME;
const SITE_DEFAULT_TITLES: Record<Lang, string> = {
  en: "Sean Truong | Orange County & Bay Area Real Estate",
  vi: "Sean Truong | Mua bán nhà Quận Cam & Bay Area — Môi giới người Việt",
};
const SITE_DEFAULT_DESCRIPTIONS: Record<Lang, string> = {
  en: "Buy or sell a home in Orange County or the San Francisco Bay Area with Sean Truong, Realtor® at First Team Real Estate — serving clients in English and Vietnamese.",
  vi: "Mua hoặc bán nhà tại Quận Cam (Orange County) và vùng Bay Area cùng Sean Truong, Realtor® của First Team Real Estate — tư vấn tận tình bằng tiếng Việt.",
};
export const DEFAULT_OG_IMAGE =
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80";

export function toAbsoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const [pathname, queryAndHash = ""] = path.split(/(?=[?#])/, 2);
  const pathnameWithSlash =
    pathname === "/" || pathname.endsWith("/") || /\.[a-z0-9]+$/i.test(pathname)
      ? pathname
      : `${pathname}/`;
  return `${env.siteUrl}${pathnameWithSlash}${queryAndHash}`;
}

export function resolveSiteSeo(settings: SiteSettings, lang: Lang = DEFAULT_LANG) {
  const translated = lang === "vi" ? settings.translations?.vi : undefined;
  const siteTitle = lang === DEFAULT_LANG ? settings.siteTitle : translated?.siteTitle;
  const siteDescription = lang === DEFAULT_LANG ? settings.siteDescription : translated?.siteDescription;
  return {
    name: brandNameOf(settings),
    title: siteTitle?.trim() || SITE_DEFAULT_TITLES[lang],
    description: siteDescription?.trim() || SITE_DEFAULT_DESCRIPTIONS[lang],
    locale: OG_LOCALE[lang],
  };
}

export function buildLanguageAlternates(path: string): Record<string, string> {
  return {
    [HREFLANG.en]: toAbsoluteUrl(localizeHref(path, "en")),
    [HREFLANG.vi]: toAbsoluteUrl(localizeHref(path, "vi")),
    "x-default": toAbsoluteUrl(localizeHref(path, "en")),
  };
}

function canonicalUrlOf(input: PageSeoInput, lang: Lang): string {
  const customCanonical = input.canonical?.trim();
  if (customCanonical && lang === DEFAULT_LANG) return toAbsoluteUrl(customCanonical);
  if (customCanonical && customCanonical.startsWith("/")) return toAbsoluteUrl(localizeHref(customCanonical, lang));
  return toAbsoluteUrl(localizeHref(input.path, lang));
}

export type PageSeoInput = {
  title: string;
  absoluteTitle?: boolean;
  description?: string | null;
  path: string;
  image?: string | null;
  canonical?: string | null;
  type?: "website" | "article";
  publishedTime?: string | null;
  modifiedTime?: string | null;
  noIndex?: boolean;
};

export async function buildPageMetadata(input: PageSeoInput): Promise<Metadata> {
  const lang = await getSiteLang();
  const settings = await getSiteSettings();
  const site = resolveSiteSeo(settings, lang);

  const description = input.description ?? site.description;
  const image =
    toMediaUrl(input.image) ?? settings.ogImageUrl ?? settings.heroImageUrl ?? DEFAULT_OG_IMAGE;
  const url = canonicalUrlOf(input, lang);
  const isAbsoluteTitle = input.absoluteTitle || input.title.includes(site.name);
  const socialTitle = isAbsoluteTitle ? input.title : `${input.title} — ${site.name}`;
  const type = input.type ?? "website";

  return {
    title: isAbsoluteTitle ? { absolute: input.title } : input.title,
    description,
    alternates: { canonical: url, languages: buildLanguageAlternates(input.path) },
    openGraph: {
      type,
      siteName: site.name,
      locale: site.locale,
      alternateLocale: Object.values(OG_LOCALE).filter((locale) => locale !== site.locale),
      title: socialTitle,
      description,
      url,
      images: [{ url: image, alt: socialTitle }],
      ...(type === "article"
        ? {
            publishedTime: input.publishedTime ?? undefined,
            modifiedTime: input.modifiedTime ?? undefined,
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
    ...(input.noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}
