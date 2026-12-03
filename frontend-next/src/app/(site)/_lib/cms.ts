/**
 * Đọc nội dung CMS public từ backend (trang, bài viết, danh mục) theo ngôn ngữ của request.
 * Dùng bởi: các page.tsx và layout.tsx trong app/(site), SectionRenderer, sections/_shared, src/app/sitemap.ts.
 * Lưu ý: dữ liệu cache 60 giây theo tag ("pages", "blog-posts"); lỗi API thì trả null / [] để trang tự dùng bản dự phòng.
 * Mọi hàm đọc theo ngôn ngữ của request (getSiteLang); sitemap.ts chạy ngoài request nên phải truyền lang tường minh.
 * Tiếng Việt gửi ?lang=vi, backend gộp bản dịch (ô chưa dịch giữ tiếng Anh). hasVietnameseTranslation cho biết bài / trang đã có bản dịch
 * chưa: chưa có thì bản /vi đặt noindex và không vào sitemap, tránh Google coi là nội dung trùng.
 * Chỉ dùng phía server (đọc header ngôn ngữ); client cần URL ảnh thì dùng media-url.ts.
 */
import { ApiError, apiFetch } from "@/api/api-fetch";
import { DEFAULT_LANG, type Lang } from "@/config/i18n";
import type { BlogCategory, BlogPost, CmsPage, Paginated, Translations } from "@/types/cms";
import { getSiteLang } from "./site-lang";

const CMS_REVALIDATE_SECONDS = 60;

function buildCmsRequestInit(tag: string) {
  return {
    next: {
      revalidate: CMS_REVALIDATE_SECONDS,
      tags: [tag],
    },
  };
}

export type BlogPostQuery = {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: number;
};

async function withLang(path: string, lang?: Lang): Promise<string> {
  const resolvedLang = lang ?? (await getSiteLang());
  if (resolvedLang === DEFAULT_LANG) return path;
  return `${path}${path.includes("?") ? "&" : "?"}lang=${resolvedLang}`;
}

export async function getCmsPage(slug: string, lang?: Lang): Promise<CmsPage | null> {
  try {
    return await apiFetch<CmsPage | null>(
      await withLang(`client/pages/${encodeURIComponent(slug)}`, lang),
      buildCmsRequestInit("pages"),
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    return null;
  }
}

export async function getBlogPosts(
  query: BlogPostQuery = {},
  lang?: Lang,
): Promise<Paginated<BlogPost> | null> {
  const params = new URLSearchParams({
    page: String(query.page ?? 1),
    limit: String(query.limit ?? 12),
    orderBy: JSON.stringify([{ publishedAt: "DESC" }]),
  });
  if (query.search) params.set("search", query.search);
  if (query.categoryId) params.set("categoryId", String(query.categoryId));

  try {
    return await apiFetch<Paginated<BlogPost>>(
      await withLang(`client/blog-posts?${params.toString()}`, lang),
      buildCmsRequestInit("blog-posts"),
    );
  } catch {
    return null;
  }
}

export async function getBlogPost(slug: string, lang?: Lang): Promise<BlogPost | null> {
  try {
    return await apiFetch<BlogPost | null>(
      await withLang(`client/blog-posts/slug/${encodeURIComponent(slug)}`, lang),
      buildCmsRequestInit("blog-posts"),
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    return null;
  }
}

export async function getBlogCategories(lang?: Lang): Promise<BlogCategory[]> {
  try {
    return await apiFetch<BlogCategory[]>(
      await withLang("client/blog-categories", lang),
      buildCmsRequestInit("blog-posts"),
    );
  } catch {
    return [];
  }
}

export function hasVietnameseTranslation(entity: { translations?: Translations } | null | undefined): boolean {
  const vietnamese = entity?.translations?.vi;
  return Boolean(vietnamese && Object.keys(vietnamese).length > 0);
}

export function buildSectionMap(page: CmsPage | null) {
  const sectionsByKey = new Map<string, CmsPage["sections"][number]>();
  for (const section of page?.sections ?? []) {
    if (section.isActive !== false) sectionsByKey.set(section.sectionKey, section);
  }
  return sectionsByKey;
}
