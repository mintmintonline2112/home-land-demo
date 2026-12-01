import { createHash } from 'node:crypto';
import type { DeepPartial } from 'typeorm';
import { CALIFORNIA_PLACES } from '../california-places';
import type { Property, PropertyType } from '../entities/property.entity';
import { browserListingUrl } from './browser-listing-source';
import type { CrawledListing } from './crawled-listing';

type JsonObject = Record<string, unknown>;

const objectOf = (value: unknown): JsonObject => value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : {};
const arrayOf = (value: unknown): unknown[] => Array.isArray(value) ? value : [value];
const textOf = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
const termOf = (value: unknown): string => textOf(value).split(/[/#:]/).pop() ?? '';
const typesOf = (node: JsonObject): string[] => arrayOf(node['@type']).map(termOf);

function boundedNumber(value: unknown, min: number, max: number, integer = true): number | undefined {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value.trim()))) return undefined;
  const result = Number(value);
  return result >= min && result <= max && (!integer || Number.isInteger(result)) ? result : undefined;
}

function propertyType(home: JsonObject): PropertyType | undefined {
  const category = textOf(home.accommodationCategory).toLowerCase();
  const types = typesOf(home);
  if (['townhouse', 'townhome'].includes(category)) return 'townhouse';
  if (['condo', 'condominium'].includes(category) || types.includes('Apartment')) return 'condo';
  if (types.includes('House') || types.includes('SingleFamilyResidence')) return 'house';
  return undefined;
}

function readNodes(scripts: string[]): JsonObject[] {
  return scripts.flatMap((script) => {
    try {
      return arrayOf(JSON.parse(script)).flatMap((value) => {
        const node = objectOf(value);
        return [node, ...arrayOf(node['@graph']).map(objectOf)];
      });
    } catch {
      return [];
    }
  });
}

export function parseBrowserListing(scripts: string[], sourceUrl: string, imageHosts: ReadonlySet<string>): CrawledListing | null {
  const nodes = readNodes(scripts);
  const listing = nodes.find((node) => typesOf(node).includes('RealEstateListing'));
  if (!listing) throw new Error('Trang không có dữ liệu RealEstateListing để đọc.');

  const referenced = new Map(nodes.filter((node) => textOf(node['@id'])).map((node) => [textOf(node['@id']), node]));
  const resolve = (value: unknown): JsonObject => {
    const node = objectOf(value);
    return { ...referenced.get(textOf(value) || textOf(node['@id'])), ...node };
  };
  const mainEntity = resolve(listing.mainEntity);
  const offers = arrayOf(listing.offers ?? mainEntity.offers).map(resolve);
  const offer = offers.find((entry) => {
    const sale = termOf(entry.businessFunction);
    const availability = termOf(entry.availability);
    return typesOf(entry).includes('Offer') && sale === 'Sell' && ['InStock', 'PreOrder'].includes(availability) && entry.priceCurrency === 'USD';
  });
  const price = boundedNumber(offer?.price, 1, 4294967295);
  if (!offer || price === undefined) return null;

  const home = resolve(listing.mainEntity ?? offer.itemOffered);
  const address = resolve(home.address);
  const type = propertyType(home);
  const street = textOf(address.streetAddress);
  const city = textOf(address.addressLocality);
  const state = textOf(address.addressRegion).toUpperCase();
  if (!type || !street || !city || !['CA', 'CALIFORNIA'].includes(state)) return null;

  const origin = new URL(sourceUrl).origin;
  const rawId = listing.identifier;
  const listingId = textOf(rawId) || textOf(resolve(rawId).value);
  const sourceKey = createHash('sha256').update(listingId ? `${origin}\n${listingId}` : sourceUrl).digest('hex');
  const title = (textOf(listing.name) || `${street}, ${city}`).slice(0, 255);
  const data: DeepPartial<Property> = {
    title, address: street.slice(0, 255), city: city.slice(0, 120), state: 'CA',
    type, price, region: CALIFORNIA_PLACES[city]?.region ?? 'california',
    status: termOf(offer.availability) === 'PreOrder' ? 'Coming Soon' : 'For Sale',
    source: 'browser', sourceKey, sourceUrl,
  };

  const zip = textOf(address.postalCode);
  const description = textOf(listing.description) || textOf(home.description);
  const broker = textOf(resolve(offer.seller ?? listing.provider).name);
  if (zip) data.zip = zip.slice(0, 10);
  if (listingId) data.listingId = listingId.slice(0, 40);
  if (description) data.description = description.slice(0, 10000);
  if (broker) data.sourceBroker = broker.slice(0, 255);
  const datePosted = textOf(listing.datePosted).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePosted) && Number.isFinite(Date.parse(datePosted)) && new Date(datePosted).toISOString().startsWith(datePosted)) data.listedAt = datePosted;

  const floorSize = resolve(home.floorSize);
  const isSquareFeet = ['FTK', 'SQFT', 'SQ FT', 'FT²', 'SQUARE FEET'].includes(textOf(floorSize.unitCode ?? floorSize.unitText).toUpperCase());
  const dimensions = {
    beds: boundedNumber(home.numberOfBedrooms, 0, 255),
    baths: boundedNumber(home.numberOfBathroomsTotal, 0, 255, false),
    sqft: isSquareFeet ? boundedNumber(floorSize.value, 1, 4294967295) : undefined,
    yearBuilt: boundedNumber(home.yearBuilt, 1000, 9999),
  };
  Object.assign(data, Object.fromEntries(Object.entries(dimensions).filter(([, value]) => value !== undefined)));
  const geo = resolve(home.geo);
  const latitude = Number(geo.latitude ?? NaN);
  const longitude = Number(geo.longitude ?? NaN);
  if (latitude >= 32 && latitude <= 42.1 && longitude >= -124.6 && longitude <= -114) Object.assign(data, { latitude, longitude });

  const images = [...arrayOf(listing.image), ...arrayOf(home.image)].flatMap((image) => {
    const node = resolve(image);
    const url = textOf(node.contentUrl ?? node.url) || textOf(image);
    const src = url && browserListingUrl(url, imageHosts, sourceUrl);
    return src ? [src] : [];
  });
  if (images.length) data.images = [...new Set(images)].slice(0, 40).map((src) => ({ src, alt: title }));
  return { sourceKey, sourceUrl, data };
}
