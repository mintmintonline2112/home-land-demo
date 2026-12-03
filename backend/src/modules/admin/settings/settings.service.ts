/**
 * Đọc và ghi cấu hình website (bảng site_settings, mỗi key một hàng); chỉ nhận key trong danh sách cho phép.
 * Dùng bởi: settings.controller.ts, client-settings.controller.ts, settings.module.ts.
 * Lưu ý: kiểm tra hết payload rồi mới ghi để không lưu dở; giá trị null = xoá key. brandColors được chèn thẳng
 * vào <style> của site nên chỉ nhận đúng 4 key, mã #RRGGBB. DEFAULT_SETTINGS trả về khi DB chưa có key
 * (không có logo mặc định: website tự vẽ logo chữ khi logoUrl trống). LEGACY_SETTING_KEYS giữ để form settings gửi null xoá dữ liệu cũ.
 * trackingCodes (Admin → Mã theo dõi) được chèn thẳng vào <head> / <body> của site nên kiểm chặt: ID đúng định dạng, mã HTML tối đa 20 KB;
 * luật khớp frontend-next/src/settings/tracking-codes.ts. Key indexNow do IndexNowService tự ghi, không nhận qua API này.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SiteSetting } from './site-setting.entity';

const CURRENT_SETTING_KEYS = [
  'siteTitle',
  'siteDescription',
  'brandName',
  'footerText',
  'faviconUrl',
  'logoUrl',
  'logoHeight',
  'footerLogoUrl',
  'footerLogoHeight',
  'heroImageUrl',
  'ogImageUrl',
  'fontFamily',
  'brandColors',
  'translateEnabled',
  'copyProtection',
  'showPostMeta',
  'translations',
  'socialLinks',
  'contactPage',
  'contactInfo',
  'trackingCodes',
];

const LEGACY_SETTING_KEYS = ['colorsDark', 'colorsLight', 'postTitleSize'];

const ALLOWED_KEYS = new Set([...CURRENT_SETTING_KEYS, ...LEGACY_SETTING_KEYS]);

const DEFAULT_SETTINGS: Record<string, unknown> = {
  logoHeight: 42,
  footerLogoHeight: 44,
};

const BRAND_COLOR_KEYS = new Set(['primary', 'secondary', 'black', 'white']);
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function assertValidBrandColors(value: unknown): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('brandColors must be an object');
  }
  for (const [colorKey, color] of Object.entries(value)) {
    if (!BRAND_COLOR_KEYS.has(colorKey)) {
      throw new BadRequestException(`Unknown brand color: ${colorKey}`);
    }
    if (typeof color !== 'string' || !HEX_COLOR_PATTERN.test(color)) {
      throw new BadRequestException(
        `Brand color "${colorKey}" must be a #RRGGBB hex code`,
      );
    }
  }
}

const TRACKING_ID_RULES: Record<string, { pattern: RegExp; max: number }> = {
  googleSiteVerification: { pattern: /^[A-Za-z0-9_=-]+$/, max: 128 },
  bingSiteVerification: { pattern: /^[A-Za-z0-9]+$/, max: 64 },
  yandexVerification: { pattern: /^[A-Za-z0-9]+$/, max: 64 },
  facebookDomainVerification: { pattern: /^[A-Za-z0-9]+$/, max: 64 },
  gtmId: { pattern: /^GTM-[A-Z0-9]+$/, max: 20 },
  ga4Id: { pattern: /^G-[A-Z0-9]+$/, max: 20 },
  facebookPixelId: { pattern: /^[0-9]+$/, max: 32 },
};
const TRACKING_SNIPPET_KEYS = new Set(['headCode', 'bodyStartCode', 'bodyEndCode']);
const TRACKING_SNIPPET_MAX = 20 * 1024;

function assertValidTrackingCodes(value: unknown): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('trackingCodes must be an object');
  }
  for (const [field, raw] of Object.entries(value)) {
    if (field === 'enabled') {
      if (typeof raw !== 'boolean') throw new BadRequestException('trackingCodes.enabled must be a boolean');
      continue;
    }
    const rule = TRACKING_ID_RULES[field];
    if (rule) {
      if (raw === '' || raw === null || raw === undefined) continue;
      if (typeof raw !== 'string' || raw.length > rule.max || !rule.pattern.test(raw)) {
        throw new BadRequestException(`trackingCodes.${field} is not a valid ID (max ${rule.max} chars, format ${rule.pattern})`);
      }
      continue;
    }
    if (TRACKING_SNIPPET_KEYS.has(field)) {
      if (raw === null || raw === undefined) continue;
      if (typeof raw !== 'string') throw new BadRequestException(`trackingCodes.${field} must be a string`);
      if (raw.length > TRACKING_SNIPPET_MAX) {
        throw new BadRequestException(`trackingCodes.${field} exceeds ${TRACKING_SNIPPET_MAX / 1024} KB`);
      }
      continue;
    }
    throw new BadRequestException(`Unknown trackingCodes field: ${field}`);
  }
}

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(SiteSetting)
    private readonly settingsRepo: Repository<SiteSetting>,
  ) {}

  async getAll(): Promise<Record<string, unknown>> {
    const rows = await this.settingsRepo.find();
    const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const row of rows) settings[row.key] = row.value;
    return settings;
  }

  async updateMany(
    values: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    if (!values || typeof values !== 'object' || Array.isArray(values)) {
      throw new BadRequestException('Settings payload must be an object');
    }

    for (const [key, value] of Object.entries(values)) {
      if (!ALLOWED_KEYS.has(key)) {
        throw new BadRequestException(`Unknown setting key: ${key}`);
      }
      if (key === 'brandColors' && value !== null)
        assertValidBrandColors(value);
      if (key === 'trackingCodes' && value !== null)
        assertValidTrackingCodes(value);
    }

    for (const [key, value] of Object.entries(values)) {
      if (value === null) {
        await this.settingsRepo.delete({ key });
        continue;
      }

      const existing = await this.settingsRepo.findOne({ where: { key } });
      if (existing) {
        existing.value = value;
        await this.settingsRepo.save(existing);
      } else {
        await this.settingsRepo.save(this.settingsRepo.create({ key, value }));
      }
    }

    return this.getAll();
  }
}
