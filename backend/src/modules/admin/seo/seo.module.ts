/**
 * Module SEO: API admin làm mới sitemap + IndexNow (SeoController) và API công khai mã khoá IndexNow (ClientSeoController).
 * Dùng bởi: modules/admin/admin.module.ts.
 */
import { Module } from '@nestjs/common';
import { ClientSeoController } from './client-seo.controller';
import { IndexNowModule } from './index-now.module';
import { SeoController } from './seo.controller';

@Module({
  imports: [IndexNowModule],
  controllers: [SeoController, ClientSeoController],
})
export class SeoModule {}
