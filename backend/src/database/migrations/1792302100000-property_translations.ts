/**
 * Migration thêm cột translations (JSON) vào bảng properties để lưu mô tả tiếng Việt của nhà ({ vi: { description } }).
 * Dùng bởi: `npm run db:run` / `db:run:prod` (TypeORM CLI qua src/database/data-source.ts).
 * Lưu ý: cột để trống cho mọi nhà cũ; site /vi dùng mô tả tiếng Anh tới khi admin nhập bản tiếng Việt.
 */
import { MigrationInterface, QueryRunner } from 'typeorm';

export class PropertyTranslations1792302100000 implements MigrationInterface {
  name = 'PropertyTranslations1792302100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `properties` ADD `translations` json NULL');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `properties` DROP COLUMN `translations`');
  }
}
