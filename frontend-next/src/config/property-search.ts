/**
 * Lựa chọn của ô tìm nhà: khu vực (chia nhóm Nam / Bắc California), loại nhà, khoảng giá, số phòng ngủ, cách sắp xếp, nhãn vùng.
 * Dùng bởi: hero (bố cục search), trang /properties (thanh lọc + sắp xếp), Footer, section property-grid.
 * Lưu ý: 9 khu trong AREA_GROUPS khớp menu Areas (site-menu.ts, backend menu.seed.ts) — đổi khu thì sửa cả ba nơi. value có thể nối nhiều
 * thành phố bằng "|"; backend so khớp từng tên với thành phố / khu phố của nhà (backend property-search.ts).
 * Giá trong PRICE_RANGES tính bằng nghìn USD ("800-1200" = $800k — $1.2M, "2000+" = trên $2M). Nhà "Luxury" = giá từ $5M
 * (LUXURY_PRICE_RANGE, dùng cho mục menu Buy → Luxury).
 */
import type { PropertyRegion, PropertySort } from "@/types/property";

export type SearchOption = { value: string; label: string };

export type SearchOptionGroup = { label: string; options: SearchOption[] };

export const AREA_GROUPS: SearchOptionGroup[] = [
  {
    label: "Southern California",
    options: [
      { value: "Irvine", label: "Irvine" },
      { value: "Costa Mesa", label: "Costa Mesa" },
      { value: "Tustin", label: "Tustin" },
      { value: "Fountain Valley", label: "Fountain Valley" },
      { value: "Newport Beach", label: "Newport Beach" },
      { value: "Huntington Beach", label: "Huntington Beach" },
      { value: "San Diego", label: "San Diego" },
    ],
  },
  {
    label: "Northern California",
    options: [
      { value: "San Francisco", label: "San Francisco" },
      { value: "San Jose", label: "San Jose" },
    ],
  },
];

export const PROPERTY_TYPES: SearchOption[] = [
  { value: "house", label: "House" },
  { value: "condo", label: "Condo" },
  { value: "townhouse", label: "Townhouse" },
  { value: "luxury", label: "Luxury Estate" },
];

export const LUXURY_PRICE_RANGE = "5000+";

export const PRICE_RANGES: SearchOption[] = [
  { value: "0-800", label: "Under $800k" },
  { value: "800-1200", label: "$800k — $1.2M" },
  { value: "1200-2000", label: "$1.2M — $2M" },
  { value: "2000+", label: "Over $2M" },
  { value: LUXURY_PRICE_RANGE, label: "Luxury — Over $5M" },
];

export const BED_OPTIONS: SearchOption[] = [1, 2, 3, 4, 5].map((beds) => ({
  value: String(beds),
  label: `${beds}+`,
}));

export const SORT_OPTIONS: Array<{ value: PropertySort; label: string }> = [
  { value: "newest", label: "Newest First" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "area-desc", label: "Largest First" },
];

export const REGION_LABELS: Record<PropertyRegion, string> = {
  "orange-county": "Orange County",
  "bay-area": "Bay Area",
  california: "California",
};
