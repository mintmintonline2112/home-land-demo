/**
 * Migration đổi các thẻ "Find Your Community" (section areas, trang chủ) cho khớp 9 khu của menu Areas — Irvine, Costa Mesa, Tustin,
 * Fountain Valley, Newport Beach, Huntington Beach, San Francisco, San Diego, San Jose — kèm câu giới thiệu mới của section.
 * Dùng bởi: `npm run db:run` / `db:run:prod` (TypeORM CLI qua src/database/data-source.ts).
 * Lưu ý: chỉ thay khi section còn bộ thẻ cũ (nhận ra qua ảnh westminster.jpg); admin đã sửa thẻ thì giữ nguyên. Ảnh mới ở
 * backend/uploads/areas/ lấy từ Wikimedia Commons, CC BY-SA bắt buộc giữ credit (tác giả + giấy phép) khi hiển thị.
 */
import { MigrationInterface, QueryRunner } from 'typeorm';

const areaHref = (keyword: string) => `/properties?keyword=${encodeURIComponent(keyword)}`;
const SAN_FRANCISCO_IMAGE =
  'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?auto=format&fit=crop&w=800&q=80';

const OLD_CONTENT =
  '<p>From coastal Orange County to the heart of Silicon Valley — explore the neighborhoods Sean knows best.</p>';
const NEW_CONTENT =
  '<p>From the Orange County coast to San Diego and the Bay Area — explore the neighborhoods Sean knows best.</p>';

const OLD_ITEMS = [
  { title: 'Irvine', text: 'Master-planned communities & top schools', image: 'uploads/areas/irvine.jpg', alt: 'Irvine Spectrum office towers', credit: 'Photo: Sewageboy, CC BY 4.0', href: areaHref('Irvine') },
  { title: 'Newport Beach', text: 'Coastal luxury & harbor living', image: 'uploads/areas/newport-beach.jpg', alt: 'Aerial view of Newport Beach, Balboa Peninsula and pier', credit: 'Photo: Don Ramey Logan, CC BY 4.0', href: areaHref('Newport Beach') },
  { title: 'Tustin', text: 'Old Town charm & the historic blimp hangars', image: 'uploads/areas/tustin.jpg', alt: 'Historic blimp hangar in Tustin', credit: 'Photo: Robert A. Estremo, CC BY-SA 2.0', href: areaHref('Tustin') },
  { title: 'Anaheim Hills', text: 'View homes & golf communities', image: 'uploads/areas/anaheim-hills.jpg', alt: 'Sunset over the Anaheim Hills', credit: 'Photo: Jordan Wozniak, CC0', href: areaHref('Anaheim Hills') },
  { title: 'Orange & Villa Park', text: 'Old Towne charm & estate lots', image: 'uploads/areas/orange.jpg', alt: 'Fountain at the Plaza in Old Towne Orange', credit: 'Photo: Jeaniac, CC BY-SA 3.0', href: areaHref('Orange') },
  { title: 'Garden Grove', text: 'Christ Cathedral & family neighborhoods', image: 'uploads/areas/garden-grove.jpg', alt: 'Christ Cathedral campus in Garden Grove', credit: 'Photo: Farragutful, CC BY-SA 4.0', href: areaHref('Garden Grove') },
  { title: 'Westminster (Little Saigon)', text: 'Heart of the Vietnamese-American community', image: 'uploads/areas/westminster.jpg', alt: 'Asian Garden Mall on Bolsa Avenue, Little Saigon', credit: 'Photo: Orange County Archives, CC BY 2.0', href: areaHref('Westminster') },
  { title: 'San Francisco', text: 'Iconic city living', image: SAN_FRANCISCO_IMAGE, alt: 'Golden Gate Bridge, San Francisco', href: areaHref('San Francisco') },
  { title: 'San Jose & Silicon Valley', text: 'Tech-hub neighborhoods', image: 'uploads/areas/san-jose.jpg', alt: 'Downtown San Jose skyline at night', credit: 'Photo: Ben Loomis, CC BY 2.0', href: areaHref('Silicon Valley') },
];

