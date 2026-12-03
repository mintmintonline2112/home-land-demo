'use client';

/**
 * Màn Admin → SEO → Mã theo dõi: thẻ xác minh (Search Console, Bing…), GTM / GA4 / Pixel và mã HTML tuỳ chỉnh cho toàn bộ site public.
 * Dùng bởi: tracking-codes/page.tsx.
 * Lưu ý: lưu vào site_settings key `trackingCodes` qua PUT admin/settings (backend xoá cache settings + revalidate tag `settings`, website
 * đổi ngay); site render ở app/(site)/_components/layout/TrackingCodes.tsx, admin không bao giờ chèn mã. Quyền như Cài đặt.
 * ID được trim + in hoa (GTM / GA) trước khi kiểm tra và xem trước; mọi ô trống và không tắt thì xoá key khỏi DB (null).
 */


import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { getErrorMessage } from '@/app/admin/_lib/api-error';
import { settingsService, SETTINGS_QUERY_KEY } from '@/app/admin/(protected)/settings/_lib/settings.service';
import { env } from '@/config/env';
import {
  EMPTY_TRACKING_CODES,
  isTrackingCodesEmpty,
  normalizeTrackingCodes,
  previewTrackingInjections,
  TRACKING_ID_RULES,
  TRACKING_SNIPPET_FIELDS,
  TRACKING_SNIPPET_MAX,
  type InjectionPreview,
  type TrackingCodes,
  type TrackingIdField,
  type TrackingSnippetField,
} from '@/settings/tracking-codes';

interface IdFieldMeta {
  key: TrackingIdField;
  label: string;
  placeholder: string;
  hint: string;
  where: { label: string; href: string };
  upper?: boolean;
}

const VERIFICATION_FIELDS: IdFieldMeta[] = [
  {
    key: 'googleSiteVerification',
    label: 'Google Search Console',
    placeholder: 'Chuỗi content của thẻ google-site-verification',
    hint: 'Chỉ dán phần content="…", không dán cả thẻ <meta>. Chèn <meta name="google-site-verification">.',
    where: { label: 'Search Console → Cài đặt → Xác minh quyền sở hữu → Thẻ HTML', href: 'https://search.google.com/search-console/ownership' },
  },
  {
    key: 'bingSiteVerification',
    label: 'Bing Webmaster Tools',
    placeholder: 'Mã msvalidate.01 (32 ký tự)',
    hint: 'Chèn <meta name="msvalidate.01">.',
    where: { label: 'Bing Webmaster → Add site → HTML Meta Tag', href: 'https://www.bing.com/webmasters' },
  },
  {
    key: 'yandexVerification',
    label: 'Yandex Webmaster',
    placeholder: 'Mã yandex-verification',
    hint: 'Chèn <meta name="yandex-verification">. Bỏ trống nếu không làm SEO thị trường Nga.',
    where: { label: 'Yandex Webmaster → Site verification → Meta tag', href: 'https://webmaster.yandex.com' },
  },
  {
    key: 'facebookDomainVerification',
    label: 'Facebook (Meta) domain verification',
    placeholder: 'Mã facebook-domain-verification',
    hint: 'Chèn <meta name="facebook-domain-verification">. Cần cho quảng cáo Facebook / chỉnh link preview.',
    where: { label: 'Meta Business Suite → Brand Safety → Domains → Meta-tag Verification', href: 'https://business.facebook.com/settings/owned-domains' },
  },
];

const TAG_FIELDS: IdFieldMeta[] = [
  {
    key: 'gtmId',
    label: 'Google Tag Manager — Container ID',
    placeholder: 'GTM-XXXXXXX',
    hint: 'Chèn đoạn gtm.js ở <head> và <noscript><iframe> ngay sau <body>. Có GTM thì GA4, Pixel… nên cấu hình BÊN TRONG GTM thay vì nhập thêm ở đây (nhập cả hai vẫn được nhưng dễ đếm trùng).',
    where: { label: 'Tag Manager → Admin → Install Google Tag Manager', href: 'https://tagmanager.google.com' },
    upper: true,
  },
  {
    key: 'ga4Id',
    label: 'Google Analytics 4 — Measurement ID',
    placeholder: 'G-XXXXXXXXXX',
    hint: 'Chèn gtag.js + gtag(\'config\', id, { anonymize_ip: true }). Bỏ trống nếu đã gắn GA4 qua GTM.',
    where: { label: 'Analytics → Quản trị → Luồng dữ liệu → Web → Mã đo lường', href: 'https://analytics.google.com' },
    upper: true,
  },
];

