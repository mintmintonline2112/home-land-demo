"use client";

/**
 * Link nội bộ của site tự thêm tiền tố /vi khi khách đang xem bản tiếng Việt (link ngoài, /uploads, mailto, tel giữ nguyên).
 * Dùng bởi: mọi component của app/(site) thay cho next/link (ui.tsx, Header, Footer, thẻ nhà, thẻ bài viết, section…).
 * Lưu ý: href truyền vào luôn là đường dẫn tiếng Anh từ siteRoutes / CMS; đừng tự ghép /vi trước khi truyền.
 */
import Link from "next/link";
import type { ComponentProps } from "react";
import { localizeHref } from "@/config/i18n";
import { useSiteLang } from "./SiteLangProvider";

export function SiteLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  return <Link href={localizeHref(href, useSiteLang())} {...props} />;
}
