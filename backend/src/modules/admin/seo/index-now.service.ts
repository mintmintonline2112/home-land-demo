/**
 * Báo IndexNow (Bing, Yandex, Seznam…) mỗi khi bài viết / trang / nhà đăng bán thay đổi, và gửi toàn bộ URL trong sitemap khi admin bấm.
 * Dùng bởi: BlogPostsService, PagesService, PageSectionsService, PropertiesService (sau mỗi lần ghi), SeoController (trạng thái + gửi tất cả),
 * ClientSeoController (mã khoá cho /indexnow-key.txt của Next).
 * Lưu ý: chỉ chạy khi URL đầu tiên của FRONTEND_URL là https và không phải localhost (máy dev không gửi gì). Mã khoá tự sinh một lần, lưu ở
 * site_settings key indexNow (kèm kết quả lần gửi gần nhất); file khoá do Next phục vụ tại /indexnow-key.txt. URL gom QUEUE_FLUSH_MS rồi gửi
 * một lượt (lưu nhiều section liên tiếp chỉ thành một lần báo). Mỗi URL báo kèm bản /vi. Google không dùng IndexNow (Google đọc sitemap).
 * Lỗi chỉ ghi log, không làm hỏng thao tác ghi.
 */
import { randomBytes } from 'node:crypto';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { PublishStatus } from 'src/common/enums/publish-status.enum';
import { BlogPost } from '../blog-posts/entities/blog-post.entity';
import { Page } from '../pages/entities/page.entity';
import { Property } from '../properties/entities/property.entity';
import { SiteSetting } from '../settings/site-setting.entity';

const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const SETTING_KEY = 'indexNow';
export const INDEXNOW_KEY_FILE_PATH = '/indexnow-key.txt';
const VIETNAMESE_PATH_PREFIX = '/vi';
const QUEUE_FLUSH_MS = 20_000;
const MAX_URLS_PER_REQUEST = 10_000;
const REQUEST_TIMEOUT_MS = 30_000;
const SITEMAP_TIMEOUT_MS = 30_000;

export interface IndexNowSubmission {
  at: string;
  count: number;
  ok: boolean;
  status: number | null;
  message: string;
  trigger: 'auto' | 'all';
}

interface IndexNowSetting {
  key?: string;
  lastSubmission?: IndexNowSubmission | null;
}

export interface IndexNowStatus {
  enabled: boolean;
  host: string | null;
  keyLocation: string | null;
  sitemapUrl: string | null;
  lastSubmission: IndexNowSubmission | null;
}

const STATUS_MESSAGES: Record<number, string> = {
  200: 'Đã gửi',
  202: 'Đã nhận, đang chờ xác minh mã khoá',
  400: 'Yêu cầu không hợp lệ',
  403: 'Mã khoá không hợp lệ (không đọc được file khoá trên website)',
  422: 'URL không thuộc website hoặc mã khoá không khớp',
  429: 'Gửi quá nhiều, thử lại sau',
};

export function publicSiteOrigin(): string | null {
  const first = (process.env.FRONTEND_URL ?? '').split(',')[0]?.trim();
  if (!first) return null;
  try {
    const url = new URL(first);
    const isLocal = ['localhost', '127.0.0.1'].includes(url.hostname);
    return url.protocol === 'https:' && !isLocal ? url.origin : null;
  } catch {
    return null;
  }
}

const withTrailingSlash = (path: string) => (path.endsWith('/') ? path : `${path}/`);
const pagePath = (slug: string) => (slug === 'home' ? '/' : withTrailingSlash(`/${slug}`));
const postPath = (slug: string) => withTrailingSlash(`/news/${slug}`);
const propertyPath = (slug: string) => withTrailingSlash(`/properties/${slug}`);
const hasVietnameseTranslation = (translations: unknown) => {
  const vietnamese = (translations as { vi?: Record<string, unknown> } | null)?.vi;
  return Boolean(vietnamese && Object.keys(vietnamese).length > 0);
};

@Injectable()
export class IndexNowService implements OnModuleDestroy {
  private readonly logger = new Logger(IndexNowService.name);
  private readonly queuedUrls = new Set<string>();
  private flushTimer: NodeJS.Timeout | null = null;
  private keyLoading: Promise<string> | null = null;

