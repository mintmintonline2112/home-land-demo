/**
 * Đa ngôn ngữ: gộp cột JSON `translations` (vd { vi: { title, metadata } }) đè lên bản gốc tiếng Anh khi client gửi `?lang=`.
 * Dùng bởi: modules/client (pages, blog-posts, blog-categories), client-menu / client-settings controller, menu-items.service, translations.decorator.ts.
 * Lưu ý: chỉ đè field có giá trị khác rỗng (thiếu thì giữ tiếng Anh); `metadata` gộp thêm một cấp. Mảng object (items, stats, topics…)
 * gộp theo vị trí: phần tử bản dịch thứ i chỉ đè chữ lên phần tử gốc thứ i, nên icon / ảnh / link / số phần tử luôn theo bản gốc;
 * mảng chuỗi (highlights) thì thay cả mảng. Key `_component` và `layout` không bao giờ lấy từ bản dịch. Trả bản sao, không xoá `translations` gốc.
 */
export const SUPPORTED_LANGS = ['en', 'vi'] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];
export type TranslatableLang = Exclude<Lang, 'en'>;

export type Translations = Partial<
  Record<TranslatableLang, Record<string, unknown>>
>;

const STRUCTURAL_META_KEYS = ['_component', 'layout'];

export function normalizeLang(rawLang: unknown): Lang {
  return rawLang === 'vi' ? 'vi' : 'en';
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (isObject(value)) return Object.keys(value).length > 0;
  return true;
}

function overlayFilledFields(
  base: Record<string, unknown>,
  translated: Record<string, unknown>,
): Record<string, unknown> {
  const merged = { ...base };
  for (const [key, value] of Object.entries(translated)) {
    if (hasValue(value)) merged[key] = value;
  }
  return merged;
}

function mergeTranslatedValue(base: unknown, translated: unknown): unknown {
  const isObjectList = (value: unknown): value is unknown[] =>
    Array.isArray(value) && value.length > 0 && value.every(isObject);
  if (!isObjectList(base) || !isObjectList(translated)) return translated;
  return base.map((baseItem, index) => {
    const translatedItem = translated[index];
    return isObject(translatedItem)
      ? overlayFilledFields(baseItem as Record<string, unknown>, translatedItem)
      : baseItem;
  });
}

export function mergeMetadataTranslation(
  base: unknown,
  translated: unknown,
): Record<string, unknown> | undefined {
  if (!isObject(translated)) return undefined;
  const merged: Record<string, unknown> = isObject(base) ? { ...base } : {};
  for (const [key, value] of Object.entries(translated)) {
    if (STRUCTURAL_META_KEYS.includes(key) || !hasValue(value)) continue;
    merged[key] = mergeTranslatedValue(merged[key], value);
  }
  return merged;
}

export function applyTranslations<T extends { translations?: unknown }>(
  entity: T,
  lang: Lang,
): T {
  if (lang === 'en' || !entity) return entity;
  const translatedFields = (
    entity.translations as Translations | null | undefined
  )?.[lang];
  if (!translatedFields || typeof translatedFields !== 'object') return entity;

  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(translatedFields)) {
    if (key === 'metadata') {
      const merged = mergeMetadataTranslation(
        (entity as Record<string, unknown>).metadata,
        value,
      );
      if (merged) patch.metadata = merged;
      continue;
    }
    if (hasValue(value)) patch[key] = value;
  }
  return Object.keys(patch).length ? { ...entity, ...patch } : entity;
}

export function isValidTranslations(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  for (const [lang, translatedFields] of Object.entries(
    value as Record<string, unknown>,
  )) {
    if (lang === 'en' || !SUPPORTED_LANGS.includes(lang as Lang)) return false;
    if (
      translatedFields !== null &&
      (typeof translatedFields !== 'object' || Array.isArray(translatedFields))
    )
      return false;
  }
  return true;
}
