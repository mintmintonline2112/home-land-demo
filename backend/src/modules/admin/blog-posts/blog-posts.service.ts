/**
 * Tạo / sửa bài viết blog: upload ảnh bìa nếu có file mới, sinh slug không trùng.
 * Dùng bởi: blog-posts.controller.ts.
 * Lưu ý: lưu xong thì báo IndexNow (Bing) URL bài, kèm slug cũ nếu đổi slug; bài chưa đăng / hẹn giờ thì IndexNowService bỏ qua.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, Repository } from 'typeorm';
import { BaseService } from 'src/common/base/base.service';
import { UploadImageService } from 'src/modules/upload-image/upload-image.service';
import { generateUniqueSlug } from 'src/common/helpers/slug.helper';
import { IndexNowService } from '../seo/index-now.service';
import { BlogPost } from './entities/blog-post.entity';

@Injectable()
export class BlogPostsService extends BaseService<BlogPost, number> {
  constructor(
    @InjectRepository(BlogPost)
    private readonly postRepo: Repository<BlogPost>,
    private readonly uploadImageService: UploadImageService,
    private readonly indexNow: IndexNowService,
  ) {
    super(postRepo);
  }

  async createPost(
    dto: any,
    folder: string,
    options: { skipOptimize?: boolean } = {},
  ): Promise<BlogPost> {
    let coverImagePath = dto.coverImagePath;
    if (
      dto.coverImagePath &&
      typeof dto.coverImagePath === 'object' &&
      'buffer' in dto.coverImagePath
    ) {
      coverImagePath = await this.uploadImageService.upload(dto.coverImagePath, folder, options);
    }

    const slug = await generateUniqueSlug(this.postRepo, dto.slug || dto.title);
    const entity: DeepPartial<BlogPost> = {
      ...dto,
      coverImagePath: coverImagePath || undefined,
      slug,
    };
    const created = await this.postRepo.save(this.postRepo.create(entity));
    this.indexNow.notifyPost(created.id);
    return created;
  }

  async updatePost(
    id: number,
    dto: any,
    folder: string,
    options: { skipOptimize?: boolean } = {},
  ): Promise<BlogPost> {
    const existing = await this.postRepo.findOneBy({ id });
    if (!existing) throw new BadRequestException('Blog post not found');

    let coverImagePath = existing.coverImagePath;
    if (
      dto.coverImagePath &&
      typeof dto.coverImagePath === 'object' &&
      'buffer' in dto.coverImagePath
    ) {
      coverImagePath = await this.uploadImageService.upload(dto.coverImagePath, folder, options);
    } else if (dto.coverImagePath !== undefined) {
      coverImagePath = dto.coverImagePath;
    }

    let slug = existing.slug;
    if (dto.slug !== undefined) {
      slug = await generateUniqueSlug(
        this.postRepo,
        dto.slug || dto.title || existing.title,
        { excludeId: id },
      );
    }

    const updated = await this.postRepo.save({
      ...existing,
      ...dto,
      coverImagePath,
      slug,
    });
    this.indexNow.notifyPost(id, existing.slug);
    return updated;
  }
}
