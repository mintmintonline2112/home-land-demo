/**
 * Danh sách thành phố cho ô chọn Thành phố của nhà, chia theo Vùng (Orange County, Bay Area, California khác), và hàm suy Vùng từ
 * tên thành phố / khu phố.
 * Dùng bởi: properties/_components/PropertyForm.tsx (ô Thành phố + Vùng tự theo), properties/_lib/quick-listing.ts (form nhập nhanh).
 * Lưu ý: danh sách trùng với backend/src/modules/admin/properties/property-regions.ts, sửa thì sửa cả hai. Khu phố (Corona del Mar,
 * Anaheim Hills…) không phải thành phố nên không có trong ô chọn, chỉ dùng để nhận ra Vùng của dữ liệu cũ.
 */
import type { GenericSelectOption } from '@/app/admin/_components/generic-form/types';

export type PropertyRegionValue = 'orange-county' | 'bay-area' | 'california';

export const ORANGE_COUNTY_CITIES = [
  'Aliso Viejo', 'Anaheim', 'Brea', 'Buena Park', 'Costa Mesa', 'Cypress', 'Dana Point', 'Fountain Valley', 'Fullerton',
  'Garden Grove', 'Huntington Beach', 'Irvine', 'La Habra', 'La Palma', 'Laguna Beach', 'Laguna Hills', 'Laguna Niguel',
  'Laguna Woods', 'Lake Forest', 'Los Alamitos', 'Mission Viejo', 'Newport Beach', 'Orange', 'Placentia',
  'Rancho Santa Margarita', 'San Clemente', 'San Juan Capistrano', 'Santa Ana', 'Seal Beach', 'Stanton', 'Tustin', 'Villa Park',
  'Westminster', 'Yorba Linda',
];

const ORANGE_COUNTY_NEIGHBORHOODS = [
  'Anaheim Hills', 'Corona del Mar', 'Newport Coast', 'Balboa Island', 'North Tustin', 'Tustin Ranch', 'Ladera Ranch',
  'Coto de Caza', 'Rossmoor', 'Midway City', 'Foothill Ranch', 'Trabuco Canyon', 'Sunset Beach', 'Capistrano Beach',
];

export const BAY_AREA_CITIES = [
  'Alameda', 'Albany', 'Atherton', 'Belmont', 'Berkeley', 'Burlingame', 'Campbell', 'Castro Valley', 'Cupertino', 'Daly City',
  'Danville', 'Dublin', 'Emeryville', 'Foster City', 'Fremont', 'Hayward', 'Livermore', 'Los Altos', 'Los Altos Hills',
  'Los Gatos', 'Menlo Park', 'Millbrae', 'Milpitas', 'Morgan Hill', 'Mountain View', 'Newark', 'Oakland', 'Palo Alto',
  'Pleasanton', 'Redwood City', 'San Bruno', 'San Carlos', 'San Francisco', 'San Jose', 'San Leandro', 'San Mateo', 'San Ramon',
  'Santa Clara', 'Saratoga', 'South San Francisco', 'Sunnyvale', 'Union City', 'Walnut Creek',
];

export const OTHER_CALIFORNIA_CITIES = [
  'Carlsbad', 'Chula Vista', 'Long Beach', 'Los Angeles', 'Pasadena', 'Riverside', 'Sacramento', 'San Diego', 'Temecula',
];

const isSameName = (first: string, second: string) => first.trim().toLowerCase() === second.trim().toLowerCase();

export function findRegionOfCity(city: string | null | undefined): 'orange-county' | 'bay-area' | undefined {
  if (!city?.trim()) return undefined;
  if ([...ORANGE_COUNTY_CITIES, ...ORANGE_COUNTY_NEIGHBORHOODS].some((name) => isSameName(name, city))) return 'orange-county';
  if (BAY_AREA_CITIES.some((name) => isSameName(name, city))) return 'bay-area';
  return undefined;
}

export function regionOfCity(city: string): PropertyRegionValue {
  return findRegionOfCity(city) ?? 'california';
}

const toCityOptions = (heading: string, cities: string[]): GenericSelectOption[] => [
  { label: `── ${heading} ──`, value: `heading:${heading}`, disabled: true },
  ...cities.map((city) => ({ label: city, value: city })),
];

export function buildCityOptions(currentCity: string): GenericSelectOption[] {
  const options = [
    ...toCityOptions('Orange County', ORANGE_COUNTY_CITIES),
    ...toCityOptions('Bay Area', BAY_AREA_CITIES),
    ...toCityOptions('California (nơi khác)', OTHER_CALIFORNIA_CITIES),
  ];
  const isListed = options.some((option) => option.value === currentCity);
  if (!currentCity.trim() || isListed) return options;
  return [{ label: `${currentCity} (giá trị cũ, nên chọn lại)`, value: currentCity }, ...options];
}