const PIXEL_FIELD: IdFieldMeta = {
  key: 'facebookPixelId',
  label: 'Meta (Facebook) Pixel ID',
  placeholder: '123456789012345',
  hint: 'Chèn fbevents.js + fbq(\'init\') + PageView ở <head> và <noscript><img> sau <body>. Bỏ trống nếu Pixel đã gắn qua GTM.',
  where: { label: 'Meta Events Manager → Nguồn dữ liệu → Pixel → Cài đặt → ID', href: 'https://business.facebook.com/events_manager' },
};

const SNIPPET_FIELDS: Array<{ key: TrackingSnippetField; label: string; hint: string; placeholder: string }> = [
  {
    key: 'headCode',
    label: 'Mã trong <head>',
    hint: 'Thẻ <meta>, <link> được đưa lên <head>; <script> chạy sau khi trang tải (không hỗ trợ document.write); <style>/<noscript>/HTML khác đặt ở đầu <body>.',
    placeholder: '<meta name="…" content="…">\n<script src="https://…"></script>',
  },
  {
    key: 'bodyStartCode',
    label: 'Mã ngay sau <body>',
    hint: 'Ví dụ <noscript> của công cụ quảng cáo, khung chat. HTML thô giữ nguyên vị trí; <script> chạy sau khi trang tải.',
    placeholder: '<noscript>…</noscript>',
  },
  {
    key: 'bodyEndCode',
    label: 'Mã trước </body>',
    hint: 'Ví dụ Zalo OA chat, Messenger chat plugin, Hotjar, Tawk.to…',
    placeholder: '<div class="zalo-chat-widget" data-oaid="…"></div>\n<script src="https://sp.zalo.me/plugins/sdk.js"></script>',
  },
];

const SLOT_LABEL: Record<InjectionPreview['slot'], string> = {
  head: '<head>',
  'body-start': 'đầu <body>',
  'body-end': 'cuối <body>',
};

const SOURCE_LABEL: Record<string, string> = {
  verification: 'Xác minh',
  gtm: 'GTM',
  ga4: 'GA4',
  pixel: 'Pixel',
  headCode: 'Mã <head>',
  bodyStartCode: 'Mã đầu body',
  bodyEndCode: 'Mã cuối body',
};

type FieldErrors = Partial<Record<keyof TrackingCodes, string>>;

function cleanAndValidate(form: TrackingCodes): { codes: TrackingCodes; errors: FieldErrors } {
  const codes: TrackingCodes = { ...form };
  const errors: FieldErrors = {};
  const upperKeys = new Set<TrackingIdField>(['gtmId', 'ga4Id']);
  for (const key of Object.keys(TRACKING_ID_RULES) as TrackingIdField[]) {
    let value = form[key].trim();
    if (upperKeys.has(key)) value = value.toUpperCase();
    codes[key] = value;
    if (!value) continue;
    const rule = TRACKING_ID_RULES[key];
    if (value.length > rule.max) errors[key] = `Tối đa ${rule.max} ký tự.`;
    else if (!rule.pattern.test(value)) errors[key] = `Sai định dạng — ví dụ đúng: ${rule.example}.`;
  }
  for (const key of TRACKING_SNIPPET_FIELDS) {
    codes[key] = form[key].replace(/\r\n/g, '\n');
    if (codes[key].length > TRACKING_SNIPPET_MAX) {
      errors[key] = `Quá dài (${(codes[key].length / 1024).toFixed(1)} KB) — tối đa ${TRACKING_SNIPPET_MAX / 1024} KB.`;
    }
  }
  return { codes, errors };
}

