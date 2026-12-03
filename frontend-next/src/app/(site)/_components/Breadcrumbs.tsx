/**
 * Dải đường dẫn trang (Trang chủ / Tìm nhà / …) chữ sáng trên nền navy, link nội bộ tự thêm /vi khi đang xem tiếng Việt.
 * Dùng bởi: PageHero.tsx, trang properties/[slug], trang home-valuation.
 * Lưu ý: server component bất đồng bộ (đọc ngôn ngữ của request), không import vào client component.
 */
import { getSiteLang } from "@/app/(site)/_lib/site-lang";
import { siteMessagesOf } from "@/app/(site)/_lib/site-messages";
import { SiteLink } from "./i18n/SiteLink";

export type Crumb = { label: string; href?: string };

export async function Breadcrumbs({ items }: { items: Crumb[] }) {
  if (items.length === 0) return null;
  const messages = siteMessagesOf(await getSiteLang());
  return (
    <nav aria-label={messages.common.breadcrumb} className="text-sm">
      <ol className="flex flex-wrap items-center gap-2 text-light/70">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden="true" className="text-light/40">/</span> : null}
            {item.href ? (
              <SiteLink href={item.href} className="text-light hover:text-light/80">
                {item.label}
              </SiteLink>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
