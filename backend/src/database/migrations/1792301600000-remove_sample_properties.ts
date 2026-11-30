/**
 * Migration xoá mềm 31 nhà mẫu (nhãn Demo, ảnh Unsplash) từng được property.seed.ts tạo — site chỉ còn nhà thật nhập từ Zillow / nhập tay.
 * Dùng bởi: `npm run db:run` / `db:run:prod` (TypeORM CLI qua src/database/data-source.ts).
 * Lưu ý: chỉ đụng nhà không có nguồn crawl (`source` IS NULL) và đúng slug mẫu; down khôi phục lại. 500 nhà giả "DEMO-…" chỉ có ở
 * database dev, xoá bằng `npm run demo:listings -- --remove`.
 */
import { MigrationInterface, QueryRunner } from 'typeorm';

const SAMPLE_PROPERTY_SLUGS = [
  'turtle-rock-estate',
  'newport-harbor-view-home',
  'anaheim-hills-view-home',
  'charming-craftsman',
  'modern-family-home',
  'garden-grove-starter-home',
  'silicon-valley-townhouse',
  'nob-hill-condo',
  'villa-park-estate',
  'woodbridge-lakeside-home',
  'quail-hill-modern-townhome',
  'newport-coast-villa',
  'corona-del-mar-coastal-condo',
  'north-tustin-ranch-estate',
  'tustin-legacy-family-home',
  'anaheim-hills-golf-view-home',
  'villa-park-equestrian-estate',
  'old-towne-orange-bungalow',
  'garden-grove-ranch-home',
  'pacific-heights-view-condo',
  'noe-valley-victorian',
  'soma-loft-condo',
  'almaden-valley-pool-home',
  'berryessa-new-construction',
  'palo-alto-modern-retreat',
  'mountain-view-townhouse',
  'sunnyvale-eichler-home',
  'oakland-hills-view-home',
  'berkeley-craftsman',
  'westminster-family-home',
  'irvine-portola-springs-home',
];

export class RemoveSampleProperties1792301600000 implements MigrationInterface {
  name = 'RemoveSampleProperties1792301600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'UPDATE `properties` SET `deleted_at` = CURRENT_TIMESTAMP(6) WHERE `source` IS NULL AND `deleted_at` IS NULL AND `slug` IN (?)',
      [SAMPLE_PROPERTY_SLUGS],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'UPDATE `properties` SET `deleted_at` = NULL WHERE `source` IS NULL AND `slug` IN (?)',
      [SAMPLE_PROPERTY_SLUGS],
    );
  }
}
