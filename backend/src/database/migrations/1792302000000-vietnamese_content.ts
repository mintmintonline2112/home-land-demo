/**
 * Migration ghi bản dịch tiếng Việt có sẵn cho trang, section, menu, danh mục và bài blog (cột translations, khóa `vi`).
 * Dùng bởi: `npm run db:run` / `db:run:prod` (TypeORM CLI qua src/database/data-source.ts).
 * Lưu ý: chỉ ghi vào dòng chưa có bản dịch (translations IS NULL), nên không đè bản admin đã dịch tay. Dữ liệu dịch nằm ở
 * database/translations/vietnamese-content.ts (import đường dẫn tương đối vì db:run:prod chạy bản build trong dist).
 * down() chỉ xóa bản dịch còn đúng y như bản migration đã ghi.
 */
import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  BLOG_CATEGORY_TRANSLATIONS,
  BLOG_POST_TRANSLATIONS,
  MENU_TRANSLATIONS,
  PAGE_TRANSLATIONS,
  SECTION_TRANSLATIONS,
  type TranslationFields,
} from '../translations/vietnamese-content';

const toTranslationsJson = (vi: TranslationFields) => JSON.stringify({ vi });

const SECTION_FILTER =
  '`section_key` = ? AND `page_id` = (SELECT `id` FROM `pages` WHERE `slug` = ? LIMIT 1)';

export class VietnameseContent1792302000000 implements MigrationInterface {
  name = 'VietnameseContent1792302000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [slug, vi] of Object.entries(PAGE_TRANSLATIONS)) {
      await queryRunner.query(
        'UPDATE `pages` SET `translations` = ? WHERE `slug` = ? AND `translations` IS NULL',
        [toTranslationsJson(vi), slug],
      );
    }
    for (const [pageSlug, sections] of Object.entries(SECTION_TRANSLATIONS)) {
      for (const [sectionKey, vi] of Object.entries(sections)) {
        await queryRunner.query(
          `UPDATE \`page_sections\` SET \`translations\` = ? WHERE ${SECTION_FILTER} AND \`translations\` IS NULL`,
          [toTranslationsJson(vi), sectionKey, pageSlug],
        );
      }
    }
    for (const menuItem of MENU_TRANSLATIONS) {
      await queryRunner.query(
        'UPDATE `menu_items` SET `translations` = ? WHERE `label` = ? AND `href` = ? AND `translations` IS NULL',
        [toTranslationsJson({ label: menuItem.vi }), menuItem.label, menuItem.href],
      );
    }
    for (const [slug, vi] of Object.entries(BLOG_CATEGORY_TRANSLATIONS)) {
      await queryRunner.query(
        'UPDATE `blog_categories` SET `translations` = ? WHERE `slug` = ? AND `translations` IS NULL',
        [toTranslationsJson(vi), slug],
      );
    }
    for (const post of BLOG_POST_TRANSLATIONS) {
      await queryRunner.query(
        'UPDATE `blog_posts` SET `translations` = ? WHERE `slug` = ? AND `title` = ? AND `translations` IS NULL',
        [toTranslationsJson(post.vi), post.slug, post.englishTitle],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const clearIfUnchanged = (table: string, filter: string, vi: TranslationFields, params: unknown[]) =>
      queryRunner.query(
        `UPDATE \`${table}\` SET \`translations\` = NULL WHERE ${filter} AND \`translations\` = CAST(? AS JSON)`,
        [...params, toTranslationsJson(vi)],
      );
    for (const [slug, vi] of Object.entries(PAGE_TRANSLATIONS)) {
      await clearIfUnchanged('pages', '`slug` = ?', vi, [slug]);
    }
    for (const [pageSlug, sections] of Object.entries(SECTION_TRANSLATIONS)) {
      for (const [sectionKey, vi] of Object.entries(sections)) {
        await clearIfUnchanged('page_sections', SECTION_FILTER, vi, [sectionKey, pageSlug]);
      }
    }
    for (const menuItem of MENU_TRANSLATIONS) {
      await clearIfUnchanged('menu_items', '`label` = ? AND `href` = ?', { label: menuItem.vi }, [menuItem.label, menuItem.href]);
    }
    for (const [slug, vi] of Object.entries(BLOG_CATEGORY_TRANSLATIONS)) {
      await clearIfUnchanged('blog_categories', '`slug` = ?', vi, [slug]);
    }
    for (const post of BLOG_POST_TRANSLATIONS) {
      await clearIfUnchanged('blog_posts', '`slug` = ?', post.vi, [post.slug]);
    }
  }
}
