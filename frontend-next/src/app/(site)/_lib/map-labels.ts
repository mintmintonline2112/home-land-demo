/**
 * Chỉnh chữ trên bản đồ MapLibre theo ngôn ngữ đang xem: bản /vi ưu tiên tên tiếng Việt (name:vi) rồi tiếng Anh, bản tiếng Anh ưu tiên
 * tên tiếng Anh; ẩn nhãn OpenStreetMap trong vùng quần đảo Hoàng Sa / Trường Sa và thay bằng nhãn riêng ghi thuộc Việt Nam.
 * Dùng bởi: properties/_components/PropertyMap.tsx, properties/_components/LocationMap.tsx (gọi trong sự kiện "load" của bản đồ).
 * Lưu ý: style OpenFreeMap theo chuẩn OpenMapTiles, filter của mọi lớp chữ đã ở dạng expression nên ghép thêm ["within"] được.
 * Dữ liệu OSM ở hai quần đảo dùng tên hành chính phía Trung Quốc ("Tam Sa", "Yongle Qundao"…) và không có name:vi, nên phải ẩn
 * theo vùng (VIETNAM_ARCHIPELAGOS[].area) chứ đổi tên không đủ. Vùng vẽ tay quanh các đảo, tránh bờ Hainan, Palawan, Borneo.
 * RENAMED_PLACES_EN đổi tên tiếng Anh cố định (South China Sea → East Sea); bản /vi đã có "Biển Đông" từ name:vi.
 */
import type { ExpressionSpecification, FilterSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { Lang } from "@/config/i18n";
import { MAP_FONT } from "@/config/map";

const NAME_FIELDS_BY_LANG: Record<Lang, string[]> = {
  en: ["name:en", "name_en", "name:latin", "name"],
  vi: ["name:vi", "name:en", "name_en", "name:latin", "name"],
};

const ARCHIPELAGO_SOURCE_ID = "vietnam-archipelagos";
const ARCHIPELAGO_LAYER_ID = "vietnam-archipelago-labels";

const VIETNAM_ARCHIPELAGOS = [
  {
    labels: { vi: "Quần đảo Hoàng Sa\n(Việt Nam)", en: "Paracel Islands\n(Vietnam)" },
    labelPoint: [112.0, 16.5],
    area: [
      [110.9, 15.6],
      [113.0, 15.6],
      [113.0, 17.2],
      [110.9, 17.2],
      [110.9, 15.6],
    ],
  },
  {
    labels: { vi: "Quần đảo Trường Sa\n(Việt Nam)", en: "Spratly Islands\n(Vietnam)" },
    labelPoint: [114.3, 9.9],
    area: [
      [111.4, 11.9],
      [115.0, 11.9],
      [117.8, 11.5],
      [117.3, 9.0],
      [116.0, 7.6],
      [113.5, 7.0],
      [111.4, 7.5],
      [111.4, 11.9],
    ],
  },
];

const ARCHIPELAGO_AREAS: GeoJSON.MultiPolygon = {
  type: "MultiPolygon",
  coordinates: VIETNAM_ARCHIPELAGOS.map((archipelago) => [archipelago.area]),
};

const RENAMED_PLACES_EN: Record<string, string> = {
  "South China Sea": "East Sea",
};

function buildLocalizedNameExpression(lang: Lang): ExpressionSpecification {
  const localizedName = ["coalesce", ...NAME_FIELDS_BY_LANG[lang].map((field) => ["get", field])];
  const renames = Object.entries(RENAMED_PLACES_EN).flatMap(([originalName, newName]) => [originalName, newName]);
  return ["match", localizedName, ...renames, localizedName] as unknown as ExpressionSpecification;
}

function isPlaceNameField(textField: unknown): boolean {
  return JSON.stringify(textField ?? "").includes("name");
}

function excludeArchipelagoAreas(filter: FilterSpecification | undefined | null): FilterSpecification {
  const outsideArchipelagos = ["!", ["within", ARCHIPELAGO_AREAS]];
  return (filter ? ["all", filter, outsideArchipelagos] : outsideArchipelagos) as FilterSpecification;
}

function addArchipelagoLabels(map: MapLibreMap, lang: Lang): void {
  if (map.getSource(ARCHIPELAGO_SOURCE_ID)) return;
  map.addSource(ARCHIPELAGO_SOURCE_ID, {
    type: "geojson",
    data: {
      type: "FeatureCollection",
      features: VIETNAM_ARCHIPELAGOS.map((archipelago) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: archipelago.labelPoint },
        properties: { label: archipelago.labels[lang] },
      })),
    },
  });
  map.addLayer({
    id: ARCHIPELAGO_LAYER_ID,
    type: "symbol",
    source: ARCHIPELAGO_SOURCE_ID,
    minzoom: 3,
    layout: {
      "text-field": ["get", "label"],
      "text-font": MAP_FONT,
      "text-size": ["interpolate", ["linear"], ["zoom"], 3, 10, 7, 14],
      "text-line-height": 1.25,
      "text-allow-overlap": true,
    },
    paint: {
      "text-color": "#4A5B70",
      "text-halo-color": "rgba(255, 255, 255, 0.9)",
      "text-halo-width": 1.2,
    },
  });
}

export function localizeMapLabels(map: MapLibreMap, lang: Lang): void {
  const localizedName = buildLocalizedNameExpression(lang);
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== "symbol") continue;
    if (!isPlaceNameField(map.getLayoutProperty(layer.id, "text-field"))) continue;
    map.setLayoutProperty(layer.id, "text-field", localizedName);
    map.setFilter(layer.id, excludeArchipelagoAreas(map.getFilter(layer.id) || null));
  }
  addArchipelagoLabels(map, lang);
}
