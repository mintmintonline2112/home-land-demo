/**
 * Suy ra Vùng (orange-county / bay-area) từ tên thành phố hoặc khu phố của nhà, để Vùng luôn khớp Thành phố khi lưu.
 * Dùng bởi: properties.service.ts (create / update), crawl/*-parser / *-open-tab (nhập từ crawl), migration 1792301900000.
 * Lưu ý: thành phố ngoài hai danh sách trả undefined, nơi gọi giữ Vùng admin đã chọn (hoặc 'california'). Danh sách này trùng với
 * frontend-next/src/app/admin/(protected)/properties/_lib/quick-listing.ts, sửa thì sửa cả hai.
 */
import type { PropertyRegion } from './entities/property.entity';

export const ORANGE_COUNTY_CITIES = [
  'Aliso Viejo', 'Anaheim', 'Brea', 'Buena Park', 'Costa Mesa', 'Cypress', 'Dana Point', 'Fountain Valley', 'Fullerton',
  'Garden Grove', 'Huntington Beach', 'Irvine', 'La Habra', 'La Palma', 'Laguna Beach', 'Laguna Hills', 'Laguna Niguel',
  'Laguna Woods', 'Lake Forest', 'Los Alamitos', 'Mission Viejo', 'Newport Beach', 'Orange', 'Placentia',
  'Rancho Santa Margarita', 'San Clemente', 'San Juan Capistrano', 'Santa Ana', 'Seal Beach', 'Stanton', 'Tustin', 'Villa Park',
  'Westminster', 'Yorba Linda',
  'Anaheim Hills', 'Corona del Mar', 'Newport Coast', 'Balboa Island', 'North Tustin', 'Tustin Ranch', 'Ladera Ranch',
  'Coto de Caza', 'Rossmoor', 'Midway City', 'Foothill Ranch', 'Trabuco Canyon', 'Sunset Beach', 'Capistrano Beach',
];

export const BAY_AREA_CITIES = [
  'San Francisco', 'San Jose', 'Oakland', 'Berkeley', 'Fremont', 'Palo Alto', 'Mountain View', 'Sunnyvale', 'Cupertino',
  'Santa Clara', 'Milpitas', 'Hayward', 'San Mateo', 'Redwood City', 'Menlo Park', 'Los Gatos', 'Saratoga', 'Campbell',
  'Daly City', 'Walnut Creek', 'Pleasanton', 'Dublin', 'San Ramon', 'Alameda', 'Burlingame', 'Foster City', 'Los Altos',
  'Union City', 'Newark', 'Danville', 'South San Francisco', 'San Leandro', 'Albany', 'Emeryville', 'Castro Valley',
  'Morgan Hill', 'Livermore', 'San Bruno', 'Belmont', 'San Carlos', 'Millbrae', 'Atherton', 'Los Altos Hills',
];

const isSameName = (first: string, second: string) => first.trim().toLowerCase() === second.trim().toLowerCase();

export function findRegionOfCity(city: string | null | undefined): Exclude<PropertyRegion, 'california'> | undefined {
  if (!city?.trim()) return undefined;
  if (ORANGE_COUNTY_CITIES.some((name) => isSameName(name, city))) return 'orange-county';
  if (BAY_AREA_CITIES.some((name) => isSameName(name, city))) return 'bay-area';
  return undefined;
}
