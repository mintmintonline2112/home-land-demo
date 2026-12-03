"use client";

/**
 * Truyền ngôn ngữ của trang (en / vi, do server đọc từ URL) xuống mọi client component của site, kèm bộ chữ giao diện tương ứng.
 * Dùng bởi: app/(site)/layout.tsx (bọc toàn site); useSiteLang / useSiteMessages trong client component (Header, form, tìm nhà…), SiteLink.tsx.
 * Lưu ý: không suy ngôn ngữ từ usePathname vì URL /vi/... được middleware rewrite, server và client có thể thấy pathname khác nhau.
 */
import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_LANG, type Lang } from "@/config/i18n";
import { siteMessagesOf } from "@/app/(site)/_lib/site-messages";

const SiteLangContext = createContext<Lang>(DEFAULT_LANG);

export function SiteLangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <SiteLangContext.Provider value={lang}>{children}</SiteLangContext.Provider>;
}

export function useSiteLang(): Lang {
  return useContext(SiteLangContext);
}

export function useSiteMessages() {
  return siteMessagesOf(useContext(SiteLangContext));
}
