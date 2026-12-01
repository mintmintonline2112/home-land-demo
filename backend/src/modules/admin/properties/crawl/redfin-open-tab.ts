import { BadRequestException } from '@nestjs/common';
import type { Page } from 'playwright-core';
import { CALIFORNIA_PLACES } from '../california-places';
import type { PropertyType } from '../entities/property.entity';
import type { CrawledListing } from './crawled-listing';

const propertyTypes: Record<string, PropertyType> = {
  condo: 'condo', condominium: 'condo', 'condo/co-op': 'condo', townhouse: 'townhouse', townhome: 'townhouse',
  'single family': 'house', 'single family home': 'house', 'single family residence': 'house', house: 'house',
};

const statuses: Record<string, string> = {
  'for sale': 'For Sale', active: 'For Sale', pending: 'Pending', 'under contract': 'Pending',
  contingent: 'Pending', 'coming soon': 'Coming Soon',
};

export function redfinHomeId(pathname: string): string | undefined {
  return /^\/CA\/(?:[^/]+\/)+home\/(\d{1,20})\/?$/i.exec(pathname)?.[1];
}

type RedfinSnapshot = { heading: string; summary: string; facts: string; pageTitle: string; photoUrls: string[] };

export function parseRedfinOpenTab(sourceUrl: string, snapshot: RedfinSnapshot): CrawledListing {
  const sourceKey = redfinHomeId(new URL(sourceUrl).pathname);
  const address = /^(.+),\s*([^,]+),\s*CA\s+(\d{5}(?:-\d{4})?)$/i.exec(snapshot.heading.replace(/\s+/g, ' ').trim());
  const summary = snapshot.summary.replace(/[\t\u00a0]+/g, ' ');
  const soldAmount = /^\s*sold for\s+\$([\d,]+)\s*$/im.exec(summary)?.[1];
  const statusLabel = /^\s*(for sale|active|pending|under contract|contingent|coming soon)\s*$/im.exec(summary)?.[1].toLowerCase();
  const status = soldAmount ? 'Sold' : statusLabel ? statuses[statusLabel] : null;
  const priceText = soldAmount ?? /^\s*\$([\d,]+)\s*$/m.exec(summary)?.[1];
  const price = Number(priceText?.replace(/,/g, ''));
  const typeText = /\b(condo\/co-op|condominium|condo|townhouse|townhome|single[ -]family(?: residence| home)?|house)\s+property type\b/i.exec(snapshot.facts)?.[1];
  const type = typeText ? propertyTypes[typeText.toLowerCase().replace(/-/g, ' ')] : undefined;
  const validPrice = Number.isInteger(price) && price > 0 && price <= 4294967295;
  if (!sourceKey || !address || !validPrice || !status || !type) {
    const missing = [!address && 'địa chỉ California', !validPrice && 'giá', !status && 'trạng thái', !type && 'loại nhà', !sourceKey && 'mã tin'].filter(Boolean);
    throw new BadRequestException(`Không xác nhận được ${missing.join(', ')} từ tab Redfin. Hãy mở phần tổng quan của tin.`);
  }
  const [, street, city, zip] = address;
  const title = `${street}, ${city}`.slice(0, 255);
  const data: CrawledListing['data'] = {
    title, address: street.slice(0, 255), city: city.slice(0, 120), state: 'CA', zip, price, type, status,
    region: CALIFORNIA_PLACES[city]?.region ?? 'california', source: 'redfin', sourceKey, sourceUrl,
  };
  const listingId = /\bMLS\s*#\s*([\w-]+)/i.exec(snapshot.pageTitle + '\n' + snapshot.facts)?.[1];
  if (listingId) data.listingId = listingId.slice(0, 40);
  const year = /\b(\d{4})\s+year built\b/i.exec(snapshot.facts)?.[1];
  if (year && Number(year) >= 1000) data.yearBuilt = Number(year);
  for (const [field, pattern, max] of [
    ['beds', /\b(\d+)\s*(?:beds?|bd)\b/i, 255],
    ['baths', /\b(\d+(?:\.\d+)?)\s*(?:baths?|ba)\b/i, 255],
    ['sqft', /\b([\d,]+)\s*(?:sq\.?\s*ft\.?|sqft)\b/i, 4294967295],
  ] as const) {
    const value = Number(pattern.exec(summary)?.[1].replace(/,/g, ''));
    if (Number.isFinite(value) && value >= 0 && value <= max) data[field] = value;
  }
  const photos = snapshot.photoUrls.filter((value) => {
    try {
      const photo = new URL(value);
      return photo.origin === 'https://ssl.cdn-redfin.com' && !photo.username && !photo.password && value.length <= 2048;
    } catch { return false; }
  });
  if (photos.length) data.images = [...new Set(photos)].slice(0, 40).map((src) => ({ src, alt: title }));
  return { sourceKey, sourceUrl, data };
}

export async function readRedfinSnapshot(page: Page): Promise<RedfinSnapshot> {
  return page.getByRole('heading', { level: 1, name: /,\s*CA\s+\d{5}/i }).first().evaluate((element) => {
    const heading = (element as HTMLElement).innerText;
    const normalize = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();
    const address = normalize(heading);
    const body = document.body.innerText;
    const headingIndex = body.indexOf(heading);
    const overview = headingIndex >= 0 ? body.slice(Math.max(0, headingIndex - 1100), headingIndex + 10500) : body.slice(0, 14000);
    const facts = overview.split(/payment calculator|nearby open houses|similar homes/i)[0];
    const summary = facts.split(/about this home|property type/i)[0];
    const photoUrls = Array.from(document.images).filter((image) => {
      const alt = normalize(image.alt);
      return image.naturalWidth > 0 && image.getClientRects().length > 0 &&
        (alt === address || (alt.startsWith(`${address} `) && /^\d+$/.test(alt.slice(address.length + 1))));
    }).map((image) => image.currentSrc);
    return { heading, summary, facts, pageTitle: document.title, photoUrls };
  }, undefined, { timeout: 4000 });
}
