/**
 * Băng tiêu đề đầu trang nền navy (ảnh nền tùy chọn): eyebrow, tiêu đề h1, đoạn dẫn, đường dẫn trang bắt đầu bằng Trang chủ.
 * Dùng bởi: trang contact, news, [slug] (trang CMS chung).
 * Lưu ý: server component bất đồng bộ (đọc ngôn ngữ để dịch chữ "Home"), không import vào client component.
 */
import type { ReactNode } from "react";
import { getSiteLang } from "@/app/(site)/_lib/site-lang";
import { siteMessagesOf } from "@/app/(site)/_lib/site-messages";
import { siteRoutes } from "@/config/routes";
import { Breadcrumbs, type Crumb } from "./Breadcrumbs";
import { Eyebrow } from "./ui";

export async function PageHero({
  eyebrow,
  title,
  lead,
  crumbs,
  image,
  imagePosition,
}: {
  eyebrow?: ReactNode;
  title?: ReactNode;
  lead?: ReactNode;
  crumbs?: Crumb[];
  image?: string | null;
  imagePosition?: string | null;
}) {
  const messages = siteMessagesOf(await getSiteLang());
  return (
    <section className="relative isolate overflow-hidden bg-navy-900 text-light">
      {image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            className="absolute inset-0 -z-2 h-full w-full object-cover"
            style={imagePosition ? { objectPosition: imagePosition } : undefined}
          />
          <div aria-hidden="true" className="absolute inset-0 -z-1 bg-navy-900/80" />
        </>
      ) : null}
      <div className="site-container py-[clamp(3.5rem,6vw,4.75rem)]">
        {eyebrow ? (
          <Eyebrow gold heading className="reveal">
            {eyebrow}
          </Eyebrow>
        ) : null}
        {title ? (
          <h1 data-headline className="reveal mb-4 text-h1 text-light">
            {title}
          </h1>
        ) : null}
        {lead ? <p className="reveal mb-5 max-w-160 text-lg text-light/80">{lead}</p> : null}
        {crumbs ? (
          <div className="reveal">
            <Breadcrumbs items={[{ label: messages.common.home, href: siteRoutes.home }, ...crumbs]} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
