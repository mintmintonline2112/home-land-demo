/**
 * Gọi API Admin → SEO: làm mới sitemap (admin/seo/sitemap/regenerate), trạng thái IndexNow và gửi toàn bộ URL (admin/seo/indexnow…);
 * đếm URL trong /sitemap.xml của chính website; đổi lỗi làm mới thành câu tiếng Việt.
 * Dùng bởi: sitemap/_components/SitemapScreen.tsx, sitemap/_components/IndexNowPanel.tsx.
 * Lưu ý: admin và website cùng tên miền nên đọc /sitemap.xml trực tiếp từ trình duyệt; kiểu khớp backend modules/admin/seo.
 */
import { adminApi } from '@/app/admin/_lib/admin-api';

export const SEO_QUERY_KEY = ['admin', 'seo'] as const;

export interface StorefrontRevalidateResult {
  ok: boolean;
  status?: number;
  reason?: 'not_configured' | 'rejected' | 'unreachable';
  regeneratedAt?: string;
}

export interface IndexNowSubmission {
  at: string;
  count: number;
  ok: boolean;
  status: number | null;
  message: string;
  trigger: 'auto' | 'all';
}

export interface IndexNowStatus {
  enabled: boolean;
  host: string | null;
  keyLocation: string | null;
  sitemapUrl: string | null;
  lastSubmission: IndexNowSubmission | null;
}

export interface SitemapSummary {
  total: number;
  vietnamese: number;
  groups: Array<{ label: string; count: number }>;
}

const SITEMAP_GROUPS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'Nhà đăng bán', pattern: /^\/properties\/[^/?]+\/$/ },
  { label: 'Bài viết', pattern: /^\/news\/[^/?]+\/$/ },
  { label: 'Chuyên mục tin', pattern: /^\/news\/\?category=/ },
  { label: 'Trang chính', pattern: /.*/ },
];

export async function fetchSitemapSummary(): Promise<SitemapSummary> {
  const response = await fetch('/sitemap.xml', { cache: 'no-store' });
  if (!response.ok) throw new Error(`Không đọc được sitemap (HTTP ${response.status})`);
  const xml = await response.text();
  const paths = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) => {
    const url = new URL(match[1].replace(/&amp;/g, '&'));
    return `${url.pathname}${url.search}`;
  });
  const counts = new Map(SITEMAP_GROUPS.map((group) => [group.label, 0]));
  let vietnamese = 0;
  for (const path of paths) {
    const isVietnamese = path === '/vi/' || path.startsWith('/vi/');
    if (isVietnamese) vietnamese += 1;
    const basePath = isVietnamese ? path.slice(3) || '/' : path;
    const group = SITEMAP_GROUPS.find((candidate) => candidate.pattern.test(basePath));
    if (group) counts.set(group.label, (counts.get(group.label) ?? 0) + 1);
  }
  return {
    total: paths.length,
    vietnamese,
    groups: SITEMAP_GROUPS.map((group) => ({ label: group.label, count: counts.get(group.label) ?? 0 })),
  };
}

export const seoService = {
  regenerateSitemap(): Promise<StorefrontRevalidateResult> {
    return adminApi.post<StorefrontRevalidateResult>('admin/seo/sitemap/regenerate');
  },
  getIndexNowStatus(): Promise<IndexNowStatus> {
    return adminApi.get<IndexNowStatus>('admin/seo/indexnow');
  },
  submitAllToIndexNow(): Promise<IndexNowSubmission> {
    return adminApi.post<IndexNowSubmission>('admin/seo/indexnow/submit-all');
  },
};

export function describeRevalidateError(result: StorefrontRevalidateResult): string {
  switch (result.reason) {
    case 'not_configured':
      return 'Backend chưa cấu hình STOREFRONT_URL / REVALIDATE_SECRET nên không gọi được website.';
    case 'rejected':
      return `Website từ chối yêu cầu (HTTP ${result.status ?? '?'}) — kiểm tra REVALIDATE_SECRET hai bên có khớp.`;
    case 'unreachable':
      return 'Không kết nối được tới website (STOREFRONT_URL sai hoặc site đang tắt).';
    default:
      return 'Không làm mới được sitemap.';
  }
}
