/**
 * Mã theo dõi & xác minh (/admin/tracking-codes, site_settings key `trackingCodes`): kiểu, luật ID, chuẩn hoá JSON, tách HTML
 * tuỳ chỉnh thành phần App Router chèn được (splitSnippet) và bản xem trước thẻ sẽ chèn cho admin.
 * Dùng bởi: app/(site)/layout.tsx (generateMetadata), layout/TrackingCodes.tsx, admin tracking-codes-screen.tsx, settings.service.ts.
 * Lưu ý: TRACKING_ID_RULES, TRACKING_SNIPPET_MAX (20 KB mỗi ô) khớp backend settings.service.ts (assertValidTrackingCodes); không import từ admin.
 * `enabled: false` tắt GTM / GA4 / Pixel / mã tuỳ chỉnh, thẻ xác minh vẫn giữ. splitSnippet: <script> → next/script afterInteractive,
 * <meta> / <link> → React 19 đưa lên <head>, còn lại là HTML thô trong <div style="display:contents">; bỏ qua nội dung trong <!-- -->.
 */

export interface TrackingCodes {
  enabled: boolean;
  googleSiteVerification: string;
  bingSiteVerification: string;
  yandexVerification: string;
  facebookDomainVerification: string;
  gtmId: string;
  ga4Id: string;
  facebookPixelId: string;
  headCode: string;
  bodyStartCode: string;
  bodyEndCode: string;
}

export type TrackingIdField =
  | "googleSiteVerification"
  | "bingSiteVerification"
  | "yandexVerification"
  | "facebookDomainVerification"
  | "gtmId"
  | "ga4Id"
  | "facebookPixelId";

export type TrackingSnippetField = "headCode" | "bodyStartCode" | "bodyEndCode";

export const EMPTY_TRACKING_CODES: TrackingCodes = {
  enabled: true,
  googleSiteVerification: "",
  bingSiteVerification: "",
  yandexVerification: "",
  facebookDomainVerification: "",
  gtmId: "",
  ga4Id: "",
  facebookPixelId: "",
  headCode: "",
  bodyStartCode: "",
  bodyEndCode: "",
};

export const TRACKING_ID_RULES: Record<
  TrackingIdField,
  { pattern: RegExp; max: number; example: string }
> = {
  googleSiteVerification: { pattern: /^[A-Za-z0-9_=-]+$/, max: 128, example: "AbC123…xyz (43 ký tự)" },
  bingSiteVerification: { pattern: /^[A-Za-z0-9]+$/, max: 64, example: "0123456789ABCDEF0123456789ABCDEF" },
  yandexVerification: { pattern: /^[A-Za-z0-9]+$/, max: 64, example: "0123456789abcdef" },
  facebookDomainVerification: { pattern: /^[A-Za-z0-9]+$/, max: 64, example: "abc123def456…" },
  gtmId: { pattern: /^GTM-[A-Z0-9]+$/, max: 20, example: "GTM-XXXXXXX" },
  ga4Id: { pattern: /^G-[A-Z0-9]+$/, max: 20, example: "G-XXXXXXXXXX" },
  facebookPixelId: { pattern: /^[0-9]+$/, max: 32, example: "123456789012345" },
};

export const TRACKING_SNIPPET_FIELDS: TrackingSnippetField[] = [
  "headCode",
  "bodyStartCode",
  "bodyEndCode",
];

export const TRACKING_SNIPPET_MAX = 20 * 1024;

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function normalizeTrackingCodes(raw: unknown): TrackingCodes {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    enabled: obj.enabled !== false,
    googleSiteVerification: str(obj.googleSiteVerification).trim(),
    bingSiteVerification: str(obj.bingSiteVerification).trim(),
    yandexVerification: str(obj.yandexVerification).trim(),
    facebookDomainVerification: str(obj.facebookDomainVerification).trim(),
    gtmId: str(obj.gtmId).trim(),
    ga4Id: str(obj.ga4Id).trim(),
    facebookPixelId: str(obj.facebookPixelId).trim(),
    headCode: str(obj.headCode),
    bodyStartCode: str(obj.bodyStartCode),
    bodyEndCode: str(obj.bodyEndCode),
  };
}

export function isTrackingCodesEmpty(codes: TrackingCodes): boolean {
  return (Object.keys(codes) as Array<keyof TrackingCodes>).every(
    (key) => key === "enabled" || codes[key].trim() === "",
  );
}

export interface SnippetScript {
  index: number;
  src: string | null;
  inline: string;
  attrs: Record<string, string>;
}

export interface SnippetHeadTag {
  tag: "meta" | "link";
  attrs: Record<string, string>;
}

export interface SplitSnippet {
  scripts: SnippetScript[];
  headTags: SnippetHeadTag[];
  markup: string;
}

const ATTR_RE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

