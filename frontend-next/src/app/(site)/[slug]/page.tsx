/**
 * Trang CMS tự do (/<slug>, VD /about): mọi Page admin tạo ngoài các trang chuẩn — dải tiêu đề navy + breadcrumb, rồi từng section qua SectionRenderer.
 * Dùng bởi: Next.js App Router (route động /[slug]).
 * Lưu ý: slug của trang chuẩn (RESERVED_SLUGS) trả 404, riêng "home" chuyển về "/". API lỗi thì dùng bản dự phòng nếu slug có trong
 * cms-fallback.json (VD about). Bản /vi/<slug>/ chưa có bản dịch thì noindex (tránh trùng nội dung với bản tiếng Anh).
 */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageSections } from "@/app/(site)/_components/SectionRenderer";
import { PageHero } from "@/app/(site)/_components/PageHero";
import { SECTION, SECTION_NOTE } from "@/app/(site)/_components/ui";
import { cn } from "@/utils/cn";
import { getCmsPage, hasVietnameseTranslation } from "@/app/(site)/_lib/cms";
import { toHeroImageUrl } from "@/app/(site)/_lib/media-url";
import { findFallbackPage } from "@/app/(site)/_lib/fallback";
import { buildPageMetadata } from "@/app/(site)/_lib/seo";
import { getSiteLang } from "@/app/(site)/_lib/site-lang";
import { siteMessagesOf } from "@/app/(site)/_lib/site-messages";
import { localizeHref } from "@/config/i18n";
import { siteRoutes } from "@/config/routes";

const RESERVED_SLUGS = new Set(["home", "properties", "news", "contact"]);

async function loadPage(slug: string) {
  return (await getCmsPage(slug)) ?? findFallbackPage(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (RESERVED_SLUGS.has(slug)) return {};
  const [page, lang] = await Promise.all([loadPage(slug), getSiteLang()]);
  if (!page) return { title: siteMessagesOf(lang).common.pageNotFound, robots: { index: false } };
  return buildPageMetadata({
    title: page.metaTitle ?? page.title,
    description: page.metaDescription ?? page.lead,
    path: siteRoutes.page(page.slug),
    image: page.ogImagePath,
    canonical: page.canonicalUrl,
    noIndex: lang === "vi" && !hasVietnameseTranslation(page),
  });
}

export default async function CmsGenericPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const lang = await getSiteLang();
  if (slug === "home") redirect(localizeHref(siteRoutes.home, lang));
  if (RESERVED_SLUGS.has(slug)) notFound();

  const page = await loadPage(slug);
  if (!page) notFound();

  const hasSections = (page.sections ?? []).some((section) => section.isActive !== false);

  return (
    <>
      <PageHero
        title={page.title}
        lead={page.lead}
        crumbs={[{ label: page.title }]}
        image={toHeroImageUrl(page.heroImagePath)}
        imagePosition={page.heroImagePosition}
      />

      <PageSections page={page} />

      {hasSections ? null : (
        <section className={SECTION}>
          <div className="site-container">
            <p className={cn(SECTION_NOTE, "reveal")}>{siteMessagesOf(lang).common.pageHasNoContent}</p>
          </div>
        </section>
      )}
    </>
  );
}
