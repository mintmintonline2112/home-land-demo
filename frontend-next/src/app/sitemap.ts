/**
 * Sinh /sitemap.xml: trang tĩnh + từng nhà đăng bán + danh mục tin + toàn bộ bài viết đã đăng (lấy qua mọi trang phân trang của API), cache 1 giờ.
 * Dùng bởi: Next.js App Router (metadata route).
 * Lưu ý: API lỗi / tắt lúc build thì vẫn sinh sitemap chỉ gồm trang tĩnh; ngày hỏng thì dùng thời điểm hiện tại.
 * Mỗi trang có 2 dòng (tiếng Anh + bản /vi) kèm alternates hreflang; bài / danh mục chưa có bản dịch tiếng Việt thì chỉ có dòng tiếng Anh.
 * Chạy ngoài request nên mọi hàm đọc dữ liệu được truyền lang "en" tường minh.
 */
import type { MetadataRoute } from "next";
import { getBlogCategories, getBlogPosts, hasVietnameseTranslation } from "@/app/(site)/_lib/cms";
import { getPropertySlugs } from "@/app/(site)/_lib/properties";
import { buildLanguageAlternates, toAbsoluteUrl } from "@/app/(site)/_lib/seo";
import { localizeHref } from "@/config/i18n";
import { siteRoutes } from "@/config/routes";

export const revalidate = 3600;

const POSTS_PER_REQUEST = 100;

type SitemapEntry = MetadataRoute.Sitemap[number];

function withVietnameseVersion(entry: Omit<SitemapEntry, "url"> & { path: string }, isTranslated = true): MetadataRoute.Sitemap {
  const { path, ...fields } = entry;
  if (!isTranslated) return [{ ...fields, url: toAbsoluteUrl(path) }];
  const alternates = { languages: buildLanguageAlternates(path) };
  return [
    { ...fields, url: toAbsoluteUrl(localizeHref(path, "en")), alternates },
    { ...fields, url: toAbsoluteUrl(localizeHref(path, "vi")), alternates },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { path: siteRoutes.home, lastModified: now, changeFrequency: "weekly" as const, priority: 1 },
    { path: siteRoutes.properties, lastModified: now, changeFrequency: "daily" as const, priority: 0.9 },
    { path: siteRoutes.about, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 },
    { path: siteRoutes.news, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 },
    { path: siteRoutes.homeValuation, lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 },
    { path: siteRoutes.contact, lastModified: now, changeFrequency: "yearly" as const, priority: 0.6 },
  ].flatMap((entry) => withVietnameseVersion(entry));

  let categories: Awaited<ReturnType<typeof getBlogCategories>> = [];
  let posts: Awaited<ReturnType<typeof fetchAllPosts>> = [];
  try {
    [categories, posts] = await Promise.all([getBlogCategories("en"), fetchAllPosts()]);
  } catch {
    categories = [];
    posts = [];
  }

  const categoryEntries: MetadataRoute.Sitemap = categories
    .filter((category) => category.isActive !== false)
    .flatMap((category) =>
      withVietnameseVersion(
        {
          path: siteRoutes.newsCategory(category.slug),
          lastModified: toValidDate(category.updatedAt, now),
          changeFrequency: "weekly",
          priority: 0.5,
        },
        hasVietnameseTranslation(category),
      ),
    );

  const postEntries: MetadataRoute.Sitemap = posts.flatMap((post) =>
    withVietnameseVersion(
      {
        path: siteRoutes.newsPost(post.slug),
        lastModified: toValidDate(post.updatedAt ?? post.publishedAt, now),
        changeFrequency: "monthly",
        priority: 0.7,
      },
      hasVietnameseTranslation(post),
    ),
  );

  const propertyEntries: MetadataRoute.Sitemap = (await getPropertySlugs()).flatMap((property) =>
    withVietnameseVersion({
      path: siteRoutes.property(property.slug),
      lastModified: toValidDate(property.updatedAt, now),
      changeFrequency: "weekly",
      priority: 0.8,
    }),
  );

  return [...staticEntries, ...propertyEntries, ...categoryEntries, ...postEntries];
}

function toValidDate(value: string | null | undefined, fallback: Date): Date {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

async function fetchAllPosts() {
  const firstPage = await getBlogPosts({ page: 1, limit: POSTS_PER_REQUEST }, "en");
  if (!firstPage) return [];
  const laterPages = await Promise.all(
    Array.from({ length: Math.max(0, firstPage.meta.totalPages - 1) }, (_, i) =>
      getBlogPosts({ page: i + 2, limit: POSTS_PER_REQUEST }, "en"),
    ),
  );
  return [firstPage, ...laterPages].flatMap((page) => page?.data ?? []);
}
