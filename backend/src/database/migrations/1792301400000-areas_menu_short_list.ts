/**
 * Migration rút gọn menu Areas còn 9 khu: Irvine, Costa Mesa, Tustin, Fountain Valley, Newport Beach, Huntington Beach,
 * San Francisco, San Diego, San Jose (đúng thứ tự này).
 * Dùng bởi: `npm run db:run` / `db:run:prod` (TypeORM CLI qua src/database/data-source.ts).
 * Lưu ý: khu bị bỏ chỉ tắt is_active (bật lại được trong Admin → Menu), giữ dòng để db:seed không chèn lại; khu mới chưa có thì chèn.
 */
import { MigrationInterface, QueryRunner } from 'typeorm';

const AREAS_ROOT_HREF = '/properties#areas';

const areaHref = (keyword: string): string => `/properties?keyword=${encodeURIComponent(keyword)}`;

const KEPT_AREAS: { label: string; keyword: string }[] = [
  { label: 'Irvine', keyword: 'Irvine' },
  { label: 'Costa Mesa', keyword: 'Costa Mesa' },
  { label: 'Tustin', keyword: 'Tustin' },
  { label: 'Fountain Valley', keyword: 'Fountain Valley' },
  { label: 'Newport Beach', keyword: 'Newport Beach' },
  { label: 'Huntington Beach', keyword: 'Huntington Beach' },
  { label: 'San Francisco', keyword: 'San Francisco' },
  { label: 'San Diego', keyword: 'San Diego' },
  { label: 'San Jose', keyword: 'San Jose' },
];

const DROPPED_AREAS: { label: string; keyword: string }[] = [
  { label: 'Villa Park', keyword: 'Villa Park' },
  { label: 'Anaheim Hills', keyword: 'Anaheim Hills' },
  { label: 'Orange', keyword: 'Orange' },
  { label: 'Garden Grove', keyword: 'Garden Grove' },
  { label: 'Westminster (Little Saigon)', keyword: 'Westminster' },
  { label: 'Silicon Valley', keyword: 'Silicon Valley' },
  { label: 'Bay Area', keyword: 'Bay Area' },
];

const NEW_AREA_KEYWORDS = ['Costa Mesa', 'Fountain Valley', 'Huntington Beach', 'San Diego'];

const findAreasRootId = async (queryRunner: QueryRunner): Promise<number | null> => {
  const rows: { id: number }[] = await queryRunner.query(
    'SELECT `id` FROM `menu_items` WHERE `href` = ? AND `parent_id` IS NULL AND `deleted_at` IS NULL LIMIT 1',
    [AREAS_ROOT_HREF],
  );
  return rows[0]?.id ?? null;
};

export class AreasMenuShortList1792301400000 implements MigrationInterface {
  name = 'AreasMenuShortList1792301400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const rootId = await findAreasRootId(queryRunner);
    if (rootId === null) return;

    for (const area of DROPPED_AREAS) {
      await queryRunner.query('UPDATE `menu_items` SET `is_active` = 0 WHERE `parent_id` = ? AND `href` = ?', [
        rootId,
        areaHref(area.keyword),
      ]);
    }

    for (const [index, area] of KEPT_AREAS.entries()) {
      const href = areaHref(area.keyword);
      const existing: { id: number }[] = await queryRunner.query(
        'SELECT `id` FROM `menu_items` WHERE `parent_id` = ? AND `href` = ? LIMIT 1',
        [rootId, href],
      );
      if (existing.length > 0) {
        await queryRunner.query(
          'UPDATE `menu_items` SET `label` = ?, `sort_order` = ?, `is_active` = 1, `deleted_at` = NULL WHERE `id` = ?',
          [area.label, index + 1, existing[0].id],
        );
      } else {
        await queryRunner.query(
          'INSERT INTO `menu_items` (`label`, `href`, `parent_id`, `is_active`, `show_submenu`, `sort_order`) VALUES (?, ?, ?, 1, 1, ?)',
          [area.label, href, rootId, index + 1],
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const rootId = await findAreasRootId(queryRunner);
    if (rootId === null) return;

    for (const keyword of NEW_AREA_KEYWORDS) {
      await queryRunner.query('UPDATE `menu_items` SET `is_active` = 0 WHERE `parent_id` = ? AND `href` = ?', [
        rootId,
        areaHref(keyword),
      ]);
    }
    for (const area of DROPPED_AREAS) {
      await queryRunner.query('UPDATE `menu_items` SET `is_active` = 1 WHERE `parent_id` = ? AND `href` = ?', [
        rootId,
        areaHref(area.keyword),
      ]);
    }
    await queryRunner.query('UPDATE `menu_items` SET `label` = ? WHERE `parent_id` = ? AND `href` = ?', [
      'Tustin & North Tustin',
      rootId,
      areaHref('Tustin'),
    ]);
  }
}
