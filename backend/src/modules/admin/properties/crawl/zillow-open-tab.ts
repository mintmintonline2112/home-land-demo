import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { chromium, type Page } from 'playwright-core';
import { CALIFORNIA_PLACES } from '../california-places';
import type { PropertyType } from '../entities/property.entity';
import type { Coordinates } from '../property-geocoder.service';
import type { CrawledListing } from './crawled-listing';
import { parseRedfinOpenTab, readRedfinSnapshot, redfinHomeId } from './redfin-open-tab';

const MAX_LISTING_PHOTOS = 40;

function listingTarget(value: string): { url: string; site: 'zillow' | 'redfin'; sourceKey: string } | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
    const site = url.hostname.replace(/^www\./, '').split('.')[0];
    if ((site !== 'zillow' && site !== 'redfin') || ![`${site}.com`, `www.${site}.com`].includes(url.hostname)) return null;
    const id = site === 'redfin' ? redfinHomeId(url.pathname) : /^\/homedetails\/(?:[^/]+\/)?(\d{1,20})_zpid\/?$/.exec(url.pathname)?.[1];
    if (!id) return null;
    url.search = '';
    url.hash = '';
    url.hostname = `www.${site}.com`;
    return { url: url.href, site, sourceKey: site === 'redfin' ? `redfin:${id}` : id };
  } catch { return null; }
}

export function openTabPort(): number | null {
  const port = Number(process.env.PROPERTY_CRAWL_OPEN_TAB_PORT);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
}

export function parseOpenTabListing(url: string, heading: string, summary: string, facts: string, title: string, galleryStatus = '', photoUrls: string[] = [], coordinates: Coordinates | null = null): CrawledListing {
  const text = heading.replace(/\s+/g, ' ').trim();
  const address = /^(.+),\s*([^,]+),\s*CA\s+(\d{5}(?:-\d{4})?)$/i.exec(text);
  const statusText = galleryStatus.trim() || summary;
  const soldPrice = /^sold for[ \t]+\$([\d,]+)[ \t]*$/im.exec(statusText)?.[1];
  const isSold = Boolean(soldPrice) || /^sold$/im.test(statusText);
  const status = isSold ? 'Sold' : /^coming soon$/im.test(statusText) ? 'Coming Soon' : /^for sale$/im.test(statusText) ? 'For Sale' : null;
  const priceText = isSold ? soldPrice : summary.match(/^\s*\$([\d,]+)\s*$/m)?.[1];
  const price = Number(priceText?.replace(/,/g, ''));
  const propertyTypes: Array<[RegExp, PropertyType]> = [[/^town(?:house|home)$/i, 'townhouse'], [/^(condo|condominium)$/i, 'condo'], [/^single[ -]?family(?: residence| home)?$/i, 'house']];
  const type = facts.split(/\r?\n/).map((line) => {
    const label = line.trim().replace(/^(?:property subtype|home type):\s*/i, '').split(',')[0].trim();
    return propertyTypes.find(([pattern]) => pattern.test(label))?.[1];
  }).find((value) => value !== undefined);
  const sourceKey = /\/(\d+)_zpid\/?$/.exec(new URL(url).pathname)?.[1];
  const validPrice = Number.isInteger(price) && price >= 1 && price <= 4294967295;
  if (!address || !validPrice || !status || !type || !sourceKey) {
    const fields = [!address && 'địa chỉ California', !validPrice && (isSold ? 'giá đã bán' : 'giá rao'), !status && 'trạng thái tin', !type && 'loại nhà', !sourceKey && 'mã tin Zillow'].filter(Boolean);
    throw new BadRequestException(`Không xác nhận được ${fields.join(', ')} từ tab Zillow. Hãy kiểm tra trang chi tiết đang mở.`);
  }
  const [, street, city, zip] = address;
  const data: CrawledListing['data'] = {
    title: `${street}, ${city}`.slice(0, 255), address: street.slice(0, 255), city: city.slice(0, 120), state: 'CA', zip,
    price, type, region: CALIFORNIA_PLACES[city]?.region ?? 'california', status,
    source: 'zillow', sourceKey, sourceUrl: url,
    ...coordinates,
  };
  const listingId = /\bMLS\s*#\s*([\w-]+)/i.exec(title)?.[1];
  if (listingId) data.listingId = listingId.slice(0, 40);
  for (const [key, pattern, max] of [['beds', /([\d]+)\s+beds?\b/i, 255], ['baths', /([\d]+(?:\.\d+)?)\s+baths?\b/i, 255], ['sqft', /([\d,]+)\s+sqft\b/i, 4294967295]] as const) {
    const value = Number(pattern.exec(summary)?.[1].replace(/,/g, ''));
    if (Number.isFinite(value) && value >= 0 && value <= max) data[key] = value;
  }
  const built = /\bBuilt in (\d{4})\b/i.exec(facts)?.[1];
  if (built && Number(built) >= 1000) data.yearBuilt = Number(built);
  const images = photoUrls.filter(zillowPhotoUrl);
  if (images.length) data.images = [...new Set(images)].slice(0, MAX_LISTING_PHOTOS).map((src) => ({ src, alt: data.title ?? text }));
  return { sourceKey, sourceUrl: url, data };
}

