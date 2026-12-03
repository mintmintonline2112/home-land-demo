/**
 * Module IndexNow (IndexNowService), chỉ phụ thuộc TypeORM để nơi nào ghi bài / trang / section / nhà cũng import được.
 * Dùng bởi: BlogPostsModule, PagesModule, PropertiesModule, SeoModule.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlogPost } from '../blog-posts/entities/blog-post.entity';
import { Page } from '../pages/entities/page.entity';
import { Property } from '../properties/entities/property.entity';
import { SiteSetting } from '../settings/site-setting.entity';
import { IndexNowService } from './index-now.service';

@Module({
  imports: [TypeOrmModule.forFeature([SiteSetting, BlogPost, Page, Property])],
  providers: [IndexNowService],
  exports: [IndexNowService],
})
export class IndexNowModule {}
