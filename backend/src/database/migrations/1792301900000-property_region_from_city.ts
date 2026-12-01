/**
 * Migration sửa Vùng của nhà đã có cho khớp Thành phố (vd Corona Del Mar đang ở 'california' → 'orange-county').
 * Dùng bởi: `npm run db:run` / `db:run:prod` (TypeORM CLI qua src/database/data-source.ts).
 * Lưu ý: chỉ đổi nhà có thành phố nằm trong danh sách của property-regions.ts; down không khôi phục vì Vùng cũ vốn là sai.
 */
import { MigrationInterface, QueryRunner } from 'typeorm';
import { BAY_AREA_CITIES, ORANGE_COUNTY_CITIES } from '../../modules/admin/properties/property-regions';

const toLowerNames = (cities: string[]) => cities.map((city) => city.toLowerCase());

export class PropertyRegionFromCity1792301900000 implements MigrationInterface {
  name = 'PropertyRegionFromCity1792301900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [region, cities] of [
      ['orange-county', ORANGE_COUNTY_CITIES],
      ['bay-area', BAY_AREA_CITIES],
    ] as const) {
      await queryRunner.query(
        'UPDATE `properties` SET `region` = ? WHERE LOWER(TRIM(`city`)) IN (?) AND `region` <> ?',
        [region, toLowerNames([...cities]), region],
      );
    }
  }

  public async down(): Promise<void> {}
}