export function zillowPhotoUrl(src: string): URL | null {
  try {
    const photo = new URL(src);
    if (photo.origin !== 'https://photos.zillowstatic.com' || photo.username || photo.password || src.length > 2048) return null;
    photo.hash = '';
    return photo;
  } catch { return null; }
}

export type OpenTabVerification = { waitingForVerification: true; sourceKey: string };

// Runs in the page. Match the property ID because Zillow can keep the initial
// document while switching listings in the search overlay.
export function readZillowCoordinates(heading: Element, sourceKey: string): Coordinates | null {
  type Home = { zpid?: unknown; latitude?: unknown; longitude?: unknown };
  type ReactNode = { memoizedProps?: { property?: Home }; return?: ReactNode };
  const coordinatesOf = (home?: Home): Coordinates | null => {
    if (!home || String(home.zpid) !== sourceKey) return null;
    const { latitude, longitude } = home;
    if (typeof latitude !== 'number' || typeof longitude !== 'number' ||
        !(latitude >= 32 && latitude <= 42.1 && longitude >= -124.6 && longitude <= -114)) return null;
    return { latitude, longitude };
  };

  const node = heading as unknown as Record<string, ReactNode>;
  const fiberKey = Object.keys(node).find((key) => key.startsWith('__reactFiber$'));
  for (let fiber = fiberKey ? node[fiberKey] : undefined, depth = 0; fiber && depth < 100; fiber = fiber.return, depth++) {
    const coordinates = coordinatesOf(fiber.memoizedProps?.property);
    if (coordinates) return coordinates;
  }

  try {
    const data = JSON.parse(heading.ownerDocument.getElementById('__NEXT_DATA__')?.textContent ?? '{}');
    const cache = data?.props?.pageProps?.componentProps?.gdpClientCache;
    const entries = typeof cache === 'string' ? JSON.parse(cache) : cache;
    for (const entry of Object.values(entries ?? {}) as Array<{ property?: Home } | null>) {
      const coordinates = coordinatesOf(entry?.property);
      if (coordinates) return coordinates;
    }
  } catch { return null; }
  return null;
}

async function readShowcasePhotos(page: Page, hasVerification: () => Promise<boolean>): Promise<string[] | null> {
  const tab = page.getByTestId('persistent-tab-photos').filter({ visible: true }).first();
  if (!await tab.isVisible()) return [];
  if (await hasVerification()) return null;

  const selector = '[data-testid="group-by-room-photos"] button[aria-label^="Expand "] img';
  try {
    await tab.click({ timeout: 4000 });
    await page.waitForFunction((query) => Array.from(document.querySelectorAll<HTMLImageElement>(query))
      .some((image) => image.naturalWidth > 0 && image.getClientRects().length > 0), selector, { timeout: 4000 });
  } catch {
    if (await hasVerification()) return null;
  }
  if (await hasVerification()) return null;
  return page.locator(selector).evaluateAll((images) => images.flatMap((element) => {
    const image = element as HTMLImageElement;
    return image.naturalWidth > 0 && image.getClientRects().length > 0 ? [image.currentSrc] : [];
  }));
}

async function readOpenGallery(page: Page, hasVerification: () => Promise<boolean>): Promise<string[] | null> {
  const gallery = page.getByTestId('styled-vertical-media-wall').filter({ visible: true }).first();
  if (await hasVerification()) return null;
  if (!await gallery.isVisible()) {
    const openPhotos = page.getByRole('button', { name: /^see all(?: \d+)? photos$/i }).filter({ visible: true }).first();
    if (!await openPhotos.isVisible()) return readShowcasePhotos(page, hasVerification);
    try {
      await openPhotos.click({ timeout: 4000 });
      await gallery.waitFor({ state: 'visible', timeout: 4000 });
    } catch {
      if (await hasVerification()) return null;
      throw new BadRequestException('Không mở được bộ ảnh của tin đang xem. Kiểm tra tab Chrome Hani rồi bấm đọc lại.');
    }
  }
  const photos = new Map<number, string>();
  let offset = 0;
  for (let step = 0; step < 30 && photos.size < MAX_LISTING_PHOTOS; step++) {
    if (await hasVerification()) return null;
    const position = await gallery.evaluate((wall, top) => {
      let container = wall.parentElement;
      while (container && getComputedStyle(container).overflowY !== 'auto') container = container.parentElement;
      if (!container) return null;
      container.scrollTo({ top, behavior: 'instant' });
      return { top: container.scrollTop, viewport: container.clientHeight, end: container.scrollHeight - container.clientHeight };
    }, offset, { timeout: 1000 });
    if (!position || !position.viewport) break;
    await page.waitForTimeout(300);
    if (await hasVerification()) return null;
    const tiles = await gallery.locator('[data-testid^="vmw-photo-"]').evaluateAll((nodes) => nodes.flatMap((node) => {
      const image = node.querySelector('img');
      const index = node.getAttribute('data-testid')?.match(/^vmw-photo-(\d+)$/)?.[1];
      return index && image?.naturalWidth && image.currentSrc ? [{ index: Number(index), src: image.currentSrc }] : [];
    }));
    for (const { index, src } of tiles) photos.set(index, src);
    if (position.top >= position.end - 1) break;
    offset = Math.min(position.end, position.top + Math.ceil(position.viewport * 0.75));
  }
  return [...photos.entries()].sort(([first], [second]) => first - second).slice(0, MAX_LISTING_PHOTOS).map(([, src]) => src);
}