const NEW_ITEMS = [
  { title: 'Irvine', text: 'Master-planned communities & top schools', image: 'uploads/areas/irvine.jpg', alt: 'Irvine Spectrum office towers', credit: 'Photo: Sewageboy, CC BY 4.0', href: areaHref('Irvine') },
  { title: 'Costa Mesa', text: 'South Coast Plaza, arts & easy coastal access', image: 'uploads/areas/costa-mesa.jpg', alt: 'Aerial view of South Costa Mesa', credit: 'Photo: Don Ramey Logan, CC BY-SA 3.0', href: areaHref('Costa Mesa') },
  { title: 'Tustin', text: 'Old Town charm & the historic blimp hangars', image: 'uploads/areas/tustin.jpg', alt: 'Historic blimp hangar in Tustin', credit: 'Photo: Robert A. Estremo, CC BY-SA 2.0', href: areaHref('Tustin') },
  { title: 'Fountain Valley', text: 'Quiet neighborhoods & Mile Square Park', image: 'uploads/areas/fountain-valley.jpg', alt: 'Welcome to Fountain Valley sign', credit: 'Photo: Ken Lund, CC BY-SA 2.0', href: areaHref('Fountain Valley') },
  { title: 'Newport Beach', text: 'Coastal luxury & harbor living', image: 'uploads/areas/newport-beach.jpg', alt: 'Aerial view of Newport Beach, Balboa Peninsula and pier', credit: 'Photo: Don Ramey Logan, CC BY 4.0', href: areaHref('Newport Beach') },
  { title: 'Huntington Beach', text: 'Surf City USA & beachfront living', image: 'uploads/areas/huntington-beach.jpg', alt: 'Huntington Beach Pier at sunset', credit: 'Photo: TeKappa, CC BY-SA 4.0', href: areaHref('Huntington Beach') },
  { title: 'San Francisco', text: 'Iconic city living', image: SAN_FRANCISCO_IMAGE, alt: 'Golden Gate Bridge, San Francisco', href: areaHref('San Francisco') },
  { title: 'San Diego', text: 'Sunny coastal city & laid-back lifestyle', image: 'uploads/areas/san-diego.jpg', alt: 'Downtown San Diego skyline seen from Coronado', credit: 'Photo: GB11111, CC BY-SA 4.0', href: areaHref('San Diego') },
  { title: 'San Jose', text: 'Tech-hub neighborhoods', image: 'uploads/areas/san-jose.jpg', alt: 'Downtown San Jose skyline at night', credit: 'Photo: Ben Loomis, CC BY 2.0', href: areaHref('San Jose') },
];

const HOME_AREAS_FILTER =
  "`section_key` = 'areas' AND `page_id` = (SELECT `id` FROM `pages` WHERE `slug` = 'home' LIMIT 1)";

export class AreaCardsNineAreas1792301500000 implements MigrationInterface {
  name = 'AreaCardsNineAreas1792301500000';

  private replaceCards(queryRunner: QueryRunner, items: unknown[], content: string, markerImage: string) {
    return queryRunner.query(
      `UPDATE \`page_sections\` SET \`metadata\` = JSON_SET(\`metadata\`, '$.items', JSON_EXTRACT(?, '$')), \`content\` = ? WHERE ${HOME_AREAS_FILTER} AND CAST(\`metadata\` AS CHAR) LIKE ?`,
      [JSON.stringify(items), content, `%${markerImage}%`],
    );
  }

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.replaceCards(queryRunner, NEW_ITEMS, NEW_CONTENT, 'uploads/areas/westminster.jpg');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.replaceCards(queryRunner, OLD_ITEMS, OLD_CONTENT, 'uploads/areas/san-diego.jpg');
  }
}
