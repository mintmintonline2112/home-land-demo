import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class PropertyCrawlMode1792301700000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("ALTER TABLE property_crawl_runs ADD mode varchar(20) NOT NULL DEFAULT 'zillow'");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE property_crawl_runs DROP COLUMN mode');
  }
}
