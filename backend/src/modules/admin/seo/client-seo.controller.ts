/**
 * API công khai GET /client/seo/indexnow-key: mã khoá IndexNow, Next phục vụ lại thành file /indexnow-key.txt.
 * Dùng bởi: SeoModule; frontend-next app/indexnow-key.txt/route.ts.
 * Lưu ý: mã khoá là công khai theo chuẩn IndexNow (Bing đọc file để xác nhận website), không cần đăng nhập.
 */
import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public.decorator';
import { IndexNowService } from './index-now.service';

@ApiTags('Client - SEO')
@Controller('client/seo')
export class ClientSeoController {
  constructor(private readonly indexNow: IndexNowService) {}

  @Public()
  @Get('indexnow-key')
  @ApiOperation({ summary: 'Mã khoá IndexNow (nội dung file /indexnow-key.txt)' })
  async indexNowKey(): Promise<{ key: string }> {
    return { key: await this.indexNow.key() };
  }
}
