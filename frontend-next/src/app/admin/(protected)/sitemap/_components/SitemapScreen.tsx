'use client';

/**
 * Màn Admin → SEO → Sitemap & IndexNow: địa chỉ /sitemap.xml và số URL theo loại (tiếng Anh + bản /vi), nút làm mới sitemap ngay,
 * hướng dẫn gửi sitemap cho Google Search Console, khối IndexNow tự báo Bing.
 * Dùng bởi: sitemap/page.tsx.
 * Lưu ý: sitemap tự sinh từ dữ liệu (trang, nhà đang hiện, bài đã đăng, chuyên mục), tự cập nhật tối đa sau 1 giờ; nút làm mới để thấy ngay.
 * Google không nhận "ping" sitemap nữa (từ 2023): chỉ cần gửi sitemap một lần trong Search Console, Google tự đọc lại định kỳ.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Copy, ExternalLink, RefreshCw } from 'lucide-react';
import { getErrorMessage } from '@/app/admin/_lib/api-error';
import { IndexNowPanel } from '@/app/admin/(protected)/sitemap/_components/IndexNowPanel';
import {
  describeRevalidateError,
  fetchSitemapSummary,
  seoService,
  SEO_QUERY_KEY,
} from '@/app/admin/(protected)/sitemap/_lib/seo.service';
import { adminRoutes } from '@/config/routes';
import { env } from '@/config/env';

const SITEMAP_SUMMARY_QUERY_KEY = [...SEO_QUERY_KEY, 'sitemap-summary'] as const;
const SEARCH_CONSOLE_SITEMAPS_URL = 'https://search.google.com/search-console/sitemaps';

export function SitemapScreen() {
  const queryClient = useQueryClient();
  const [isRegenerating, setIsRegenerating] = useState(false);
  const sitemapUrl = `${env.siteUrl}/sitemap.xml`;
  const { data: summary, isLoading, error } = useQuery({
    queryKey: SITEMAP_SUMMARY_QUERY_KEY,
    queryFn: fetchSitemapSummary,
  });

  async function handleRegenerate() {
    setIsRegenerating(true);
    try {
      const result = await seoService.regenerateSitemap();
      if (!result.ok) {
        toast.error(describeRevalidateError(result));
        return;
      }
      await queryClient.invalidateQueries({ queryKey: SITEMAP_SUMMARY_QUERY_KEY });
      toast.success('Đã làm mới sitemap');
    } catch (caughtError) {
      toast.error(getErrorMessage(caughtError));
    } finally {
      setIsRegenerating(false);
    }
  }

  async function handleCopySitemapUrl() {
    try {
      await navigator.clipboard.writeText(sitemapUrl);
      toast.success('Đã chép địa chỉ sitemap');
    } catch {
      toast.error('Không chép được, hãy chọn và chép tay');
    }
  }

  return (
    <div className="st-screen">
      <div className="adm-page-header is-row">
        <div>
          <h1 className="adm-page-title">Sitemap &amp; IndexNow</h1>
          <p className="adm-page-subtitle">Sitemap tự sinh từ trang, nhà đăng bán, bài viết (cả bản tiếng Việt) và tự báo công cụ tìm kiếm</p>
        </div>
        <a href={sitemapUrl} target="_blank" rel="noopener" className="adm-btn adm-btn--sm">
          <ExternalLink size={14} />
          Mở sitemap.xml
        </a>
      </div>

      <section className="gf-card st-section">
        <h2 className="st-section-title">Sitemap</h2>
        <p className="gf-hint">
          Website tự đưa vào sitemap mọi trang chính, nhà đang hiện, bài viết đã đăng và chuyên mục, mỗi trang kèm bản /vi (bài chưa dịch thì
          chỉ có bản tiếng Anh). Thêm / sửa nội dung thì sitemap tự cập nhật trong vòng 1 giờ; bấm &ldquo;Làm mới sitemap&rdquo; để cập nhật ngay.
        </p>
        <ul className="seo-links">
          <li>
            <span>
              <strong>Địa chỉ sitemap</strong>
              <small>{sitemapUrl}</small>
            </span>
            <button type="button" className="adm-btn adm-btn--sm" onClick={handleCopySitemapUrl}>
              <Copy size={14} />
              Chép
            </button>
          </li>
          <li>
            <span>
              <strong>Số URL hiện có</strong>
              <small>
                {isLoading
                  ? 'đang đọc…'
                  : error
                    ? getErrorMessage(error)
                    : summary
                      ? `${summary.total} URL (${summary.vietnamese} bản tiếng Việt) · ${summary.groups
                          .map((group) => `${group.label}: ${group.count}`)
                          .join(' · ')}`
                      : '—'}
              </small>
            </span>
            <button
              type="button"
              className="adm-btn adm-btn--sm adm-btn--primary"
              onClick={handleRegenerate}
              disabled={isRegenerating}
            >
              {isRegenerating ? <span className="adm-spin" /> : <RefreshCw size={14} />}
              Làm mới sitemap
            </button>
          </li>
        </ul>
      </section>

      <section className="gf-card st-section">
        <h2 className="st-section-title">Google Search Console</h2>
        <p className="gf-hint">
          Google không nhận báo tự động (IndexNow hay &ldquo;ping&rdquo; sitemap); Google tự đọc lại sitemap định kỳ sau khi bạn gửi một lần:
        </p>
        <ol className="gf-hint">
          <li>
            Xác minh website: dán mã google-site-verification ở <a href={adminRoutes.trackingCodes}>SEO → Mã theo dõi</a>, rồi bấm
            &ldquo;Xác minh&rdquo; trong Search Console.
          </li>
          <li>Vào Search Console → Sitemaps, dán địa chỉ sitemap ở trên và bấm Gửi.</li>
          <li>Bài / nhà mới cần lên Google nhanh: dùng ô &ldquo;Kiểm tra URL&rdquo; trong Search Console rồi bấm &ldquo;Yêu cầu lập chỉ mục&rdquo;.</li>
        </ol>
        <ul className="seo-links">
          <li>
            <span>
              <strong>Mở Search Console → Sitemaps</strong>
              <small>{SEARCH_CONSOLE_SITEMAPS_URL}</small>
            </span>
            <a href={SEARCH_CONSOLE_SITEMAPS_URL} target="_blank" rel="noopener" className="adm-btn adm-btn--sm">
              <ExternalLink size={14} />
              Mở
            </a>
          </li>
        </ul>
      </section>

      <IndexNowPanel />
    </div>
  );
}
