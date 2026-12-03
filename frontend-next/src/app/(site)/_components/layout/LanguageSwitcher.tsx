"use client";

/**
 * Nút đổi ngôn ngữ EN / VI trên header: mỗi nút là link thật tới cùng trang ở ngôn ngữ kia (/about/ ↔ /vi/about/), có hreflang cho SEO.
 * Dùng bởi: _components/layout/Header.tsx.
 * Lưu ý: dùng thẻ <a> (tải lại trang) để layout, menu, metadata đều đổi ngôn ngữ; lúc bấm mới ghép thêm ?query và #hash đang có
 * (bộ lọc tìm nhà, trang số…) để không mất trạng thái. usePathname có thể trả đường dẫn đã rewrite nên luôn bỏ /vi rồi ghép lại.
 */
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { HTML_LANG, LANGS, localizeHref, stripLangPrefix, type Lang } from "@/config/i18n";
import { cn } from "@/utils/cn";
import { useSiteLang, useSiteMessages } from "../i18n/SiteLangProvider";

const SHORT_LABEL: Record<Lang, string> = { en: "EN", vi: "VI" };

export function LanguageSwitcher({ className }: { className?: string }) {
  const currentLang = useSiteLang();
  const messages = useSiteMessages();
  const basePath = stripLangPrefix(usePathname() || "/");
  const fullLabel: Record<Lang, string> = { en: messages.language.english, vi: messages.language.vietnamese };

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    event.currentTarget.href += `${window.location.search}${window.location.hash}`;
  }

  return (
    <div role="group" aria-label={messages.language.switcherLabel} className={cn("flex items-center border border-line", className)}>
      {LANGS.map((lang) => {
        const isCurrent = lang === currentLang;
        return (
          <a
            key={lang}
            href={localizeHref(basePath, lang)}
            hrefLang={HTML_LANG[lang]}
            lang={HTML_LANG[lang]}
            title={fullLabel[lang]}
            aria-label={fullLabel[lang]}
            aria-current={isCurrent ? "true" : undefined}
            onClick={isCurrent ? undefined : handleClick}
            className={cn(
              "grid h-9 min-w-10 place-items-center px-2 text-xs max-[640px]:min-w-8 max-[640px]:px-1.5 font-bold tracking-sm transition-colors duration-200 ease-brand",
              isCurrent ? "bg-navy-800 text-light" : "text-ink-soft hover:bg-cream hover:text-navy-900",
            )}
          >
            {SHORT_LABEL[lang]}
          </a>
        );
      })}
    </div>
  );
}
