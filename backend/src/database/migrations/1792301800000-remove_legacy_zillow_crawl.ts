import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveLegacyZillowCrawl1792301800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // The crawl item foreign key deletes the run's previews. Published properties are independent.
    await queryRunner.query('DELETE FROM property_crawl_runs WHERE mode = ?', ['zillow']);
  }

  async down(): Promise<void> {
    // Removed crawl history cannot be reconstructed by a rollback.
  }
}