  constructor(
    @InjectRepository(SiteSetting)
    private readonly settingsRepo: Repository<SiteSetting>,
    @InjectRepository(BlogPost)
    private readonly postRepo: Repository<BlogPost>,
    @InjectRepository(Page)
    private readonly pageRepo: Repository<Page>,
    @InjectRepository(Property)
    private readonly propertyRepo: Repository<Property>,
  ) {}

  onModuleDestroy(): void {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = null;
  }

  isEnabled(): boolean {
    return publicSiteOrigin() !== null;
  }

  async status(): Promise<IndexNowStatus> {
    const origin = publicSiteOrigin();
    const setting = await this.readSetting();
    return {
      enabled: origin !== null,
      host: origin ? new URL(origin).host : null,
      keyLocation: origin ? `${origin}${INDEXNOW_KEY_FILE_PATH}` : null,
      sitemapUrl: origin ? `${origin}/sitemap.xml` : null,
      lastSubmission: setting.lastSubmission ?? null,
    };
  }

  key(): Promise<string> {
    this.keyLoading ??= this.loadOrCreateKey().catch((error: unknown) => {
      this.keyLoading = null;
      throw error;
    });
    return this.keyLoading;
  }

  notifyPost(id: number, previousSlug?: string | null): void {
    if (!this.isEnabled()) return;
    void this.queuePost(id, previousSlug).catch((error) => this.logFailure(`bài viết ${id}`, error));
  }

  notifyPage(id: number, previousSlug?: string | null): void {
    if (!this.isEnabled()) return;
    void this.queuePage(id, previousSlug).catch((error) => this.logFailure(`trang ${id}`, error));
  }

  notifyProperties(ids: number[], previousSlug?: string | null): void {
    if (!this.isEnabled() || ids.length === 0) return;
    void this.queueProperties(ids, previousSlug).catch((error) => this.logFailure(`nhà ${ids.join(', ')}`, error));
  }

  async submitSitemap(): Promise<IndexNowSubmission> {
    const origin = publicSiteOrigin();
    if (!origin) {
      return this.remember({
        at: new Date().toISOString(),
        count: 0,
        ok: false,
        status: null,
        message: 'Chưa bật: FRONTEND_URL của backend phải là tên miền thật (https://...)',
        trigger: 'all',
      });
    }
    return this.submit(await this.sitemapUrls(origin), 'all');
  }

  private queuePaths(paths: string[], includeVietnamese: boolean): void {
    const origin = publicSiteOrigin();
    if (!origin) return;
    for (const path of paths) {
      this.queuedUrls.add(`${origin}${path}`);
      if (includeVietnamese) this.queuedUrls.add(`${origin}${VIETNAMESE_PATH_PREFIX}${path}`);
    }
    this.scheduleFlush();
  }

  private async queuePost(id: number, previousSlug?: string | null) {
    const post = await this.postRepo.findOne({ where: { id }, withDeleted: true });
    if (!post || post.status !== PublishStatus.PUBLISHED || !post.publishedAt || post.publishedAt > new Date()) return;
    const paths = [postPath(post.slug)];
    if (previousSlug && previousSlug !== post.slug) paths.push(postPath(previousSlug));
    this.queuePaths(paths, hasVietnameseTranslation(post.translations));
  }

  private async queuePage(id: number, previousSlug?: string | null) {
    const page = await this.pageRepo.findOne({ where: { id }, withDeleted: true });
    if (!page || page.status !== PublishStatus.PUBLISHED) return;
    const slugs = [page.slug];
    if (previousSlug && previousSlug !== page.slug) slugs.push(previousSlug);
    this.queuePaths(slugs.map(pagePath), hasVietnameseTranslation(page.translations));
  }

  private async queueProperties(ids: number[], previousSlug?: string | null) {
    const properties = await this.propertyRepo.find({ where: { id: In(ids) }, select: ['id', 'slug'], withDeleted: true });
    const paths = properties.map((property) => propertyPath(property.slug));
    if (previousSlug && properties.length === 1 && previousSlug !== properties[0].slug) paths.push(propertyPath(previousSlug));
    this.queuePaths([...paths, '/properties/'], true);
  }

