/**
 * Trang Contact (/contact): dải tiêu đề navy + breadcrumb, rồi các section đang bật của trang "contact" trong CMS (thường là section contact).
 * Dùng bởi: Next.js App Router (route /contact).
 * Lưu ý: tiêu đề lấy từ Admin → Trang Liên hệ (hero.title), ô trống thì lấy của trang CMS; API lỗi thì dùng bản dự phòng (_lib/fallback.ts).
 * Form đọc ?topic= (buy / sell / valuation) để chọn sẵn chủ đề. Bản tiếng Việt lấy hero.vi (Admin → Trang Liên hệ), trống thì lấy bản dịch
 * của trang CMS.
 */
import type { Metadata } from "next";
import { PageSections } from "@/app/(site)/_components/SectionRenderer";
import { PageHero } from "@/app/(site)/_components/PageHero";
import { getCmsPage } from "@/app/(site)/_lib/cms";
import { toHeroImageUrl } from "@/app/(site)/_lib/media-url";
import { getFallbackPage } from "@/app/(site)/_lib/fallback";
import { getSiteLang } from "@/app/(site)/_lib/site-lang";
import { siteMessagesOf } from "@/app/(site)/_lib/site-messages";
import { pickLocalizedText } from "@/settings/contact-page";
import { getSiteSettings } from "@/settings/site-settings";
import { buildPageMetadata } from "@/app/(site)/_lib/seo";
import { siteRoutes } from "@/config/routes";

export async function generateMetadata(): Promise<Metadata> {
  const page = (await getCmsPage("contact")) ?? getFallbackPage("contact");
  return buildPageMetadata({
    title: page.metaTitle ?? page.title,
    description: page.metaDescription ?? page.lead,
    path: siteRoutes.contact,
    image: page.ogImagePath,
    canonical: page.canonicalUrl,
  });
}

export default async function ContactPage() {
  const [cmsPage, settings, lang] = await Promise.all([getCmsPage("contact"), getSiteSettings(), getSiteLang()]);
  const page = cmsPage ?? getFallbackPage("contact");
  const hero = settings.contactPage?.hero ?? {};
  const heroTextOf = (key: "title" | "lead") =>
    lang === "vi" ? hero.vi?.[key]?.trim() : pickLocalizedText(hero, key, lang);

  return (
    <>
      <PageHero
        title={heroTextOf("title") || page.title}
        lead={heroTextOf("lead") || page.lead}
        crumbs={[{ label: siteMessagesOf(lang).contactPage.crumb }]}
        image={toHeroImageUrl(page.heroImagePath)}
        imagePosition={page.heroImagePosition}
      />

      <PageSections page={page} />
    </>
  );
}
