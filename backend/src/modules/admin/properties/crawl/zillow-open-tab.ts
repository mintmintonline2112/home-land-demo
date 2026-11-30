import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { chromium } from 'playwright-core';
import { CALIFORNIA_PLACES } from '../california-places';
import type { PropertyType } from '../entities/property.entity';
import { type CrawledListing, validateZillowUrl } from './zillow-parser';

function detailUrl(value: string): string | null {
  try {
    const url = new URL(validateZillowUrl(value));
    if (!/^\/homedetails\/(?:[^/]+\/)?\d{1,20}_zpid\/?$/.test(url.pathname)) return null;
    url.search = '';
    return url.href;
  } catch { return null; }
}

export function openTabPort(): number | null {
  const port = Number(process.env.PROPERTY_CRAWL_OPEN_TAB_PORT);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
}

export function parseOpenTabListing(url: string, heading: string, summary: string, facts: string, title: string): CrawledListing {
  const text = heading.replace(/\s+/g, ' ').trim();
  const address = /^(.+),\s*([^,]+),\s*CA\s+(\d{5}(?:-\d{4})?)$/i.exec(text);
  const price = Number(summary.match(/^\s*\$([\d,]+)\s*$/m)?.[1].replace(/,/g, ''));
  const status = /^(for sale|coming soon)$/im.exec(summary)?.[1].toLowerCase();
  const propertyTypes: Array<[RegExp, PropertyType]> = [[/^town(?:house|home)$/im, 'townhouse'], [/^(condo|condominium)$/im, 'condo'], [/^single[ -]?family(?: residence| home)?$/im, 'house']];
  const type = propertyTypes.find(([pattern]) => pattern.test(facts))?.[1];
  const sourceKey = /\/(\d+)_zpid\/?$/.exec(new URL(url).pathname)?.[1];
  if (!address || !Number.isInteger(price) || price < 1 || price > 4294967295 || !status || !type || !sourceKey) {
    throw new BadRequestException('Không đọc được một tin nhà đang bán hoặc sắp mở bán tại California từ tab này. Hãy mở đầy đủ trang chi tiết.');
  }
  const [, street, city, zip] = address;
  const data: CrawledListing['data'] = {
    title: `${street}, ${city}`.slice(0, 255), address: street.slice(0, 255), city: city.slice(0, 120), state: 'CA', zip,
    price, type, region: CALIFORNIA_PLACES[city]?.region ?? 'california', status: status === 'coming soon' ? 'Coming Soon' : 'For Sale',
    source: 'zillow', sourceKey, sourceUrl: url,
  };
  const listingId = /\bMLS\s*#\s*([\w-]+)/i.exec(title)?.[1];
  if (listingId) data.listingId = listingId.slice(0, 40);
  for (const [key, pattern, max] of [['beds', /([\d]+)\s+beds?\b/i, 255], ['baths', /([\d]+(?:\.\d+)?)\s+baths?\b/i, 255], ['sqft', /([\d,]+)\s+sqft\b/i, 4294967295]] as const) {
    const value = Number(pattern.exec(summary)?.[1].replace(/,/g, ''));
    if (Number.isFinite(value) && value >= 0 && value <= max) data[key] = value;
  }
  const built = /\bBuilt in (\d{4})\b/i.exec(facts)?.[1];
  if (built && Number(built) >= 1000) data.yearBuilt = Number(built);
  return { sourceKey, sourceUrl: url, data };
}

export async function readOpenZillowTab(port: number): Promise<CrawledListing> {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 4000, noDefaults: true }).catch(() => {
    throw new ServiceUnavailableException('Không kết nối được Chrome Hani. Mở Chrome của bot và kiểm tra cổng CDP local.');
  });
  try {
    const tabs = browser.contexts().flatMap((context) => context.pages()).filter((page) => detailUrl(page.url()));
    if (tabs.length !== 1) throw new BadRequestException('Hãy để đúng một tab chi tiết Zillow trong Chrome Hani rồi bấm đọc lại.');
    const page = tabs[0];
    const url = detailUrl(page.url());
    if (!url) throw new BadRequestException('Tab đã đổi trong lúc đọc. Hãy bấm lại trên tin bạn muốn nhập.');
    const { heading, summary, facts, title } = await page.locator('h1:visible').first().evaluate((h1) => {
      let element: HTMLElement | null = h1 as HTMLElement;
      let summary = '';
      for (let depth = 0; element && depth < 7; depth++, element = element.parentElement) {
        const text = element.innerText.trim();
        if (text.length > 1200) break;
        summary = text;
        if (/^(for sale|coming soon)$/im.test(summary) && /^\s*\$[\d,]+\s*$/m.test(summary)) break;
      }
      const body = document.body.innerText.slice(0, 22000);
      const facts = body.split(/similar homes|nearby homes|homes you may like/i)[0];
      return { heading: (h1 as HTMLElement).innerText, summary, facts, title: document.title };
    }, undefined, { timeout: 4000 }).catch(() => {
      throw new BadRequestException('Tab Zillow chưa hiển thị thông tin chi tiết. Hãy mở trang tin rồi thử lại.');
    });
    if (detailUrl(page.url()) !== url) throw new BadRequestException('Tab đã đổi trong lúc đọc. Hãy bấm lại trên tin bạn muốn nhập.');
    return parseOpenTabListing(url, heading, summary, facts, title);
  } finally {
    await browser.close().catch((): void => undefined);
  }
}