  private scheduleFlush(): void {
    if (this.flushTimer || this.queuedUrls.size === 0) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      const urls = [...this.queuedUrls];
      this.queuedUrls.clear();
      void this.submit(urls, 'auto').catch((error) => this.logFailure(`${urls.length} URL`, error));
    }, QUEUE_FLUSH_MS);
    this.flushTimer.unref();
  }

  private async submit(urls: string[], trigger: IndexNowSubmission['trigger']): Promise<IndexNowSubmission> {
    const origin = publicSiteOrigin();
    const uniqueUrls = [...new Set(urls)];
    if (!origin || uniqueUrls.length === 0) {
      return this.remember({
        at: new Date().toISOString(),
        count: 0,
        ok: false,
        status: null,
        message: 'Không có URL nào để gửi',
        trigger,
      });
    }
    const key = await this.key();
    let lastStatus: number | null = null;
    for (let start = 0; start < uniqueUrls.length; start += MAX_URLS_PER_REQUEST) {
      const response = await fetch(INDEXNOW_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          host: new URL(origin).host,
          key,
          keyLocation: `${origin}${INDEXNOW_KEY_FILE_PATH}`,
          urlList: uniqueUrls.slice(start, start + MAX_URLS_PER_REQUEST),
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      lastStatus = response.status;
      if (!response.ok) break;
    }
    const isAccepted = lastStatus === 200 || lastStatus === 202;
    const submission: IndexNowSubmission = {
      at: new Date().toISOString(),
      count: uniqueUrls.length,
      ok: isAccepted,
      status: lastStatus,
      message: STATUS_MESSAGES[lastStatus ?? 0] ?? `HTTP ${lastStatus}`,
      trigger,
    };
    if (isAccepted) this.logger.log(`IndexNow: gửi ${uniqueUrls.length} URL (${trigger})`);
    else this.logger.warn(`IndexNow từ chối ${uniqueUrls.length} URL: ${submission.message}`);
    return this.remember(submission);
  }

  private async sitemapUrls(origin: string): Promise<string[]> {
    const sources = [process.env.STOREFRONT_URL, origin].filter((base): base is string => Boolean(base));
    let lastError: unknown = null;
    for (const base of sources) {
      try {
        const response = await fetch(`${base.replace(/\/+$/, '')}/sitemap.xml`, {
          signal: AbortSignal.timeout(SITEMAP_TIMEOUT_MS),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const xml = await response.text();
        const host = new URL(origin).host;
        return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
          .map((match) => match[1].replace(/&amp;/g, '&'))
          .filter((url) => {
            try {
              return new URL(url).host === host;
            } catch {
              return false;
            }
          });
      } catch (error) {
        lastError = error;
      }
    }
    throw new Error(`Không đọc được sitemap: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
  }

  private async loadOrCreateKey(): Promise<string> {
    const setting = await this.readSetting();
    if (setting.key) return setting.key;
    const createdKey = randomBytes(16).toString('hex');
    await this.writeSetting({ ...setting, key: createdKey });
    return createdKey;
  }

  private async remember(submission: IndexNowSubmission): Promise<IndexNowSubmission> {
    try {
      const setting = await this.readSetting();
      await this.writeSetting({ ...setting, lastSubmission: submission });
    } catch (error) {
      this.logFailure('ghi kết quả', error);
    }
    return submission;
  }

  private async readSetting(): Promise<IndexNowSetting> {
    const row = await this.settingsRepo.findOne({ where: { key: SETTING_KEY } });
    const value = row?.value;
    return value && typeof value === 'object' ? (value as IndexNowSetting) : {};
  }

  private async writeSetting(value: IndexNowSetting): Promise<void> {
    await this.settingsRepo.upsert({ key: SETTING_KEY, value }, ['key']);
  }

  private logFailure(target: string, error: unknown): void {
    this.logger.warn(`IndexNow lỗi (${target}): ${error instanceof Error ? error.message : String(error)}`);
  }
}
