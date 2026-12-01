/**
 * Điều phối thu thập qua Playwright và nhập listing được chọn vào CMS.
 * Dùng bởi: property-crawl.controller.ts; lỗi tạm thời thử lại tối đa 3 lần, trang bị chặn chờ admin tiếp tục.
 * Lưu ý: khóa theo database; tải HTTP ngoài transaction, lưu cả trang và mốc trong một transaction; shutdown hủy request đang chờ.
 * Nhập xong thì lấy toạ độ cho nhà vừa nhập (PropertiesService.fillMissingCoordinates) để nhà hiện ghim trên bản đồ tìm kiếm.
 */
import { BadGatewayException, BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import axios from 'axios';
import { createHash } from 'node:crypto';
import { DataSource, EntityManager, In, IsNull, QueryRunner, Repository } from 'typeorm';
import { BaseService } from 'src/common/base/base.service';
import { AppCacheService } from 'src/common/cache/app-cache.service';
import { CACHE_NS } from 'src/common/cache/cache-keys';
import { generateUniqueSlug } from 'src/common/helpers/slug.helper';
import { MAX_UPLOAD_BYTES } from 'src/common/helpers/image-optimizer.helper';
import { LibraryService } from '../../library/library.service';
import { Property, type PropertyImage } from '../entities/property.entity';
import { PropertiesService } from '../properties.service';
import { PropertyCrawlRun } from './property-crawl-run.entity';
import { PropertyCrawlItem } from './property-crawl-item.entity';
import type { CrawledListing } from './crawled-listing';
import { ImportCrawledPropertiesDto, ResumePropertyCrawlDto, StartPropertyCrawlDto } from './dto/crawl-request.dto';
import { BLOCKED_FAILURE_CODES, classifyCrawlFailure, CrawlFailure, MAX_PAGE_RETRIES, retryDelayMs } from './crawl-failure';
import { browserListingUrl, getBrowserListingConfiguration } from './browser-listing-source';
import { readBrowserListing } from './browser-listing-reader';
import { openTabPort, readOpenListingTab, zillowPhotoUrl, type OpenTabVerification } from './zillow-open-tab';

const WORKER_INTERVAL_MS = 3000;
const MAX_ACTIVE_RUNS = 5;
const MESSAGE_LIMIT = 30;

@Injectable()
export class PropertyCrawlService extends BaseService<PropertyCrawlRun, number> implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PropertyCrawlService.name);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;
  private processing: Promise<void> | undefined;
  private activeRequest: { runId: number; controller: AbortController } | undefined;

  constructor(
    @InjectRepository(PropertyCrawlRun) private readonly runs: Repository<PropertyCrawlRun>,
    @InjectRepository(PropertyCrawlItem) private readonly items: Repository<PropertyCrawlItem>,
    private readonly database: DataSource,
    private readonly cache: AppCacheService,
    private readonly library: LibraryService,
    private readonly propertiesService: PropertiesService,
  ) { super(runs); }

  onModuleInit(): void { this.schedule(); }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.activeRequest?.controller.abort();
    await this.processing?.catch((error: unknown) => {
      this.logger.error({ event: 'crawl.shutdown.error', message: this.errorMessage(error) });
    });
  }

  private schedule(): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      void this.processNextPage().catch((error: unknown) => {
        this.logger.error({ event: 'crawl.worker.error', message: this.errorMessage(error) });
      }).finally(() => this.schedule());
    }, WORKER_INTERVAL_MS);
    this.timer.unref();
  }

  private errorMessage(error: unknown): string {
    return (error instanceof Error ? error.message : 'Lỗi không xác định.').slice(0, 1000);
  }

  private appendMessage(run: PropertyCrawlRun, message: string): void {
    run.messages = [...run.messages, message.slice(0, 1000)].slice(-MESSAGE_LIMIT);
  }

  private async withDatabaseLock<T>(purpose: string, work: (connection: QueryRunner) => Promise<T>, rejectIfBusy = false): Promise<T | undefined> {
    const connection = this.database.createQueryRunner();
    const key = `crawl:${createHash('sha256').update(`${this.database.options.database}:${purpose}`).digest('hex').slice(0, 48)}`;
    let acquired = false;
    try {
      await connection.connect();
      const result = await connection.query('SELECT GET_LOCK(?, 0) AS acquired', [key]) as Array<{ acquired: number }>;
      acquired = Number(result[0]?.acquired) === 1;
      if (!acquired) {
        if (rejectIfBusy) throw new ConflictException('Một thao tác crawl khác đang xử lý. Hãy thử lại sau.');
        return undefined;
      }
      return await work(connection);
    } finally {
      try {
        if (acquired) await connection.query('SELECT RELEASE_LOCK(?)', [key]);
      } finally { await connection.release(); }
    }
  }

  private async transaction<T>(connection: QueryRunner, work: (manager: EntityManager) => Promise<T>): Promise<T> {
    await connection.startTransaction();
    try {
      const result = await work(connection.manager);
      await connection.commitTransaction();
      return result;
    } catch (error) {
      if (connection.isTransactionActive) await connection.rollbackTransaction();
      throw error;
    }
  }

  private async checkQueueCapacity(repository: Repository<PropertyCrawlRun>): Promise<void> {
    if (await repository.count({ where: { mode: 'browser', status: In(['queued', 'running']) } }) >= MAX_ACTIVE_RUNS) {
      throw new ConflictException('Đang có 5 lượt chờ/chạy. Hãy đợi hoặc dừng lượt cũ.');
    }
  }

  async start(input: StartPropertyCrawlDto): Promise<PropertyCrawlRun> {
    const urls = this.startUrls(input);
    return this.withDatabaseLock('admission', (connection) => this.transaction(connection, async (manager) => {
      const repository = manager.getRepository(PropertyCrawlRun);
      await this.checkQueueCapacity(repository);
      return repository.save(repository.create({
        mode: 'browser', status: 'queued', pendingUrls: urls, visitedUrls: [], pages: 0, found: 0, skipped: 0,
        maxPages: input.maxPages, maxListings: input.maxListings, messages: [],
      }));
    }), true);
  }

  browserSource() {
    const { source, issue } = getBrowserListingConfiguration();
    return { host: source?.host ?? null, issue };
  }

  async captureOpenTab(expectedSourceKey?: string): Promise<PropertyCrawlRun | OpenTabVerification> {
    const port = openTabPort();
    if (!port) throw new BadRequestException('Thêm PROPERTY_CRAWL_OPEN_TAB_PORT vào backend/.env để kết nối Chrome Hani trên máy này.');
    return this.withDatabaseLock('open-tab', async (connection) => {
      const listing = await readOpenListingTab(port, expectedSourceKey);
      if ('waitingForVerification' in listing) return listing;
      return this.transaction(connection, async (manager) => {
        const runs = manager.getRepository(PropertyCrawlRun);
        const run = await runs.save(runs.create({
          mode: 'open-tab', status: 'completed', pages: 1, found: 1, skipped: 0,
          maxPages: 1, maxListings: 1, pendingUrls: [], visitedUrls: [listing.sourceUrl], messages: [],
        }));
        await manager.getRepository(PropertyCrawlItem).insert({ ...listing, runId: run.id, fetchedAt: new Date(), propertyId: null });
        return run;
      });
    }, true);
  }

  private startUrls(input: StartPropertyCrawlDto): string[] {
    const { source, issue } = getBrowserListingConfiguration();
    if (!source) throw new BadRequestException(issue);
    const hosts = new Set([source.host]);
    return [...new Set(input.urls.map((value) => {
      const url = browserListingUrl(value, hosts);
      if (!url) throw new BadRequestException(`URL chi tiết phải dùng HTTPS trên ${source.host}.`);
      return url;
    }))];
  }

  async listRuns() {
    const runs = await this.runs.find({ where: { mode: In(['browser', 'open-tab']) }, order: { id: 'DESC' }, take: 20 });
    return runs.map((run) => {
      const lastUrl = run.visitedUrls[run.visitedUrls.length - 1] ?? null;
      const nextUrl = run.mode === 'browser' ? (run.pendingUrls[0] ?? null) : null;
      return { ...run, checkpoint: {
        lastUrl, lastPage: lastUrl ? run.pages : null,
        nextUrl, nextPage: nextUrl ? run.pages + 1 : null,
      } };
    });
  }

  async resume(id: number, input: ResumePropertyCrawlDto): Promise<PropertyCrawlRun> {
    return this.withDatabaseLock('admission', (connection) => this.transaction(connection, async (manager) => {
      const repository = manager.getRepository(PropertyCrawlRun);
      const run = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!run) throw new NotFoundException('Không tìm thấy lượt crawl.');
      if (run.mode !== 'browser') throw new BadRequestException('Chỉ lượt đọc URL chi tiết qua Playwright mới có thể tiếp tục.');
      if (['queued', 'running'].includes(run.status)) throw new ConflictException('Lượt crawl đang chờ/chạy, không cần tiếp tục.');
      if (!run.pendingUrls.length) throw new BadRequestException('Không còn URL chờ. Hãy tạo lượt mới nếu muốn thu thập lại.');
      if (BLOCKED_FAILURE_CODES.includes(run.lastErrorCode) && run.nextAttemptAt && run.nextAttemptAt.getTime() > Date.now()) {
        throw new ConflictException(`Nguồn đang yêu cầu tạm nghỉ. Có thể thử lại sau ${Math.ceil((run.nextAttemptAt.getTime() - Date.now()) / 1000)} giây.`);
      }
      await this.checkQueueCapacity(repository);
      run.maxPages = run.pages + input.additionalPages;
      run.maxListings = await manager.getRepository(PropertyCrawlItem).countBy({ runId: id }) + input.additionalListings;
      run.status = 'queued';
      run.retryCount = 0;
      run.nextAttemptAt = null;
      run.lastError = null;
      run.lastErrorCode = null;
      this.appendMessage(run, `Tiếp tục từ URL chi tiết ${run.pages + 1}.`);
      return repository.save(run);
    }), true);
  }

  async getRun(id: number): Promise<PropertyCrawlRun> {
    const run = await this.runs.findOneBy({ id });
    if (!run) throw new NotFoundException('Không tìm thấy lượt crawl.');
    return run;
  }

  async cancel(id: number): Promise<PropertyCrawlRun> {
    const run = await this.getRun(id);
    await this.runs.update({ id, status: In(['queued', 'running', 'blocked']) }, {
      status: 'cancelled', nextAttemptAt: BLOCKED_FAILURE_CODES.includes(run.lastErrorCode) ? run.nextAttemptAt : null,
    });
    if (this.activeRequest?.runId === id) this.activeRequest.controller.abort();
    return this.getRun(id);
  }

  async listItems(runId: number, page: number) {
    await this.getRun(runId);
    const [[data, total], unimportedTotal] = await Promise.all([
      this.items.findAndCount({ where: { runId }, order: { id: 'ASC' }, skip: (page - 1) * 50, take: 50 }),
      this.items.countBy({ runId, propertyId: IsNull() }),
    ]);
    return { items: data, total, unimportedTotal, importedTotal: total - unimportedTotal, page, totalPages: Math.max(1, Math.ceil(total / 50)) };
  }

  async selectUnimportedItems(runId: number): Promise<{ itemIds: number[]; count: number }> {
    await this.getRun(runId);
    const items = await this.items.find({ where: { runId, propertyId: IsNull() }, select: ['id'], order: { id: 'ASC' } });
    return { itemIds: items.map((item) => item.id), count: items.length };
  }

  async importItems(runId: number, input: ImportCrawledPropertiesDto, staffId?: string) {
    const run = await this.getRun(runId);
    const importedPropertyIds: number[] = [];
    const result = await this.withDatabaseLock('import', async (connection) => {
      const where = { runId, id: In(input.itemIds) };
      const selected = await connection.manager.getRepository(PropertyCrawlItem).find({ where });
      if (selected.length !== input.itemIds.length) throw new BadRequestException('Có bản ghi không thuộc lượt crawl này.');
      const storedImages = new Map<number, PropertyImage[]>();
      if (run.mode === 'open-tab' && input.includeSourceImages) {
        const properties = connection.manager.getRepository(Property);
        for (const item of selected) {
          if (item.data.source === 'redfin' || !item.data.images?.length) continue;
          const existing = await properties.findOne({ where: { source: 'zillow', sourceKey: item.sourceKey }, withDeleted: true });
          if (this.canImportItem(item, existing)) {
            storedImages.set(item.id, await this.storeZillowImages(item.data.images, staffId));
          }
        }
      }
      return this.transaction(connection, async (manager) => {
        const itemRepository = manager.getRepository(PropertyCrawlItem);
        const selected = await itemRepository.find({ where, order: { sourceKey: 'ASC' }, lock: { mode: 'pessimistic_write' } });
        if (selected.length !== input.itemIds.length) throw new BadRequestException('Có bản ghi không thuộc lượt crawl này.');
        const counts = { created: 0, updated: 0, skipped: 0 };
        const properties = manager.getRepository(Property);
        for (const item of selected) {
          const source = run.mode === 'browser' ? 'browser' : item.data.source === 'redfin' ? 'redfin' : 'zillow';
          const includePhotos = run.mode === 'open-tab' && input.includeSourceImages && item.data.images?.length;
          if (item.propertyId && !includePhotos) { counts.skipped++; continue; }
          const existing = await properties.findOne({ where: { source, sourceKey: item.sourceKey }, withDeleted: true, lock: { mode: 'pessimistic_write' } });
          if (!this.canImportItem(item, existing)) { counts.skipped++; continue; }
          const images = storedImages.get(item.id) ?? item.data.images;
          if (source === 'zillow' && includePhotos && !storedImages.has(item.id)) {
            counts.skipped++;
            continue;
          }
          if (item.propertyId && existing) {
            if (existing.images?.length === images?.length && images?.every(
              (image, index) => image.src === existing.images?.[index].src && image.alt === existing.images?.[index].alt,
            )) {
              counts.skipped++;
            } else {
              await properties.update(existing.id, { images });
              counts.updated++;
            }
            continue;
          }
          const values = { ...item.data, source, sourceKey: item.sourceKey, sourceUrl: item.sourceUrl, lastCrawledAt: item.fetchedAt };
          if (run.mode === 'open-tab' && !input.includeSourceImages) delete values.images;
          else if (images) values.images = images;
          let property: Property;
          if (existing) {
            if (existing.description !== null) delete values.description;
            await properties.update(existing.id, values);
            property = existing;
          } else {
            const key = source === 'browser' ? item.sourceKey.slice(0, 16) : item.sourceKey;
            const slug = await generateUniqueSlug(properties, `${String(item.data.title).slice(0, 180)}-${source}-${key}`);
            property = await properties.save(properties.create({ ...values, slug, isActive: input.publish, isFeatured: false }));
          }
          await itemRepository.update(item.id, { propertyId: property.id });
          importedPropertyIds.push(property.id);
          counts[existing ? 'updated' : 'created']++;
        }
        return counts;
      });
    }, true);
    if (result.created || result.updated) {
      try { await this.propertiesService.fillMissingCoordinates(importedPropertyIds); }
      catch (error) { this.logger.warn({ event: 'crawl.import.geocode_failed', runId, message: this.errorMessage(error) }); }
      try { await this.cache.invalidate(CACHE_NS.properties); }
      catch (error) { this.logger.warn({ event: 'crawl.import.cache_refresh_failed', runId, message: this.errorMessage(error) }); }
    }
    return result;
  }

  private canImportItem(item: PropertyCrawlItem, existing: Property | null): boolean {
    if (existing?.deletedAt) return false;
    if (item.propertyId) {
      return existing?.id === item.propertyId && (!existing.lastCrawledAt || existing.lastCrawledAt <= item.fetchedAt);
    }
    return !existing?.lastCrawledAt || existing.lastCrawledAt < item.fetchedAt;
  }

  private async storeZillowImages(images: Array<Partial<PropertyImage>>, staffId?: string): Promise<PropertyImage[]> {
    const urls = new Map<string, string>();
    for (const { src, alt = '' } of images) {
      const url = src && zillowPhotoUrl(src);
      if (!url) throw new BadRequestException('Bộ ảnh có liên kết nguồn Zillow không hợp lệ. Hãy đọc lại tin.');
      if (!urls.has(url.href)) urls.set(url.href, alt);
    }

    const stored: PropertyImage[] = [];
    const photos = [...urls];
    for (let start = 0; start < photos.length; start += 5) {
      const batch = await Promise.allSettled(photos.slice(start, start + 5).map(async ([url, alt]) => ({
        src: await this.library.importImage('zillow', url, async () => {
          const response = await axios.get<Buffer>(url, {
            responseType: 'arraybuffer',
            timeout: 8000,
            maxContentLength: MAX_UPLOAD_BYTES,
            maxRedirects: 0,
          });
          return response.data;
        }, alt, staffId),
        alt,
      })));
      for (const photo of batch) {
        if (photo.status === 'rejected') {
          const error = photo.reason;
          this.logger.warn({ event: 'crawl.photos.import_failed', status: axios.isAxiosError(error) ? error.response?.status : undefined, code: error?.code });
          throw new BadGatewayException('Chưa lưu được toàn bộ ảnh Zillow vào Thư viện. Hãy thử đồng bộ lại.');
        }
        stored.push(photo.value);
      }
    }
    return stored;
  }

  private async readPage(url: string, signal: AbortSignal): Promise<CrawledListing | null> {
    const { source, issue } = getBrowserListingConfiguration();
    if (!source) throw new CrawlFailure('BROWSER_UNAVAILABLE', issue);
    return readBrowserListing(url, source, signal);
  }

  processNextPage(): Promise<void> {
    if (this.processing) return this.processing;
    if (this.stopped) return Promise.resolve();
    this.processing = this.withDatabaseLock('worker', (connection) => this.processLockedPage(connection))
      .then((): void => undefined).finally(() => { this.processing = undefined; });
    return this.processing;
  }

  private async processLockedPage(connection: QueryRunner): Promise<void> {
    const repository = connection.manager.getRepository(PropertyCrawlRun);
    const now = new Date();
    const coolingDown = await repository.createQueryBuilder('cooldown').where('cooldown.mode = :mode', { mode: 'browser' })
      .andWhere('cooldown.lastErrorCode IN (:...codes)', { codes: BLOCKED_FAILURE_CODES })
      .andWhere('cooldown.nextAttemptAt > :now', { now }).getExists();
    if (this.stopped || coolingDown) return;
    const eligible = repository.createQueryBuilder('run').where('run.status IN (:...statuses)', { statuses: ['queued', 'running'] })
      .andWhere('run.mode = :mode', { mode: 'browser' })
      .andWhere('(run.nextAttemptAt IS NULL OR run.nextAttemptAt <= :now)', { now });
    const run = await eligible.orderBy('COALESCE(run.lastProcessedAt, run.createdAt)', 'ASC').addOrderBy('run.id', 'ASC').getOne();
    if (!run) return;
    const claimed = await repository.update({ id: run.id, status: In(['queued', 'running']) }, { status: 'running' });
    if (!claimed.affected) return;
    const url = run.pendingUrls[0];
    const controller = new AbortController();
    this.activeRequest = { runId: run.id, controller };
    const started = Date.now();
    try {
      if (!url) throw new Error('Hàng đợi URL rỗng.');
      const listing = await this.readPage(url, controller.signal);
      if (this.stopped || controller.signal.aborted) return;
      await this.persistPage(connection, run.id, url, listing, started);
    } catch (error) {
      if (!this.stopped && !controller.signal.aborted) await this.persistFailure(connection, run.id, url, error);
    } finally { this.activeRequest = undefined; }
  }

  private async persistPage(connection: QueryRunner, id: number, url: string, listing: CrawledListing | null, started: number): Promise<void> {
    const summary = await this.transaction(connection, async (manager) => {
      const repository = manager.getRepository(PropertyCrawlRun);
      const run = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!run || run.status !== 'running' || run.pendingUrls[0] !== url) return null;
      const itemRepository = manager.getRepository(PropertyCrawlItem);
      const fetchedAt = new Date();
      let added = 0;
      if (!listing) run.skipped++;
      else if (await itemRepository.existsBy({ runId: id, sourceKey: listing.sourceKey })) run.duplicateCount++;
      else {
        await itemRepository.insert({ ...listing, runId: id, fetchedAt, propertyId: null });
        added = 1;
      }
      run.visitedUrls.push(url);
      run.pendingUrls.shift();
      run.pages++;
      run.found = await itemRepository.countBy({ runId: id });
      const limited = (run.pages >= run.maxPages || run.found >= run.maxListings) && run.pendingUrls.length > 0;
      if (limited) this.appendMessage(run, 'Đã chạm giới hạn URL hoặc listing. Bấm Crawl tiếp để dùng mốc đã lưu.');
      run.status = limited ? 'partial' : run.pendingUrls.length ? 'running' : 'completed';
      run.retryCount = 0;
      run.nextAttemptAt = null;
      run.lastErrorCode = null;
      run.lastError = null;
      run.lastProcessedAt = fetchedAt;
      run.lastPageDurationMs = Date.now() - started;
      await repository.save(run);
      return { runId: id, pages: run.pages, added, found: run.found, status: run.status, durationMs: run.lastPageDurationMs };
    });
    if (summary) this.logger.log({ event: 'crawl.page.saved', ...summary });
  }

  private async persistFailure(connection: QueryRunner, id: number, url: string, error: unknown): Promise<void> {
    const failure = classifyCrawlFailure(error);
    await this.transaction(connection, async (manager) => {
      const repository = manager.getRepository(PropertyCrawlRun);
      const run = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!run || run.status !== 'running' || run.pendingUrls[0] !== url) return;
      run.failureCount++;
      run.lastErrorCode = failure.code;
      run.lastError = failure.message.slice(0, 1000);
      run.lastProcessedAt = new Date();
      if (failure.blocked) {
        run.status = 'blocked';
        run.nextAttemptAt = new Date(Date.now() + Math.max(60000, failure.retryAfterMs));
        this.appendMessage(run, `${run.lastError} Cần kiểm tra nguồn rồi bấm Crawl tiếp; không tự lặp lại trang chặn.`);
      } else if (failure.retryable && run.retryCount < MAX_PAGE_RETRIES) {
        run.retryCount++;
        const delay = retryDelayMs(run.retryCount, failure.retryAfterMs);
        run.status = 'queued';
        run.nextAttemptAt = new Date(Date.now() + delay);
        this.appendMessage(run, `${run.lastError} Thử lại ${run.retryCount}/${MAX_PAGE_RETRIES} sau ${Math.ceil(delay / 1000)} giây.`);
      } else {
        run.status = run.found ? 'partial' : 'failed';
        run.nextAttemptAt = null;
        this.appendMessage(run, `${run.lastError}${failure.retryable ? ' Đã hết số lần tự thử lại.' : ''}`);
      }
      await repository.save(run);
      this.logger.warn({ event: 'crawl.page.failed', runId: id, code: failure.code, status: run.status, retryCount: run.retryCount, nextAttemptAt: run.nextAttemptAt });
    });
  }
}
