/**
 * Chèn mã theo dõi (Admin → Mã theo dõi) vào site public ở 3 vị trí `slot`: head, body-start, body-end.
 * Dùng bởi: chỉ app/(site)/layout.tsx; admin không bao giờ render.
 * Lưu ý: <script> đi qua next/script afterInteractive nên `document.write` không chạy và HTML server chỉ có <link
 * rel="preload">; thẻ xác minh đi qua Metadata `verification` của layout. Chi tiết cách chèn: _components/README.md
 * mục "Mã theo dõi". ID nhúng vào JS inline qua JSON.stringify (lớp thứ hai sau validate của backend).
 */
import Script from "next/script";
import type { CSSProperties } from "react";
import {
  normalizeTrackingCodes,
  splitSnippet,
  type SnippetHeadTag,
  type SnippetScript,
  type TrackingCodes as TrackingCodesConfig,
} from "@/settings/tracking-codes";

const WRAP_STYLE: CSSProperties = { display: "contents" };

const PROP_NAMES: Record<string, string> = {
  class: "className",
  "http-equiv": "httpEquiv",
  crossorigin: "crossOrigin",
  hreflang: "hrefLang",
  referrerpolicy: "referrerPolicy",
  imagesrcset: "imageSrcSet",
  imagesizes: "imageSizes",
  fetchpriority: "fetchPriority",
  charset: "charSet",
};

function toProps(attrs: Record<string, string>): Record<string, string> {
  const props: Record<string, string> = {};
  for (const [name, value] of Object.entries(attrs)) {
    props[PROP_NAMES[name] ?? name] = value;
  }
  return props;
}

function HeadTag({ tag, attrs }: SnippetHeadTag) {
  const props = toProps(attrs);
  return tag === "meta" ? <meta {...props} /> : <link {...props} />;
}

function scriptProps(script: SnippetScript) {
  const props: Record<string, string | boolean> = {};
  for (const [name, value] of Object.entries(script.attrs)) {
    if (name === "src" || name === "id") continue;
    if (name === "async" || name === "defer" || name === "nomodule") props[name] = true;
    else if (name === "crossorigin") props.crossOrigin = value;
    else if (name === "referrerpolicy") props.referrerPolicy = value;
    else if (name === "fetchpriority") props.fetchPriority = value;
    else props[name] = value;
  }
  return props;
}

function SnippetScripts({ prefix, scripts }: { prefix: string; scripts: SnippetScript[] }) {
  return (
    <>
      {scripts.map((script) => {
        const id = script.attrs.id || `${prefix}-${script.index}`;
        const props = scriptProps(script);
        return script.src ? (
          <Script key={id} id={id} src={script.src} strategy="afterInteractive" {...props} />
        ) : (
          <Script
            key={id}
            id={id}
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{ __html: script.inline }}
            {...props}
          />
        );
      })}
    </>
  );
}

function Snippet({ name, html }: { name: string; html: string }) {
  const parts = splitSnippet(html);
  if (!parts.scripts.length && !parts.headTags.length && !parts.markup) return null;
  return (
    <>
      {parts.headTags.map((tag, i) => (
        <HeadTag key={`${name}-tag-${i}`} {...tag} />
      ))}
      <SnippetScripts prefix={`tc-${name}`} scripts={parts.scripts} />
      {parts.markup ? (
        <div data-tracking-codes={name} style={WRAP_STYLE} dangerouslySetInnerHTML={{ __html: parts.markup }} />
      ) : null}
    </>
  );
}

const jsString = (value: string) => JSON.stringify(value);

export function TrackingCodes({
  codes,
  slot,
}: {
  codes: Partial<TrackingCodesConfig> | null | undefined;
  slot: "head" | "body-start" | "body-end";
}) {
  const tc = normalizeTrackingCodes(codes);
  if (!tc.enabled) return null;

  if (slot === "head") {
    return (
      <>
        {tc.gtmId ? (
          <Script
            id="tc-gtm"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${jsString(tc.gtmId)});`,
            }}
          />
        ) : null}
        {tc.ga4Id ? (
          <>
            <Script
              id="tc-ga4-src"
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tc.ga4Id)}`}
              strategy="afterInteractive"
            />
            <Script
              id="tc-ga4"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${jsString(tc.ga4Id)},{anonymize_ip:true});`,
              }}
            />
          </>
        ) : null}
        {tc.facebookPixelId ? (
          <Script
            id="tc-pixel"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${jsString(tc.facebookPixelId)});fbq('track','PageView');`,
            }}
          />
        ) : null}
        <Snippet name="head" html={tc.headCode} />
      </>
    );
  }

  if (slot === "body-start") {
    return (
      <>
        {tc.gtmId ? (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(tc.gtmId)}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
              title="Google Tag Manager"
            />
          </noscript>
        ) : null}
        {tc.facebookPixelId ? (
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              alt=""
              src={`https://www.facebook.com/tr?id=${encodeURIComponent(tc.facebookPixelId)}&ev=PageView&noscript=1`}
            />
          </noscript>
        ) : null}
        <Snippet name="body-start" html={tc.bodyStartCode} />
      </>
    );
  }

  return <Snippet name="body-end" html={tc.bodyEndCode} />;
}
