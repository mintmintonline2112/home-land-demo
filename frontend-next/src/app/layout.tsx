/**
 * Root layout chung cho cả site public lẫn admin: nạp styles/tailwind.css, font Google (Montserrat), metadataBase, viewport.
 * Dùng bởi: Next.js App Router cho mọi trang.
 * Lưu ý: title / description / OG của site nằm ở app/(site)/layout.tsx; admin tự khai (noindex) ở app/admin/layout.tsx.
 * <html lang> theo ngôn ngữ của URL (/vi/... là "vi", xem src/middleware.ts); admin luôn "en".
 */
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { getSiteLang } from "@/app/(site)/_lib/site-lang";
import { env } from "@/config/env";
import { HTML_LANG } from "@/config/i18n";
import "@/styles/tailwind.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await getSiteLang();
  return (
    <html lang={HTML_LANG[lang]}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
