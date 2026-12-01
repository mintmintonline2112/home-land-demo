import { statSync } from 'node:fs';
import { isAbsolute } from 'node:path';

export type BrowserListingSource = {
  host: string;
  executablePath: string;
  imageHosts: Set<string>;
};

function publicHost(value: string | undefined): string | undefined {
  const host = value?.trim().toLowerCase();
  if (!host || !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(host)) return undefined;
  if (/\.(?:local|localhost|internal)$/.test(host) || /(?:^|\.)(?:zillow\.com|zillowstatic\.com|redfin\.com|cdn-redfin\.com)$/.test(host)) return undefined;
  return host;
}

function isExecutableFile(value: string | undefined): value is string {
  if (!value || !isAbsolute(value)) return false;
  try { return statSync(value).isFile(); } catch { return false; }
}

export function getBrowserListingConfiguration(): { source: BrowserListingSource; issue: null } | { source: null; issue: string } {
  const value = process.env.PROPERTY_CRAWL_BROWSER_HOST?.trim();
  const host = publicHost(value);
  const executablePath = process.env.PROPERTY_CRAWL_CHROME_PATH?.trim();
  if (!value) return { source: null, issue: 'Thiếu PROPERTY_CRAWL_BROWSER_HOST. Điền hostname của nguồn listing được cấp quyền.' };
  if (/(?:^|\.)(?:zillow\.com|zillowstatic\.com)$/i.test(value)) {
    return { source: null, issue: 'Với Zillow, hãy mở trang chi tiết trong Chrome Hani và chọn Đọc tin đang mở.' };
  }
  if (/(?:^|\.)(?:redfin\.com|cdn-redfin\.com)$/i.test(value)) {
    return { source: null, issue: 'Với Redfin, hãy mở trang chi tiết trong Chrome Hani và chọn Đọc tin đang mở.' };
  }
  if (!host) return { source: null, issue: 'PROPERTY_CRAWL_BROWSER_HOST phải là hostname, bỏ phần https://, cổng và đường dẫn.' };
  if (/(?:^|\.)example\.(?:com|net|org)$/.test(host)) {
    return { source: null, issue: `${host} là địa chỉ minh họa. Thay PROPERTY_CRAWL_BROWSER_HOST bằng hostname thật của nguồn listing được cấp quyền.` };
  }
  if (!isExecutableFile(executablePath)) {
    return { source: null, issue: 'PROPERTY_CRAWL_CHROME_PATH cần trỏ tới tệp Chrome hoặc Chromium trên máy chạy API.' };
  }
  const imageHosts = new Set([host]);
  for (const value of (process.env.PROPERTY_CRAWL_BROWSER_IMAGE_HOSTS ?? '').split(',')) {
    const imageHost = publicHost(value);
    if (imageHost) imageHosts.add(imageHost);
  }
  return { source: { host, executablePath, imageHosts }, issue: null };
}

export function browserListingUrl(input: string, hosts: ReadonlySet<string>, base?: string): string | null {
  try {
    const url = new URL(input, base);
    if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.port || url.username || url.password) return null;
    url.hash = '';
    return url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}
