/**
 * API Admin → SEO (/admin/seo): làm mới sitemap ngay, trạng thái IndexNow và gửi toàn bộ URL sitemap cho IndexNow.
 * Dùng bởi: SeoModule; frontend-next app/admin/(protected)/sitemap.
 * Lưu ý: dùng chung quyền của Cài đặt (entity SETTING: LIST để xem, UPDATE để gửi / làm mới) nên không cần sinh quyền mới.
 * Làm mới sitemap = gọi POST {STOREFRONT_URL}/api/revalidate/ kèm paths /sitemap.xml, /robots.txt (Next tự dựng lại lúc có người đọc).
 */
import { Controller, Get, HttpCode, Post, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from 'src/common/decorators/permission.decorator';
import { PermissionGuard } from 'src/common/guards/admin/permission.guard';
import { JwtAdminAuthGuard } from 'src/common/guards/jwt-auth/jwt-auth-admin.guard';
import { IndexNowService } from './index-now.service';

const SITEMAP_PATHS = ['/sitemap.xml', '/robots.txt'];
const SITEMAP_TAGS = ['pages', 'blog-posts', 'properties'];
const REVALIDATE_TIMEOUT_MS = 15_000;

export interface StorefrontRevalidateResult {
  ok: boolean;
  status?: number;
  reason?: 'not_configured' | 'rejected' | 'unreachable';
  regeneratedAt?: string;
}

@ApiTags('Admin - SEO')
@ApiBearerAuth()
@UseGuards(JwtAdminAuthGuard, PermissionGuard)
@SetMetadata('entity', 'SETTING')
@Controller('admin/seo')
export class SeoController {
  constructor(private readonly indexNow: IndexNowService) {}

  @Get('indexnow')
  @Permissions('LIST')
  @ApiOperation({ summary: 'Trạng thái IndexNow: bật hay chưa, file khoá, kết quả lần gửi gần nhất' })
  indexNowStatus() {
    return this.indexNow.status();
  }

  @Post('indexnow/submit-all')
  @HttpCode(200)
  @Permissions('UPDATE')
  @ApiOperation({ summary: 'Gửi toàn bộ URL trong /sitemap.xml cho IndexNow (Bing, Yandex…)' })
  submitAllToIndexNow() {
    return this.indexNow.submitSitemap();
  }

  @Post('sitemap/regenerate')
  @HttpCode(200)
  @Permissions('UPDATE')
  @ApiOperation({ summary: 'Làm mới /sitemap.xml và /robots.txt ngay (không chờ hết hạn cache 1 giờ)' })
  async regenerateSitemap(): Promise<StorefrontRevalidateResult> {
    const storefrontUrl = process.env.STOREFRONT_URL;
    const secret = process.env.REVALIDATE_SECRET;
    if (!storefrontUrl || !secret) return { ok: false, reason: 'not_configured' };
    try {
      const response = await fetch(`${storefrontUrl.replace(/\/+$/, '')}/api/revalidate/`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-revalidate-secret': secret },
        body: JSON.stringify({ paths: SITEMAP_PATHS, tags: SITEMAP_TAGS }),
        signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
      });
      if (!response.ok) return { ok: false, status: response.status, reason: 'rejected' };
      return { ok: true, status: response.status, regeneratedAt: new Date().toISOString() };
    } catch {
      return { ok: false, reason: 'unreachable' };
    }
  }
}
