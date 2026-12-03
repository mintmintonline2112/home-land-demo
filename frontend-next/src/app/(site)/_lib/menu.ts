/**
 * Lấy menu public từ CMS (bảng menu_items, quản lý tại /admin/menus) và dữ liệu menu thả xuống "Blogs" (danh mục + bài mới nhất).
 * Dùng bởi: app/(site)/layout.tsx (truyền vào Header).
 * Lưu ý: lỗi API hoặc menu rỗng thì dùng menu tĩnh SITE_MENU_ITEMS (site-menu.ts). getBlogMenu chỉ giữ vài trường cần cho menu
 * (BLOG_MENU_POST_LIMIT bài mới nhất) để HTML mỗi trang không phình; lỗi API thì trả rỗng, menu Blogs vẫn hiện các tab có sẵn.
 * Nhãn menu đọc theo ngôn ngữ của request (?lang=vi); href giữ đường dẫn tiếng Anh, Header tự thêm /vi qua SiteLink.
 */
import { apiFetch } from "@/api/api-fetch";
import { DEFAULT_LANG } from "@/config/i18n";
import type { BlogMenuData } from "@/app/(site)/_components/layout/BlogMenuPanel";
import { getBlogCategories, getBlogPosts } from "./cms";
import { toMediaUrl } from "./media-url";
import { getSiteLang } from "./site-lang";
import { SITE_MENU_ITEMS, type SiteMenuItem } from "./site-menu";

const BLOG_MENU_POST_LIMIT = 24;

type ApiMenuItem = {
  id: number;
  label: string;
  href: string;
  showSubmenu?: boolean;
  children?: { id: number; label: string; href: string }[];
};

export async function getSiteMenu(): Promise<SiteMenuItem[]> {
  const lang = await getSiteLang();
  try {
    const items = await apiFetch<ApiMenuItem[]>(lang === DEFAULT_LANG ? "client/menu" : `client/menu?lang=${lang}`, {
      next: { revalidate: 60, tags: ["menu"] },
    });
    if (!items?.length) return SITE_MENU_ITEMS;

    return items.map((item) => ({
      key: String(item.id),
      label: item.label,
      href: item.href,
      showSubmenu: item.showSubmenu !== false,
      children: item.children?.length
        ? item.children.map((child) => ({
            label: child.label,
            href: child.href,
          }))
        : undefined,
    }));
  } catch {
    return SITE_MENU_ITEMS;
  }
}

export async function getBlogMenu(): Promise<BlogMenuData> {
  const [categories, posts] = await Promise.all([
    getBlogCategories(),
    getBlogPosts({ limit: BLOG_MENU_POST_LIMIT }),
  ]);
  return {
    categories: categories
      .filter((category) => category.isActive !== false && !category.parentId)
      .map((category) => ({ slug: category.slug, name: category.name })),
    posts: (posts?.data ?? []).map((post) => ({
      slug: post.slug,
      title: post.title,
      coverUrl: toMediaUrl(post.coverImagePath),
      publishedAt: post.publishedAt,
      categorySlug: post.category?.slug ?? null,
    })),
  };
}