export function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  ATTR_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ATTR_RE.exec(source))) {
    const name = m[1].toLowerCase();
    if (name === "/" || name === "") continue;
    attrs[name] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

export function splitSnippet(html: string): SplitSnippet {
  const scripts: SnippetScript[] = [];
  const headTags: SnippetHeadTag[] = [];
  const source = html ?? "";
  if (!source.trim()) return { scripts, headTags, markup: "" };

  let rest = "";
  let pos = 0;
  const lower = source.toLowerCase();
  while (pos < source.length) {
    const nextComment = lower.indexOf("<!--", pos);
    const nextScript = lower.indexOf("<script", pos);
    if (nextScript === -1) {
      rest += source.slice(pos);
      break;
    }
    if (nextComment !== -1 && nextComment < nextScript) {
      const end = lower.indexOf("-->", nextComment + 4);
      const stop = end === -1 ? source.length : end + 3;
      rest += source.slice(pos, stop);
      pos = stop;
      continue;
    }
    let i = nextScript + 7;
    let quote: string | null = null;
    while (i < source.length) {
      const ch = source[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        break;
      }
      i++;
    }
    if (i >= source.length) {
      rest += source.slice(pos);
      break;
    }
    const openTag = source.slice(nextScript + 7, i);
    const closeAt = lower.indexOf("</script", i + 1);
    const closeGt = closeAt === -1 ? -1 : lower.indexOf(">", closeAt);
    const closeEnd = closeGt === -1 ? source.length : closeGt + 1;
    const inline = closeAt === -1 ? source.slice(i + 1) : source.slice(i + 1, closeAt);
    const attrs = parseAttributes(openTag);
    rest += source.slice(pos, nextScript);
    scripts.push({
      index: scripts.length,
      src: attrs.src ? attrs.src : null,
      inline: attrs.src ? "" : inline.trim(),
      attrs,
    });
    pos = closeEnd;
  }

  const markup = rest
    .replace(/<!--[\s\S]*?-->|<(meta|link)\b([^>]*)>/gi, (whole, tag: string | undefined, attrSource: string | undefined) => {
      if (!tag) return whole;
      headTags.push({ tag: tag.toLowerCase() as "meta" | "link", attrs: parseAttributes(attrSource ?? "") });
      return "";
    })
    .trim();

  return { scripts, headTags, markup };
}

export interface InjectionPreview {
  slot: "head" | "body-start" | "body-end";
  source: string;
  html: string;
  note?: string;
}

const short = (text: string, max = 160) => {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max)}…` : oneLine;
};

function attrsToHtml(attrs: Record<string, string>): string {
  return Object.entries(attrs)
    .map(([k, v]) => (v === "" ? k : `${k}="${v.replace(/"/g, "&quot;")}"`))
    .join(" ");
}

function previewSnippet(
  slot: InjectionPreview["slot"],
  source: string,
  html: string,
): InjectionPreview[] {
  const parts = splitSnippet(html);
  const out: InjectionPreview[] = [];
  for (const tag of parts.headTags) {
    out.push({ slot: "head", source, html: `<${tag.tag} ${attrsToHtml(tag.attrs)}>` });
  }
  for (const script of parts.scripts) {
    const attrs = { ...script.attrs };
    delete attrs.src;
    const extra = attrsToHtml(attrs);
    out.push({
      slot,
      source,
      html: script.src
        ? `<script src="${script.src}"${extra ? ` ${extra}` : ""}></script>`
        : `<script${extra ? ` ${extra}` : ""}>${short(script.inline, 80)}</script>`,
      note: "chạy sau khi trang tải xong (next/script afterInteractive)",
    });
  }
  if (parts.markup) {
    out.push({
      slot,
      source,
      html: short(parts.markup),
      note:
        slot === "head"
          ? "không phải meta/link → đặt ở đầu <body> (style/noscript vẫn hoạt động)"
          : "HTML thô",
    });
  }
  return out;
}

export function previewTrackingInjections(codes: TrackingCodes): InjectionPreview[] {
  const out: InjectionPreview[] = [];
  const verif: Array<[string, string]> = [
    ["google-site-verification", codes.googleSiteVerification],
    ["msvalidate.01", codes.bingSiteVerification],
    ["yandex-verification", codes.yandexVerification],
    ["facebook-domain-verification", codes.facebookDomainVerification],
  ];
  for (const [name, content] of verif) {
    if (content) out.push({ slot: "head", source: "verification", html: `<meta name="${name}" content="${content}">` });
  }
  if (!codes.enabled) return out;
  if (codes.gtmId) {
    out.push({ slot: "head", source: "gtm", html: `<script>(function(w,d,s,l,i){…})(window,document,'script','dataLayer','${codes.gtmId}');</script>` });
    out.push({ slot: "body-start", source: "gtm", html: `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${codes.gtmId}" …></iframe></noscript>` });
  }
  if (codes.ga4Id) {
    out.push({ slot: "head", source: "ga4", html: `<script async src="https://www.googletagmanager.com/gtag/js?id=${codes.ga4Id}"></script>` });
    out.push({ slot: "head", source: "ga4", html: `<script>gtag('config', '${codes.ga4Id}', { anonymize_ip: true });</script>` });
  }
  if (codes.facebookPixelId) {
    out.push({ slot: "head", source: "pixel", html: `<script>fbq('init', '${codes.facebookPixelId}'); fbq('track', 'PageView');</script>` });
    out.push({ slot: "body-start", source: "pixel", html: `<noscript><img src="https://www.facebook.com/tr?id=${codes.facebookPixelId}&ev=PageView&noscript=1"></noscript>` });
  }
  out.push(...previewSnippet("head", "headCode", codes.headCode));
  out.push(...previewSnippet("body-start", "bodyStartCode", codes.bodyStartCode));
  out.push(...previewSnippet("body-end", "bodyEndCode", codes.bodyEndCode));
  return out;
}