function IdField({
  meta,
  value,
  error,
  disabled,
  onChange,
}: {
  meta: IdFieldMeta;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="gf-label" htmlFor={`tc-${meta.key}`}>
        {meta.label}
      </label>
      <input
        id={`tc-${meta.key}`}
        className="gf-control tc-mono"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={meta.placeholder}
        disabled={disabled}
        autoComplete="off"
        spellCheck={false}
        maxLength={TRACKING_ID_RULES[meta.key].max + 8}
      />
      {error ? <p className="gf-error">{error}</p> : null}
      <p className="gf-hint">
        {meta.hint}{' '}
        <a href={meta.where.href} target="_blank" rel="noopener" className="tc-where">
          Lấy mã ở: {meta.where.label}
          <ExternalLink size={11} />
        </a>
      </p>
    </div>
  );
}

export function TrackingCodesScreen() {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<TrackingCodes>(EMPTY_TRACKING_CODES);
  const [errors, setErrors] = useState<FieldErrors>({});

  const { data, isLoading } = useQuery({
    queryKey: [...SETTINGS_QUERY_KEY],
    queryFn: () => settingsService.get(),
  });

  useEffect(() => {
    if (!data) return;
    setForm(normalizeTrackingCodes(data.trackingCodes));
    setErrors({});
  }, [data]);

  const set = <K extends keyof TrackingCodes>(key: K, value: TrackingCodes[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const preview = useMemo(() => previewTrackingInjections(cleanAndValidate(form).codes), [form]);

  async function handleSave() {
    const { codes, errors: found } = cleanAndValidate(form);
    setErrors(found);
    const firstError = Object.values(found).find(Boolean);
    if (firstError) {
      toast.error(`Chưa lưu: ${firstError}`);
      return;
    }
    setSaving(true);
    try {
      const payload = { trackingCodes: codes.enabled && isTrackingCodesEmpty(codes) ? null : codes };
      await settingsService.update(payload);
      await queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY });
      toast.success('Đã lưu — website cập nhật ngay (mở trang chủ, xem nguồn để kiểm tra)');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const disabled = isLoading || saving;

  return (
    <div className="st-screen">
      <div className="adm-page-header is-row">
        <div>
          <h1 className="adm-page-title">Mã theo dõi &amp; xác minh</h1>
          <p className="adm-page-subtitle">
            Google Tag Manager, Analytics, Pixel, thẻ xác minh và mã tuỳ chỉnh cho toàn bộ website
          </p>
        </div>
        <a href={`${env.siteUrl}/`} target="_blank" rel="noopener" className="adm-btn adm-btn--sm">
          <ExternalLink size={14} />
          Mở website
        </a>
      </div>

      <div className="tc-warning" role="alert">
        <AlertTriangle size={20} aria-hidden="true" />
        <div>
          <strong>Chỉ dán mã từ nguồn tin cậy (Google, Meta, Zalo, nhà cung cấp chat…).</strong>
          Mã ở đây được chèn nguyên văn vào mọi trang public. Mã sai hoặc độc hại có thể làm hỏng website,
          làm chậm trang hoặc đánh cắp dữ liệu khách truy cập. Nếu website gặp lỗi sau khi lưu, bật
          &ldquo;Tạm tắt toàn bộ mã&rdquo; rồi lưu lại.
        </div>
      </div>

      <section className="gf-card st-section">
        <label className="gf-check st-feature">
          <input
            type="checkbox"
            checked={!form.enabled}
            onChange={(e) => set('enabled', !e.target.checked)}
            disabled={disabled}
          />
          <span>
            <strong>Tạm tắt toàn bộ mã</strong>
            <small>
              Ngừng chèn GTM / GA4 / Pixel / mã tuỳ chỉnh mà không phải xoá cấu hình. Thẻ xác minh
              (Search Console, Bing…) vẫn được giữ để không mất quyền sở hữu.
            </small>
          </span>
        </label>
      </section>

      <section className="gf-card st-section">
        <h2 className="st-section-title">Xác minh (Search Console, Bing, Yandex, Facebook)</h2>
        <p className="gf-hint">
          Mỗi ô là một thẻ <code>&lt;meta&gt;</code> trong <code>&lt;head&gt;</code>. Sau khi lưu, quay lại
          công cụ tương ứng và bấm &ldquo;Xác minh&rdquo;. Chèn trên mọi trang public, không chèn ở /admin.
        </p>
        <div className="tc-grid is-2">
          {VERIFICATION_FIELDS.map((meta) => (
            <IdField
              key={meta.key}
              meta={meta}
              value={form[meta.key]}
              error={errors[meta.key]}
              disabled={disabled}
              onChange={(v) => set(meta.key, v)}
            />
          ))}
        </div>
      </section>

      <section className="gf-card st-section">
        <h2 className="st-section-title">Google Tag Manager / Analytics</h2>
        <div className="tc-grid is-2">
          {TAG_FIELDS.map((meta) => (
            <IdField
              key={meta.key}
              meta={meta}
              value={form[meta.key]}
              error={errors[meta.key]}
              disabled={disabled}
              onChange={(v) => set(meta.key, v)}
            />
          ))}
        </div>
      </section>

      <section className="gf-card st-section">
        <h2 className="st-section-title">Facebook Pixel</h2>
        <IdField
          meta={PIXEL_FIELD}
          value={form.facebookPixelId}
          error={errors.facebookPixelId}
          disabled={disabled}
          onChange={(v) => set('facebookPixelId', v)}
        />
      </section>

      <section className="gf-card st-section">
        <h2 className="st-section-title">Mã tuỳ chỉnh (head / đầu body / cuối body)</h2>
        <p className="gf-hint">
          Dán nguyên đoạn HTML nhà cung cấp đưa (Zalo OA, Messenger, Hotjar, Tawk.to, mã xác minh
          khác…). Website tự tách: <code>&lt;script&gt;</code> chạy bằng next/script sau khi trang tải
          (giữ src / async / defer / type / id), <code>&lt;meta&gt;</code> &amp; <code>&lt;link&gt;</code> lên{' '}
          <code>&lt;head&gt;</code>, phần HTML còn lại giữ nguyên. Không hỗ trợ <code>document.write</code>.
          Tối đa {TRACKING_SNIPPET_MAX / 1024} KB mỗi ô.
        </p>
        {SNIPPET_FIELDS.map((meta) => {
          const over = form[meta.key].length > TRACKING_SNIPPET_MAX;
          return (
            <div key={meta.key}>
              <label className="gf-label" htmlFor={`tc-${meta.key}`}>
                {meta.label}
              </label>
              <textarea
                id={`tc-${meta.key}`}
                className="gf-control tc-code"
                rows={6}
                value={form[meta.key]}
                onChange={(e) => set(meta.key, e.target.value)}
                placeholder={meta.placeholder}
                disabled={disabled}
                spellCheck={false}
              />
              {errors[meta.key] ? <p className="gf-error">{errors[meta.key]}</p> : null}
              <p className={`gf-hint tc-count${over ? ' is-over' : ''}`}>
                {meta.hint} · {(form[meta.key].length / 1024).toFixed(1)} / {TRACKING_SNIPPET_MAX / 1024} KB
              </p>
            </div>
          );
        })}
      </section>

      <section className="gf-card st-section">
        <h2 className="st-section-title">Xem trước thẻ sẽ chèn</h2>
        <p className="gf-hint">
          Danh sách (chỉ đọc) những gì website sẽ chèn sau khi lưu, tính từ giá trị đang nhập.
          {!form.enabled ? ' Đang tạm tắt: chỉ còn thẻ xác minh.' : ''}
        </p>
        {preview.length === 0 ? (
          <p className="tc-empty">Chưa có gì để chèn — điền ID hoặc dán mã ở các mục trên.</p>
        ) : (
          <ul className="tc-preview">
            {preview.map((item, index) => (
              <li key={index}>
                <span className="tc-slot" title={`Vị trí: ${SLOT_LABEL[item.slot]}`}>
                  {SLOT_LABEL[item.slot]}
                </span>
                <span>
                  <code>{item.html}</code>
                  <small>
                    {SOURCE_LABEL[item.source] ?? item.source}
                    {item.note ? ` · ${item.note}` : ''}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="st-savebar">
        <button type="button" className="adm-btn adm-btn--primary" onClick={handleSave} disabled={disabled}>
          {saving && <span className="adm-spin" />}
          Lưu mã theo dõi
        </button>
      </div>
    </div>
  );
}
