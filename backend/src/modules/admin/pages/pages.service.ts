/**
 * CRUD trang; tự sinh slug không trùng khi tạo hoặc khi đổi slug.
 * Dùng bởi: pages.controller.ts, pages.module.ts.
 * Lưu ý: lưu xong thì báo IndexNow (Bing) URL trang (kèm slug cũ nếu đổi); trang nháp IndexNowService bỏ qua.
 */
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, EntityManager, Repository } from 'typeorm';
import { BaseService } from 'src/common/base/base.service';
import { generateUniqueSlug } from 'src/common/helpers/slug.helper';
import { IndexNowService } from '../seo/index-now.service';
import { Page } from './entities/page.entity';

@Injectable()
export class PagesService extends BaseService<Page, number> {
  constructor(
    @InjectRepository(Page)
    private readonly pageRepo: Repository<Page>,
    private readonly indexNow: IndexNowService,
  ) {
    super(pageRepo);
  }

  override async create(data: DeepPartial<Page>): Promise<Page> {
    const slug = await generateUniqueSlug(
      this.pageRepo,
      data.slug || data.title,
    );
    const created = await super.create({ ...data, slug });
    this.indexNow.notifyPage(created.id);
    return created;
  }

  override async update(
    id: number,
    data: DeepPartial<Page>,
    manager?: EntityManager,
  ): Promise<Page> {
    const existing = await this.pageRepo.findOne({ where: { id } });
    if (data.slug !== undefined) {
      const slugSource = data.slug || data.title || existing?.title || '';
      data = {
        ...data,
        slug: await generateUniqueSlug(this.pageRepo, slugSource, {
          excludeId: id,
        }),
      };
    }
    const updated = await super.update(id, data, manager);
    this.indexNow.notifyPage(id, existing?.slug);
    return updated;
  }
}
