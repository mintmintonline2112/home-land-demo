/**
 * Tách địa chỉ một dòng ("12 Sendero, Irvine, CA 92603") thành đường / thành phố / ZIP và đọc thông số
 * (giá, phòng ngủ, phòng tắm, sqft, năm xây, loại nhà) từ đoạn chữ dán vào form nhập nhanh.
 * Dùng bởi: properties/_components/PropertyQuickForm.tsx.
 * Lưu ý: danh sách thành phố để nhận ra tên thành phố lấy từ _lib/property-cities.ts.
 */

import {
  BAY_AREA_CITIES,
  ORANGE_COUNTY_CITIES,
  OTHER_CALIFORNIA_CITIES,
} from '@/app/admin/(protected)/properties/_lib/property-cities';

export type ParsedAddress = { street: string; city: string; zip: string };

export type ParsedSpecs = {
  price?: number;
  beds?: number;
  baths?: number;
  sqft?: number;
  yearBuilt?: number;
  type?: 'house' | 'condo' | 'townhouse';
  addressLine?: string;
};

const KNOWN_CITIES = [...ORANGE_COUNTY_CITIES, ...BAY_AREA_CITIES, ...OTHER_CALIFORNIA_CITIES]
  .sort((first, second) => second.length - first.length);

const toNumber = (text: string) => Number(text.replace(/,/g, ''));

function toTitleCase(text: string): string {
  return text.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function parseFullAddress(input: string): ParsedAddress {
  const zip = input.match(/\b(\d{5})(?:-\d{4})?\s*$/)?.[1] ?? '';
  const withoutZip = zip ? input.replace(/\b\d{5}(?:-\d{4})?\s*$/, '') : input;
  const withoutState = withoutZip.replace(/[,\s]+(?:CA|California)[,\s]*$/i, '').replace(/[,\s]+$/, '');
  const parts = withoutState.split(',').map((part) => part.trim()).filter(Boolean);

  if (parts.length >= 2) {
    return { street: parts.slice(0, -1).join(', '), city: toTitleCase(parts[parts.length - 1]), zip };
  }

  const lowered = withoutState.toLowerCase();
  const knownCity = KNOWN_CITIES.find((name) => lowered.endsWith(` ${name.toLowerCase()}`));
  if (knownCity) {
    return { street: withoutState.slice(0, withoutState.length - knownCity.length).trim(), city: knownCity, zip };
  }
  return { street: withoutState.trim(), city: '', zip };
}

function findPrice(text: string): number | undefined {
  const match = text.match(/\$\s?(\d[\d,]*(?:\.\d+)?)\s*([km])?\b/i);
  if (!match) return undefined;
  const multiplier = match[2]?.toLowerCase() === 'm' ? 1_000_000 : match[2]?.toLowerCase() === 'k' ? 1_000 : 1;
  const price = Math.round(toNumber(match[1]) * multiplier);
  return price > 0 ? price : undefined;
}

function findNumberBefore(text: string, unit: RegExp): number | undefined {
  const match = text.match(new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:${unit.source})\\b`, 'i'));
  return match ? toNumber(match[1]) : undefined;
}

function findType(text: string): ParsedSpecs['type'] {
  if (/\btown\s?(?:house|home)s?\b/i.test(text)) return 'townhouse';
  if (/\bcondo(?:minium)?s?\b/i.test(text)) return 'condo';
  if (/\b(?:single[-\s]family|house)\b/i.test(text)) return 'house';
  return undefined;
}

function findAddressLine(text: string): string | undefined {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => /^\d+\s+\S.*,\s*[A-Za-z .]+,?\s*(?:CA|California)\b/i.test(line));
}

export function parseSpecsText(text: string): ParsedSpecs {
  const yearBuilt = text.match(/(?:built(?:\s+in)?|year\s+built:?)\s*(\d{4})\b/i)?.[1];
  return {
    price: findPrice(text),
    beds: findNumberBefore(text, /bds?|beds?|bedrooms?|br/),
    baths: findNumberBefore(text, /ba|baths?|bathrooms?/),
    sqft: findNumberBefore(text, /sq\.?\s?ft|sqft|square\s+feet/),
    yearBuilt: yearBuilt ? Number(yearBuilt) : undefined,
    type: findType(text),
    addressLine: findAddressLine(text),
  };
}
