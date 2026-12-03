'use client';

/**
 * Khối IndexNow trên màn Sitemap: website có đang tự báo Bing khi đăng / sửa bài viết, trang, nhà đăng bán không, kết quả lần gửi gần nhất,
 * và nút gửi toàn bộ URL trong sitemap một lần (dùng khi mới bật hoặc sau khi sửa hàng loạt).
 * Dùng bởi: sitemap/_components/SitemapScreen.tsx.
 * Lưu ý: backend chỉ bật khi FRONTEND_URL là tên miền thật (https), máy dev luôn hiện "Chưa bật". Lần gửi đầu có thể nhận 202
 * (Bing chưa kịp đọc file khoá) là bình thường.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ExternalLink, Send } from 'lucide-react';
import { getErrorMessage } from '@/app/admin/_lib/api-error';
import { seoService, SEO_QUERY_KEY } from '@/app/admin/(protected)/sitemap/_lib/seo.service';

const INDEXNOW_QUERY_KEY = [...SEO_QUERY_KEY, 'indexnow'] as const;

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN');
}

export function IndexNowPanel() {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: status, isLoading } = useQuery({
    queryKey: INDEXNOW_QUERY_KEY,
    queryFn: () => seoService.getIndexNowStatus(),
  });

  async function handleSubmitAll() {
    setIsSubmitting(true);
    try {
      const result = await seoService.submitAllToIndexNow();
      if (result.ok) toast.success(`Đã gửi ${result.count} URL cho Bing (IndexNow): ${result.message}`);
      else toast.error(`IndexNow chưa nhận: ${result.message}`);
      await queryClient.invalidateQueries({ queryKey: INDEXNOW_QUERY_KEY });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const lastSubmission = status?.lastSubmission;

  return (
    <section className="gf-card st-section">
      <h2 className="st-section-title">IndexNow (Bing, Yandex)</h2>
      <p className="gf-hint">
        Mỗi khi đăng hoặc sửa bài viết, trang, nhà đăng bán (kể cả ẩn / hiện nhà), website tự báo Bing (và Yandex, Seznam…) qua IndexNow
        sau khoảng 20 giây, kèm bản tiếng Việt /vi. Không cần gửi URL tay trong Bing Webmaster Tools.
      </p>
      <ul className="seo-links">
        <li>
          <span>
            <strong>Trạng thái</strong>
            <small>
              {isLoading
                ? 'đang đọc…'
                : status?.enabled
                  ? `Đang bật cho ${status.host}`
                  : 'Chưa bật: backend cần FRONTEND_URL là tên miền thật (https://…)'}
            </small>
          </span>
          {status?.keyLocation ? (
            <a href={status.keyLocation} target="_blank" rel="noopener" className="adm-btn adm-btn--sm">
              <ExternalLink size={14} />
              File khoá
            </a>
          ) : null}
        </li>
        <li>
          <span>
            <strong>Lần gửi gần nhất</strong>
            <small>
              {lastSubmission
                ? `${formatTime(lastSubmission.at)} · ${lastSubmission.trigger === 'all' ? 'gửi tất cả' : 'tự động'} · ${lastSubmission.count} URL · ${lastSubmission.message}`
                : 'Chưa gửi lần nào'}
            </small>
          </span>
          <button
            type="button"
            className="adm-btn adm-btn--sm adm-btn--primary"
            onClick={handleSubmitAll}
            disabled={isSubmitting || !status?.enabled}
            title="Gửi toàn bộ URL đang có trong /sitemap.xml cho IndexNow"
          >
            {isSubmitting ? <span className="adm-spin" /> : <Send size={14} />}
            Gửi tất cả URL
          </button>
        </li>
      </ul>
    </section>
  );
}
