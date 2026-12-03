/**
 * Cài đặt toàn site do admin chỉnh tại /admin/settings: kiểu dữ liệu, đọc từ API (cache 60s, tag settings), tên thương hiệu, favicon, thông tin liên hệ.
 * Dùng bởi: app/(site)/layout.tsx và các trang / layout component của site, app/admin/layout.tsx, các màn cài đặt của admin.
 * Lưu ý: lỗi API thì trả object rỗng để site dùng mặc định trong code / CSS. Favicon `/images/...` là file tĩnh của frontend, còn lại nằm ở API.
 */
import { apiFetch } from "@/api/api-fetch";
import { SITE_CONTACT } from "@/config/contact";
import { env } from "@/config/env";
import { DEFAULT_LANG, type Lang } from "@/config/i18n";

export interface SiteSettings {
  siteTitle?: string;
  siteDescription?: string;
  brandName?: string;
  footerText?: string;
  faviconUrl?: string;
  logoUrl?: string;
  logoHeight?: number;
  footerLogoUrl?: string;
  footerLogoHeight?: number;
  heroImageUrl?: string;
  ogImageUrl?: string;
  fontFamily?: string;
  postTitleSize?: number;
  brandColors?: import("@/settings/brand-colors").BrandColors | null;
  translateEnabled?: boolean;
  copyProtection?: boolean;
  showPostMeta?: boolean;
  translations?: Partial<
    Record<
      "vi",
      { siteTitle?: string; siteDescription?: string; brandName?: string; footerText?: string }
    >
  >;
  socialLinks?: SocialLinks;
  contactPage?: import("@/settings/contact-page").ContactPageConfig | null;
  trackingCodes?: Partial<import("@/settings/tracking-codes").TrackingCodes> | null;
}

export type SocialKey = "facebook" | "youtube" | "instagram" | "tiktok";
export type SocialLinks = Partial<Record<SocialKey, string>>;

export const DEFAULT_BRAND_NAME = "Sean Truong";

export const DEFAULT_FAVICON = "/favicon.png";

export function brandNameOf(settings: SiteSettings): string {
  return settings.brandName?.trim() || DEFAULT_BRAND_NAME;
}

function toPublicMediaHref(path: string): string {
  if (/^https?:\/\//.test(path) || path.startsWith("/images/")) return path;
  const apiOrigin = env.publicApiUrl.replace(/\/api$/, "");
  return `${apiOrigin}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function faviconHrefOf(settings: SiteSettings): string {
  const path = settings.faviconUrl?.trim();
  return path ? toPublicMediaHref(path) : DEFAULT_FAVICON;
}

export const POST_TITLE_MIN = 28;
export const POST_TITLE_MAX = 96;
export const POST_TITLE_DEFAULT = 56;

export const FONT_STACKS: Record<string, string> = {
  system: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  georgia: "Georgia, 'Times New Roman', serif",
  times: "'Times New Roman', Times, serif",
  arial: "Arial, Helvetica, sans-serif",
};

export function resolveContact(settings: SiteSettings) {
  const company = settings.contactPage?.company ?? {};
  const phone = company.phone?.trim() || SITE_CONTACT.phone;
  return {
    name: company.name?.trim() || SITE_CONTACT.name,
    location: company.location?.trim() || SITE_CONTACT.location,
    address: company.address?.trim() || SITE_CONTACT.address,
    email: company.email?.trim() || SITE_CONTACT.email,
    secondaryEmail: company.secondaryEmail?.trim() || SITE_CONTACT.secondaryEmail,
    phone,
    phoneHref: `tel:${phone.replace(/[^\d+]/g, "")}`,
    hours: company.hours?.trim() || SITE_CONTACT.hours,
    mapUrl: company.mapUrl?.trim() || null,
    office: SITE_CONTACT.office,
    agentLicense: SITE_CONTACT.agentLicense,
    brokerageLicense: SITE_CONTACT.brokerageLicense,
    title: SITE_CONTACT.title,
    website: SITE_CONTACT.website,
    photo: toPublicMediaHref(SITE_CONTACT.photo),
    portrait: toPublicMediaHref(SITE_CONTACT.portrait),
    about: SITE_CONTACT.about,
  };
}

export type SiteContact = ReturnType<typeof resolveContact>;

export async function getSiteSettings(
  lang: Lang = DEFAULT_LANG,
): Promise<SiteSettings> {
  try {
    const path =
      lang === DEFAULT_LANG ? "client/settings" : `client/settings?lang=${lang}`;
    const settings = await apiFetch<SiteSettings>(path, {
      next: { revalidate: 60, tags: ["settings"] },
    });
    return settings ?? {};
  } catch {
    return {};
  }
}
