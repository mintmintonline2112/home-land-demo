"use client";

/**
 * Thanh lọc ngang trên đầu trang tìm nhà: ô từ khoá (Enter hoặc nút kính lúp để tìm), khu vực, loại nhà, khoảng giá, số phòng ngủ, nút xoá lọc.
 * Dùng bởi: properties/_components/PropertySearch.tsx.
 * Lưu ý: chọn ô nào là áp dụng ngay (gọi onChange với bộ lọc mới); ô từ khoá chỉ áp dụng khi gửi, để không gọi API theo từng phím.
 * Lựa chọn lấy từ src/config/property-search.ts; nhãn hiển thị dịch theo ngôn ngữ đang xem (giá trị gửi API giữ nguyên).
 */
import { useState, type FormEvent } from "react";
import { Icon } from "@/app/(site)/_components/sections/_shared/icons";
import { useSiteMessages } from "@/app/(site)/_components/i18n/SiteLangProvider";
import { translateLabel } from "@/app/(site)/_lib/site-messages";
import { AREA_GROUPS, BED_OPTIONS, PRICE_RANGES, PROPERTY_TYPES } from "@/config/property-search";
import type { PropertyFilters } from "@/types/property";
import { cn } from "@/utils/cn";

const CONTROL =
  "h-11 border border-line bg-paper px-3 text-sm text-ink focus:border-navy-700 focus:outline-none";

type FilterKey = "area" | "type" | "price" | "beds";

export function PropertyFilterBar({
  filters,
  onChange,
  onReset,
}: {
  filters: PropertyFilters;
  onChange: (changes: Partial<PropertyFilters>) => void;
  onReset: () => void;
}) {
  const messages = useSiteMessages();
  const labels = messages.search;
  const [keyword, setKeyword] = useState(filters.keyword ?? "");
  const hasFilters = Boolean(filters.keyword || filters.area || filters.type || filters.price || filters.beds);

  function handleKeywordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onChange({ keyword: keyword.trim() || undefined });
  }

  function handleSelectChange(key: FilterKey, value: string) {
    onChange({ [key]: value || undefined });
  }

  function handleReset() {
    setKeyword("");
    onReset();
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <form onSubmit={handleKeywordSubmit} role="search" className="flex min-w-60 flex-1 max-[640px]:min-w-full">
        <label htmlFor="property-keyword" className="sr-only">
          {labels.keywordLabel}
        </label>
        <input
          id="property-keyword"
          type="search"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder={labels.keywordPlaceholder}
          className={cn(CONTROL, "min-w-0 flex-1 border-r-0")}
        />
        <button type="submit" className="btn btn-primary h-11 px-4" aria-label={labels.search}>
          <Icon name="search" />
        </button>
      </form>

      <select
        aria-label={labels.area}
        value={filters.area ?? ""}
        onChange={(event) => handleSelectChange("area", event.target.value)}
        className={cn(CONTROL, "max-w-56")}
      >
        <option value="">{labels.allAreas}</option>
        {AREA_GROUPS.map((group) => (
          <optgroup key={group.label} label={translateLabel(labels.areaGroups, group.label)}>
            {group.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>

      <select
        aria-label={labels.propertyType}
        value={filters.type ?? ""}
        onChange={(event) => handleSelectChange("type", event.target.value)}
        className={CONTROL}
      >
        <option value="">{labels.allTypes}</option>
        {PROPERTY_TYPES.map((option) => (
          <option key={option.value} value={option.value}>
            {translateLabel(labels.propertyTypes, option.value, option.label)}
          </option>
        ))}
      </select>

      <select
        aria-label={labels.priceRange}
        value={filters.price ?? ""}
        onChange={(event) => handleSelectChange("price", event.target.value)}
        className={CONTROL}
      >
        <option value="">{labels.anyPrice}</option>
        {PRICE_RANGES.map((option) => (
          <option key={option.value} value={option.value}>
            {translateLabel(labels.priceRanges, option.value, option.label)}
          </option>
        ))}
      </select>

      <select
        aria-label={labels.bedrooms}
        value={filters.beds ?? ""}
        onChange={(event) => handleSelectChange("beds", event.target.value)}
        className={CONTROL}
      >
        <option value="">{labels.anyBeds}</option>
        {BED_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {labels.bedsOption(option.label)}
          </option>
        ))}
      </select>

      {hasFilters ? (
        <button
          type="button"
          onClick={handleReset}
          className="h-11 border-0 bg-transparent px-2 text-sm font-semibold text-navy-800 underline-offset-4 hover:underline"
        >
          {labels.reset}
        </button>
      ) : null}
    </div>
  );
}