export async function readOpenListingTab(port: number, expectedSourceKey?: string): Promise<CrawledListing | OpenTabVerification> {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 4000, noDefaults: true }).catch(() => {
    throw new ServiceUnavailableException('Không kết nối được Chrome Hani. Mở Chrome của bot và kiểm tra cổng CDP local.');
  });
  try {
    const tabs = browser.contexts().flatMap((context) => context.pages()).filter((page) => listingTarget(page.url()));
    if (tabs.length !== 1) throw new BadRequestException('Hãy để đúng một tab chi tiết Zillow hoặc Redfin trong Chrome Hani rồi bấm đọc lại.');
    const page = tabs[0];
    const target = listingTarget(page.url());
    if (!target) throw new BadRequestException('Tab đã đổi trong lúc đọc. Hãy bấm lại trên tin bạn muốn nhập.');
    const { url, site, sourceKey } = target;
    if (expectedSourceKey && sourceKey !== expectedSourceKey) throw new BadRequestException('Tab đã đổi sang tin khác. Hãy bấm Đọc tin đang mở để bắt đầu lại.');
    const hasVerification = async () => {
      const challenge = page.locator('#px-captcha:visible, iframe[title*="captcha" i]:visible').or(
        page.getByText(/Before we continue|Press\s*&\s*Hold to confirm|verify you are human|are you a robot/i),
      ).filter({ visible: true });
      return challenge.first().isVisible();
    };
    if (await hasVerification()) return { waitingForVerification: true, sourceKey };
    if (site === 'redfin') {
      const snapshot = await readRedfinSnapshot(page).catch((): null => null);
      if (listingTarget(page.url())?.url !== url) throw new BadRequestException('Tab đã đổi trong lúc đọc. Hãy bấm lại trên tin bạn muốn nhập.');
      if (await hasVerification()) return { waitingForVerification: true, sourceKey };
      if (!snapshot) throw new BadRequestException('Tab Redfin chưa hiển thị thông tin chi tiết. Hãy mở phần tổng quan rồi thử lại.');
      return parseRedfinOpenTab(url, snapshot);
    }
    const headingLocator = page.locator('h1:visible').first();
    const { heading, summary, facts, title, galleryStatus, photoUrls } = await headingLocator.evaluate((h1) => {
      let element: HTMLElement | null = h1 as HTMLElement;
      let summary = '';
      for (let depth = 0; element && depth < 7; depth++, element = element.parentElement) {
        const text = element.innerText.trim();
        if (text.length > 1200) break;
        summary = text;
        if (/^(for sale|coming soon)$/im.test(summary) && /^\s*\$[\d,]+\s*$/m.test(summary)) break;
      }
      const body = document.body.innerText.slice(0, 22000);
      const overview = (h1.closest('[data-testid="property-overview"]') as HTMLElement | null)?.innerText ?? '';
      const facts = `${overview}\n${body.split(/similar homes|nearby homes|homes you may like/i)[0]}`;
      const badge = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gallery-status-pill"]'))
        .find((candidate) => candidate.getClientRects().length > 0);
      const heading = (h1 as HTMLElement).innerText;
      const street = heading.split(',')[0].trim().toLowerCase();
      const photoUrls = Array.from(document.images).filter((image) =>
        image.naturalWidth > 0 && image.getClientRects().length > 0 &&
        /^\d+(?:st|nd|rd|th) image of /i.test(image.alt) && image.alt.toLowerCase().includes(street),
      ).slice(0, 40).map((image) => image.currentSrc);
      return { heading, summary, facts, title: document.title, galleryStatus: badge?.innerText.trim() ?? '', photoUrls };
    }, undefined, { timeout: 4000 }).catch(() => {
      throw new BadRequestException('Tab Zillow chưa hiển thị thông tin chi tiết. Hãy mở trang tin rồi thử lại.');
    });
    const coordinates = await headingLocator.evaluate(readZillowCoordinates, sourceKey, { timeout: 1500 }).catch((): null => null);
    const galleryPhotos = await readOpenGallery(page, hasVerification);
    if (listingTarget(page.url())?.url !== url) throw new BadRequestException('Tab đã đổi trong lúc đọc. Hãy bấm lại trên tin bạn muốn nhập.');
    if (!galleryPhotos || await hasVerification()) return { waitingForVerification: true, sourceKey };
    return parseOpenTabListing(url, heading, summary, facts, title, galleryStatus, galleryPhotos.length ? galleryPhotos : photoUrls, coordinates);
  } finally {
    await browser.close().catch((): void => undefined);
  }
}
