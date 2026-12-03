/**
 * Khung chung của site public: metadata mặc định, header (menu CMS), nội dung, footer, hiệu ứng, chặn sao chép.
 * Dùng bởi: Next.js App Router (bọc mọi trang trong app/(site)).
 * Lưu ý: font, logo, màu thương hiệu, favicon, SEO, hạn chế sao chép đều đọc từ Admin → Cài đặt; ô trống thì
 * giữ mặc định. Logo /images/... là file tĩnh, ảnh Thư viện (/uploads/...) đi qua toMediaUrl. Site không khai noindex.
 * Ngôn ngữ (en / vi) đọc từ URL qua getSiteLang, truyền xuống client bằng SiteLangProvider; menu đọc bản dịch theo ngôn ngữ đó.
 * Mã theo dõi (Admin → Mã theo dõi): thẻ xác minh qua Metadata `verification`, GTM / GA4 / Pixel / mã tuỳ chỉnh qua TrackingCodes.tsx.
 */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Footer } from "@/app/(site)/_components/layout/Footer";
import { Header } from "@/app/(site)/_components/layout/Header";
import { CopyGuard } from "@/app/(site)/_components/layout/CopyGuard";
import { TrackingCodes } from "@/app/(site)/_components/layout/TrackingCodes";
import { SiteEffects } from "@/app/(site)/_components/layout/SiteEffects";
import { SiteLangProvider } from "@/app/(site)/_components/i18n/SiteLangProvider";
import { getSiteLang } from "@/app/(site)/_lib/site-lang";
import { buildBrandColorsCss } from "@/settings/brand-colors";
import { toMediaUrl } from "@/app/(site)/_lib/media-url";
import { getBlogMenu, getSiteMenu } from "@/app/(site)/_lib/menu";
import {
  faviconHrefOf,
  FONT_STACKS,
  getSiteSettings,
  resolveContact,
  type SiteSettings,
} from "@/settings/site-settings";
import { normalizeTrackingCodes } from "@/settings/tracking-codes";
import { DEFAULT_OG_IMAGE, resolveSiteSeo } from "@/app/(site)/_lib/seo";

function buildVerificationMetadata(settings: SiteSettings): Metadata["verification"] {
  const codes = normalizeTrackingCodes(settings.trackingCodes);
  const otherVerifications: Record<string, string> = {};
  if (codes.bingSiteVerification) otherVerifications["msvalidate.01"] = codes.bingSiteVerification;
  if (codes.facebookDomainVerification) otherVerifications["facebook-domain-verification"] = codes.facebookDomainVerification;
  const verification: NonNullable<Metadata["verification"]> = {};
  if (codes.googleSiteVerification) verification.google = codes.googleSiteVerification;
  if (codes.yandexVerification) verification.yandex = codes.yandexVerification;
  if (Object.keys(otherVerifications).length) verification.other = otherVerifications;
  return Object.keys(verification).length ? verification : undefined;
}

export async function generateMetadata(): Promise<Metadata> {
  const [settings, lang] = await Promise.all([getSiteSettings(), getSiteLang()]);
  const image = settings.ogImageUrl ?? settings.heroImageUrl ?? DEFAULT_OG_IMAGE;
  const site = resolveSiteSeo(settings, lang);
  return {
    title: { default: site.title, template: `%s — ${site.name}` },
    icons: { icon: faviconHrefOf(settings), apple: "/apple-touch-icon.png" },
    description: site.description,
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: site.locale,
      title: site.title,
      description: site.description,
      images: [{ url: image }],
    },
    twitter: {
      card: "summary_large_image",
      title: site.title,
      description: site.description,
      images: [image],
    },
    robots: { index: true, follow: true },
    verification: buildVerificationMetadata(settings),
  };
}

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [menu, settings, blogMenu, lang] = await Promise.all([getSiteMenu(), getSiteSettings(), getBlogMenu(), getSiteLang()]);

  const fontStack = settings.fontFamily ? FONT_STACKS[settings.fontFamily] : undefined;

  const logoUrlOf = (path?: string | null) =>
    !path ? null : path.startsWith("/images/") ? path : toMediaUrl(path);
  const brand = {
    logoUrl: logoUrlOf(settings.logoUrl),
    logoHeight: settings.logoHeight ?? null,
    brandName: settings.brandName ?? null,
  };
  const footerBrand = settings.footerLogoUrl
    ? { ...brand, logoUrl: logoUrlOf(settings.footerLogoUrl), logoHeight: settings.footerLogoHeight ?? null }
    : brand;

  const contact = resolveContact(settings);

  const brandCss = buildBrandColorsCss(settings.brandColors);

  return (
    <SiteLangProvider lang={lang}>
      <TrackingCodes codes={settings.trackingCodes} slot="body-start" />
      <TrackingCodes codes={settings.trackingCodes} slot="head" />
      {fontStack ? (
        <style>{`:root { --font-main: ${fontStack}; }`}</style>
      ) : null}
      {brandCss ? <style>{brandCss}</style> : null}
      {settings.copyProtection !== false ? <CopyGuard /> : null}
      <SiteEffects />
      <Header menu={menu} brand={brand} blogMenu={blogMenu} />
      <main id="main">{children}</main>
      <Footer
        brand={footerBrand}
        contact={contact}
        footerText={(lang === "vi" ? settings.translations?.vi?.footerText : settings.footerText) ?? null}
        social={settings.socialLinks}
      />
      <TrackingCodes codes={settings.trackingCodes} slot="body-end" />
    </SiteLangProvider>
  );
}
