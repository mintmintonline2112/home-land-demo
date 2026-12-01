/**
 * Kiểm tra migration, hàng đợi, nhập trùng, cập nhật, hủy và lỗi nguồn bằng MySQL tạm trên máy local.
 * Dùng bởi: npm run check:crawl; tự tạo / xóa database tên ngẫu nhiên, không sửa database của ứng dụng.
 * Lưu ý: không gọi Zillow; dữ liệu tổng hợp chỉ tồn tại trong database kiểm thử.
 */
import 'dotenv/config';
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import axios from 'axios';
import sharp from 'sharp';
import { createConnection } from 'mysql2/promise';
import { DataSource } from 'typeorm';
import { createTypeOrmOptionsFromEnv } from 'src/database/typeorm-options';
import { InitDatabase1789446468138 } from 'src/database/migrations/1789446468138-init_database';
import { Properties1792050784497 } from 'src/database/migrations/1792050784497-properties';
import { PropertyCoordinates1792134797782 } from 'src/database/migrations/1792134797782-property_coordinates';
import { PropertyCrawl1792200000000 } from 'src/database/migrations/1792200000000-property_crawl';
import { CrawlResilience1792200100000 } from 'src/database/migrations/1792200100000-crawl_resilience';
import { PropertyCrawlMode1792301700000 } from 'src/database/migrations/1792301700000-property_crawl_mode';
import { RemoveLegacyZillowCrawl1792301800000 } from 'src/database/migrations/1792301800000-remove_legacy_zillow_crawl';
import type { CrawledListing } from 'src/modules/admin/properties/crawl/crawled-listing';
import { Property } from 'src/modules/admin/properties/entities/property.entity';
import { PropertyCrawlItem } from 'src/modules/admin/properties/crawl/property-crawl-item.entity';
import { PropertyCrawlRun } from 'src/modules/admin/properties/crawl/property-crawl-run.entity';
import { PropertyCrawlService } from 'src/modules/admin/properties/crawl/property-crawl.service';
import { AppCacheService } from 'src/common/cache/app-cache.service';
import { CrawlFailure } from 'src/modules/admin/properties/crawl/crawl-failure';
import { LibraryService } from 'src/modules/admin/library/library.service';
import { PropertiesService } from 'src/modules/admin/properties/properties.service';
import { Media } from 'src/modules/admin/library/media.entity';

async function main() {
  Logger.overrideLogger(['error']);
  if (!['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST ?? '') || process.env.DB_TYPE !== 'mysql') throw new Error('Kiểm thử chỉ chạy với MySQL local.');
  const databaseName = `crawl_check_${randomBytes(6).toString('hex')}`;
  const connection = await createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USERNAME, password: process.env.DB_PASSWORD });
  let created = false;
  const database = new DataSource({ ...createTypeOrmOptionsFromEnv({ ...process.env, DB_NAME: databaseName }), entities: [Property, PropertyCrawlRun, PropertyCrawlItem, Media], migrations: [InitDatabase1789446468138, Properties1792050784497, PropertyCoordinates1792134797782, PropertyCrawl1792200000000, CrawlResilience1792200100000, PropertyCrawlMode1792301700000] });
  const uploadFixtureRoot = await mkdtemp(join(tmpdir(), 'property-crawl-check-'));
  const originalAdapter = axios.defaults.adapter;
  try {
    await connection.query(`CREATE DATABASE \`${databaseName}\``);
    created = true;
    await database.initialize();
    await database.runMigrations();
    const runs = database.getRepository(PropertyCrawlRun);
    const items = database.getRepository(PropertyCrawlItem);
    const properties = database.getRepository(Property);
    let invalidations = 0;
    let failCacheRefresh = false;
    const cache = { invalidate: async () => { invalidations++; if (failCacheRefresh) throw new Error('Cache unavailable'); } } as unknown as AppCacheService;
    const media = database.getRepository(Media);
    const cwd = process.cwd();
    process.chdir(uploadFixtureRoot);
    const library = new LibraryService(media, database);
    const propertiesService = { fillMissingCoordinates: async () => 0 } as unknown as PropertiesService;
    process.chdir(cwd);
    const service = new PropertyCrawlService(runs, items, database, cache, library, propertiesService);
    process.env.PROPERTY_CRAWL_BROWSER_HOST = 'listings.partner.test';
    process.env.PROPERTY_CRAWL_CHROME_PATH = process.execPath;
    const browserUrl = (number: number) => 'https://listings.partner.test/homes/' + number;
    const downloader = service as unknown as { readPage: (url: string) => Promise<CrawledListing | null> };
    let price = 1200000;
    let distinctListings = false;
    let listingKey = '123';
    const downloadedUrls: string[] = [];
    const downloadFixture = async (url: string): Promise<CrawledListing> => {
      downloadedUrls.push(url);
      const sourceKey = distinctListings ? new URL(url).pathname.split('/').pop()! : listingKey;
      return { sourceKey, sourceUrl: url, data: {
        title: 'Test listing', city: 'Irvine', state: 'CA', type: 'house', price, region: 'california', baths: 2.5,
      } };
    };
    downloader.readPage = downloadFixture;
    await assert.rejects(() => service.start({ urls: ['https://127.0.0.1/private'], maxPages: 2, maxListings: 10 }));
    const run = await service.start({ urls: [browserUrl(1), browserUrl(2)], maxPages: 2, maxListings: 10 });
    assert.equal(run.mode, 'browser');
    await service.processNextPage();
    assert.equal((await service.getRun(run.id)).status, 'running');
    assert.equal(await properties.count(), 0);
    await service.processNextPage();
    assert.equal((await service.getRun(run.id)).status, 'completed');
    assert.equal((await service.getRun(run.id)).duplicateCount, 1);
    const preview = await service.listItems(run.id, 1);
    assert.equal(preview.total, 1);
    const itemId = preview.items[0].id;
    assert.equal(preview.unimportedTotal, 1);
    assert.deepEqual(await service.selectUnimportedItems(run.id), { itemIds: [itemId], count: 1 });
    assert.deepEqual(await service.importItems(run.id, { itemIds: [itemId], publish: false }), { created: 1, updated: 0, skipped: 0 });
    assert.deepEqual(await service.selectUnimportedItems(run.id), { itemIds: [], count: 0 });
    assert.equal((await service.listItems(run.id, 1)).importedTotal, 1);
    await assert.rejects(() => service.selectUnimportedItems(999999));
    let property = await properties.findOneByOrFail({ sourceKey: '123' });
    assert.equal(Boolean(property.isActive), false);
    assert.equal(Number(property.baths), 2.5);
    assert.deepEqual(await service.importItems(run.id, { itemIds: [itemId], publish: false }), { created: 0, updated: 0, skipped: 1 });
    await properties.update(property.id, { isFeatured: true, isActive: true, description: 'Biên tập riêng' });
    await items.update(itemId, { fetchedAt: new Date(Date.now() - 10000) });
    await properties.update(property.id, { lastCrawledAt: new Date(Date.now() - 10000) });
    price = 1100000;
    const updatedRun = await service.start({ urls: [browserUrl(1)], maxPages: 2, maxListings: 10 });
    await service.processNextPage();
    const updatePreview = await service.listItems(updatedRun.id, 1);
    assert.deepEqual((await service.selectUnimportedItems(updatedRun.id)).itemIds, [updatePreview.items[0].id]);
    assert.deepEqual(await service.importItems(updatedRun.id, { itemIds: [updatePreview.items[0].id], publish: false }), { created: 0, updated: 1, skipped: 0 });
    property = await properties.findOneByOrFail({ sourceKey: '123' });
    assert.equal(property.price, price);
    assert.equal(Boolean(property.isFeatured), true);
    assert.equal(Boolean(property.isActive), true);
    assert.equal(property.description, 'Biên tập riêng');
    await assert.rejects(() => service.importItems(updatedRun.id, { itemIds: [itemId], publish: true }));
    const cancelled = await service.start({ urls: [browserUrl(1)], maxPages: 2, maxListings: 10 });
    await service.cancel(cancelled.id);
    await service.processNextPage();
    assert.equal((await service.getRun(cancelled.id)).pages, 0);
    const limited = await service.start({ urls: [browserUrl(1), browserUrl(2)], maxPages: 1, maxListings: 10 });
    await service.processNextPage();
    assert.equal((await service.getRun(limited.id)).status, 'partial');
    const checkpoint = (await service.listRuns()).find((entry) => entry.id === limited.id)!.checkpoint;
    assert.equal(checkpoint.lastPage, 1);
    assert.equal(checkpoint.nextPage, 2);
    await service.resume(limited.id, { additionalPages: 1, additionalListings: 10 });
    await assert.rejects(() => service.resume(limited.id, { additionalPages: 1, additionalListings: 10 }));
    await service.processNextPage();
    assert.equal(downloadedUrls[downloadedUrls.length - 1], browserUrl(2));
    assert.equal((await service.getRun(limited.id)).status, 'completed');
    assert.equal((await service.listItems(limited.id, 1)).total, 1);
    await assert.rejects(() => service.resume(limited.id, { additionalPages: 1, additionalListings: 10 }));
    const blocked = await service.start({ urls: [browserUrl(1)], maxPages: 2, maxListings: 10 });
    downloader.readPage = async () => { throw new Error('HTTP 403'); };
    await service.processNextPage();
    assert.equal((await service.getRun(blocked.id)).status, 'failed');
    assert.equal((await service.listItems(blocked.id, 1)).total, 0);
    assert.equal(await properties.count(), 1);
    assert.equal(invalidations, 2);
    downloader.readPage = downloadFixture;
    await service.resume(blocked.id, { additionalPages: 1, additionalListings: 10 });
    await service.processNextPage();
    assert.equal((await service.getRun(blocked.id)).status, 'completed');
    distinctListings = true;
    const fivePages = await service.start({ urls: Array.from({ length: 10 }, (_, index) => browserUrl(index + 1)), maxPages: 5, maxListings: 100 });
    for (let index = 0; index < 5; index++) await service.processNextPage();
    assert.equal((await service.getRun(fivePages.id)).pages, 5);
    assert.equal((await service.getRun(fivePages.id)).pendingUrls[0], browserUrl(6));
    const restarted = new PropertyCrawlService(runs, items, database, cache, library, propertiesService);
    (restarted as unknown as { readPage: typeof downloadFixture }).readPage = downloadFixture;
    await restarted.resume(fivePages.id, { additionalPages: 5, additionalListings: 100 });
    await restarted.processNextPage();
    assert.equal(downloadedUrls[downloadedUrls.length - 1], browserUrl(6));
    for (let index = 0; index < 4; index++) await restarted.processNextPage();
    assert.equal((await restarted.getRun(fivePages.id)).pages, 10);
    assert.equal((await restarted.getRun(fivePages.id)).status, 'completed');
    assert.equal((await restarted.listItems(fivePages.id, 1)).total, 10);

    distinctListings = false;
    const retryRun = await service.start({ urls: [browserUrl(1)], maxPages: 2, maxListings: 100 });
    let attempts = 0;
    downloader.readPage = async () => { attempts++; throw new CrawlFailure('HTTP_503', 'Temporary failure', true); };
    await service.processNextPage();
    let retryState = await service.getRun(retryRun.id);
    assert.equal(retryState.status, 'queued');
    assert.equal(retryState.retryCount, 1);
    assert.equal(retryState.pages, 0);
    assert.ok(retryState.nextAttemptAt!.getTime() > Date.now());
    await service.processNextPage();
    assert.equal(attempts, 1);
    await runs.update(retryRun.id, { nextAttemptAt: new Date(Date.now() - 1000) });
    const recovered = new PropertyCrawlService(runs, items, database, cache, library, propertiesService);
    (recovered as unknown as { readPage: typeof downloadFixture }).readPage = downloadFixture;
    await recovered.processNextPage();
    retryState = await service.getRun(retryRun.id);
    assert.equal(retryState.status, 'completed');
    assert.equal(retryState.retryCount, 0);
    assert.equal(retryState.failureCount, 1);
    assert.equal(retryState.lastError, null);

    const exhausted = await service.start({ urls: [browserUrl(1)], maxPages: 2, maxListings: 100 });
    for (let index = 0; index < 4; index++) {
      await service.processNextPage();
      await runs.update(exhausted.id, { nextAttemptAt: new Date(Date.now() - 1000) });
    }
    assert.equal((await service.getRun(exhausted.id)).status, 'failed');
    assert.equal((await service.getRun(exhausted.id)).failureCount, 4);
    assert.equal((await service.getRun(exhausted.id)).retryCount, 3);

    const sourceBlocked = await service.start({ urls: [browserUrl(1)], maxPages: 2, maxListings: 100 });
    downloader.readPage = async () => { throw new CrawlFailure('HTTP_429', 'Rate limited', false, true, 120000); };
    await service.processNextPage();
    assert.equal((await service.getRun(sourceBlocked.id)).status, 'blocked');
    await assert.rejects(() => service.resume(sourceBlocked.id, { additionalPages: 1, additionalListings: 100 }));
    const waitingRun = await service.start({ urls: [browserUrl(1)], maxPages: 1, maxListings: 100 });
    downloader.readPage = downloadFixture;
    const beforeCooldown = downloadedUrls.length;
    await service.processNextPage();
    assert.equal(downloadedUrls.length, beforeCooldown);
    await runs.update(sourceBlocked.id, { nextAttemptAt: new Date(Date.now() - 1000) });
    await service.processNextPage();
    assert.equal((await service.getRun(waitingRun.id)).status, 'completed');
    assert.equal((await service.getRun(sourceBlocked.id)).status, 'blocked');
    await service.resume(sourceBlocked.id, { additionalPages: 1, additionalListings: 100 });
    await service.processNextPage();
    assert.equal((await service.getRun(sourceBlocked.id)).status, 'completed');

    const fairFirst = await service.start({ urls: [browserUrl(1), browserUrl(2)], maxPages: 2, maxListings: 100 });
    const fairSecond = await service.start({ urls: [browserUrl(1)], maxPages: 1, maxListings: 100 });
    const fairFixtureTime = Date.now();
    await runs.update(fairFirst.id, { createdAt: new Date(fairFixtureTime - 2000) });
    await runs.update(fairSecond.id, { createdAt: new Date(fairFixtureTime - 1000) });
    await service.processNextPage();
    await service.processNextPage();
    assert.equal((await service.getRun(fairFirst.id)).pages, 1);
    assert.equal((await service.getRun(fairSecond.id)).pages, 1);
    await service.processNextPage();
    assert.equal((await service.getRun(fairFirst.id)).status, 'completed');

    const cancelledMidRequest = await service.start({ urls: [browserUrl(1)], maxPages: 1, maxListings: 100 });
    let signalStarted!: () => void;
    let finishDownload!: () => void;
    let startedDownload = new Promise<void>((resolve) => { signalStarted = resolve; });
    downloader.readPage = (url) => {
      signalStarted();
      return new Promise<CrawledListing | null>((resolve) => { finishDownload = () => { void downloadFixture(url).then(resolve); }; });
    };
    let inFlight = service.processNextPage();
    await startedDownload;
    await service.cancel(cancelledMidRequest.id);
    finishDownload();
    await inFlight;
    assert.equal((await service.getRun(cancelledMidRequest.id)).status, 'cancelled');
    assert.equal((await service.listItems(cancelledMidRequest.id, 1)).total, 0);

    const simultaneous = await service.start({ urls: [browserUrl(1)], maxPages: 1, maxListings: 100 });
    startedDownload = new Promise<void>((resolve) => { signalStarted = resolve; });
    inFlight = service.processNextPage();
    await startedDownload;
    assert.equal(service.processNextPage(), inFlight);
    const secondWorker = new PropertyCrawlService(runs, items, database, cache, library, propertiesService);
    let secondDownloads = 0;
    (secondWorker as unknown as { readPage: typeof downloadFixture }).readPage = async (url) => { secondDownloads++; return downloadFixture(url); };
    await secondWorker.processNextPage();
    assert.equal(secondDownloads, 0);
    finishDownload();
    await inFlight;
    assert.equal((await service.getRun(simultaneous.id)).pages, 1);

    const shutdownRun = await service.start({ urls: [browserUrl(1)], maxPages: 1, maxListings: 100 });
    const shutdownWorker = new PropertyCrawlService(runs, items, database, cache, library, propertiesService);
    startedDownload = new Promise<void>((resolve) => { signalStarted = resolve; });
    (shutdownWorker as unknown as { readPage: typeof downloadFixture }).readPage = downloader.readPage;
    const shutdownWork = shutdownWorker.processNextPage();
    await startedDownload;
    const shuttingDown = shutdownWorker.onModuleDestroy();
    finishDownload();
    await Promise.all([shuttingDown, shutdownWork]);
    assert.equal((await service.getRun(shutdownRun.id)).status, 'running');
    assert.equal((await service.listItems(shutdownRun.id, 1)).total, 0);
    downloader.readPage = downloadFixture;
    await service.processNextPage();
    assert.equal((await service.getRun(shutdownRun.id)).status, 'completed');

    listingKey = '500001';
    const atomicRun = await service.start({ urls: [browserUrl(1)], maxPages: 1, maxListings: 100 });
    await database.query(`CREATE TRIGGER fail_crawl_progress BEFORE UPDATE ON property_crawl_runs FOR EACH ROW BEGIN IF NEW.id = ${atomicRun.id} AND NEW.pages > OLD.pages THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Simulated checkpoint failure'; END IF; END`);
    await service.processNextPage();
    assert.equal((await service.listItems(atomicRun.id, 1)).total, 0);
    assert.equal((await service.getRun(atomicRun.id)).pages, 0);
    assert.equal((await service.getRun(atomicRun.id)).pendingUrls[0], browserUrl(1));
    await database.query('DROP TRIGGER fail_crawl_progress');
    await service.resume(atomicRun.id, { additionalPages: 1, additionalListings: 100 });
    await service.processNextPage();
    assert.equal((await service.listItems(atomicRun.id, 1)).total, 1);
    failCacheRefresh = true;
    const cacheItem = (await service.listItems(atomicRun.id, 1)).items[0].id;
    assert.deepEqual(await service.importItems(atomicRun.id, { itemIds: [cacheItem], publish: false }), { created: 1, updated: 0, skipped: 0 });
    const selectionRun = await service.start({ urls: [browserUrl(1)], maxPages: 1, maxListings: 200 });
    await service.cancel(selectionRun.id);
    await items.insert(Array.from({ length: 125 }, (_, index) => ({
      runId: selectionRun.id, sourceKey: String(700000 + index), sourceUrl: `https://www.zillow.com/homedetails/test/${700000 + index}_zpid/`,
      data: { title: `Selection fixture ${index}` }, fetchedAt: new Date(), propertyId: index < 5 ? property.id : null,
    })));
    const globalSelection = await service.selectUnimportedItems(selectionRun.id);
    assert.equal(globalSelection.count, 120);
    assert.equal(new Set(globalSelection.itemIds).size, 120);
    const lastSelectionPage = await service.listItems(selectionRun.id, 3);
    assert.equal(lastSelectionPage.unimportedTotal, 120);
    assert.equal(lastSelectionPage.importedTotal, 5);
    assert.ok(lastSelectionPage.items.every((item) => globalSelection.itemIds.includes(item.id)));
    assert.ok(!(await service.listItems(selectionRun.id, 1)).items.slice(0, 5).some((item) => globalSelection.itemIds.includes(item.id)));
    await service.cancel(selectionRun.id);

    const historicalUrl = 'https://www.zillow.com/ca/';
    const legacyRun = await runs.save(runs.create({
      mode: 'zillow', status: 'queued', maxPages: 1, maxListings: 1, pages: 0, found: 1, skipped: 0,
      pendingUrls: [historicalUrl], visitedUrls: [], messages: [],
      lastErrorCode: 'HTTP_403', nextAttemptAt: new Date(Date.now() + 60000),
    }));
    await items.insert({ runId: legacyRun.id, sourceKey: '54678', sourceUrl: 'https://www.zillow.com/homedetails/fixture/54678_zpid/',
      data: { title: 'Historical fixture', city: 'Irvine', state: 'CA', type: 'house', price: 500000, region: 'california' },
      fetchedAt: new Date(), propertyId: null,
    });
    await assert.rejects(() => service.start({ urls: [historicalUrl], maxPages: 1, maxListings: 1 }));
    await assert.rejects(() => service.resume(legacyRun.id, { additionalPages: 1, additionalListings: 1 }), /Playwright/);
    const browserUrls = [browserUrl(1), browserUrl(2)];
    const browserRun = await service.start({ urls: browserUrls, maxPages: 1, maxListings: 1 });
    const browserVisits: string[] = [];
    downloader.readPage = async (url) => {
      browserVisits.push(url);
      const sourceKey = 'fixture-' + new URL(url).pathname.split('/').pop();
      return { sourceKey, sourceUrl: url, data: { title: 'Browser fixture', city: 'Irvine', state: 'CA', type: 'condo', price: 500000, region: 'california', description: 'Fixture description' } };
    };
    await service.processNextPage();
    assert.equal((await service.getRun(browserRun.id)).status, 'partial');
    assert.equal((await service.listRuns()).find(({ id }) => id === browserRun.id)?.checkpoint.nextUrl, browserUrls[1]);
    await service.resume(browserRun.id, { additionalPages: 1, additionalListings: 1 });
    await service.processNextPage();
    assert.deepEqual(browserVisits, browserUrls);
    assert.equal((await service.getRun(browserRun.id)).status, 'completed');
    const browserItems = await service.listItems(browserRun.id, 1);
    assert.equal(browserItems.total, 2);
    assert.deepEqual(await service.importItems(browserRun.id, { itemIds: browserItems.items.map(({ id }) => id), publish: false }), { created: 2, updated: 0, skipped: 0 });
    const browserProperty = await properties.findOneByOrFail({ source: 'browser', sourceKey: 'fixture-1' });
    assert.equal(browserProperty.description, 'Fixture description');
    assert.equal(browserProperty.sourceUrl, browserUrls[0]);
    assert.equal(Boolean(browserProperty.isActive), false);
    assert.equal((await service.getRun(legacyRun.id)).pages, 0);
    assert.ok(!(await service.listRuns()).some(({ id }) => id === legacyRun.id));
    const history = await service.listItems(legacyRun.id, 1);
    assert.deepEqual(await service.importItems(legacyRun.id, { itemIds: [history.items[0].id], publish: false }), { created: 1, updated: 0, skipped: 0 });
    assert.equal((await properties.findOneByOrFail({ sourceKey: '54678' })).source, 'zillow');

    if (process.env.CRAWL_CHECK_OPEN_TAB === '1') {
      const before = await properties.count();
      const capture = await service.captureOpenTab();
      assert.ok(!('waitingForVerification' in capture), 'Complete verification in the open tab before testing capture');
      assert.equal(capture.mode, 'open-tab');
      assert.equal(capture.status, 'completed');
      assert.deepEqual(capture.pendingUrls, []);
      const preview = await service.listItems(capture.id, 1);
      assert.equal(preview.total, 1);
      const source = preview.items[0].data.source;
      assert.ok(source === 'zillow' || source === 'redfin');
      assert.equal(await properties.count(), before);
      const item = preview.items[0];
      const imported = await service.importItems(capture.id, { itemIds: [item.id], publish: false });
      assert.equal(imported.created + imported.updated, 1);
      const saved = await properties.findOneByOrFail({ source, sourceKey: item.sourceKey });
      assert.equal(Boolean(saved.isActive), false);
      assert.equal((await service.listItems(capture.id, 1)).importedTotal, 1);
      assert.equal(saved.images, null);
      if (item.data.images?.length) {
        await properties.update(saved.id, { lastCrawledAt: new Date(Date.now() - 10000) });
        const recaptured = await service.captureOpenTab(source === 'redfin' ? `redfin:${item.sourceKey}` : item.sourceKey);
        assert.ok(!('waitingForVerification' in recaptured));
        const [withImages] = (await service.listItems(recaptured.id, 1)).items;
        await service.importItems(recaptured.id, { itemIds: [withImages.id], publish: false, includeSourceImages: true });
        const synced = await properties.findOneByOrFail({ id: saved.id });
        assert.equal(synced.images?.length, withImages.data.images?.length);
        if (source === 'zillow') assert.ok(synced.images?.every(({ src }) => src.startsWith('uploads/zillow/')));
        console.log('PASS: open-tab photos remain optional and selected images reach the property.');
      }
      console.log('PASS: one open tab saved as a preview, then imported as a hidden property.');
    }

    const runner = database.createQueryRunner();
    const openTabRun = await runs.save(runs.create({
      mode: 'open-tab', status: 'completed', pages: 1, found: 1, skipped: 0, maxPages: 1, maxListings: 1,
      pendingUrls: [], visitedUrls: [history.items[0].sourceUrl], messages: [],
    }));
    const historicalItem = history.items[0];
    const importedProperty = await properties.findOneByOrFail({ source: 'zillow', sourceKey: historicalItem.sourceKey });
    const sourceImages = ['cover', 'interior'].map((name) => ({
      src: `https://photos.zillowstatic.com/${name}.webp`, alt: name,
    }));
    const photoBytes = await sharp({ create: { width: 32, height: 24, channels: 3, background: '#1988ac' } }).webp().toBuffer();
    let failInterior = true;
    const photoDownloads: string[] = [];
    axios.defaults.adapter = async (config) => {
      assert.ok(config.url && sourceImages.some(({ src }) => src === config.url));
      photoDownloads.push(config.url);
      if (failInterior && config.url === sourceImages[1].src) throw new Error('Simulated image download failure');
      return { data: photoBytes, status: 200, statusText: 'OK', headers: {}, config };
    };
    await items.insert({ runId: openTabRun.id, sourceKey: historicalItem.sourceKey, sourceUrl: historicalItem.sourceUrl,
      data: { ...historicalItem.data, price: 999999, images: sourceImages },
      fetchedAt: importedProperty.lastCrawledAt!, propertyId: importedProperty.id });
    const [photoPreview] = (await service.listItems(openTabRun.id, 1)).items;
    const syncImages = { itemIds: [photoPreview.id], publish: false, includeSourceImages: true };
    const mediaBefore = await media.count();
    await assert.rejects(service.importItems(openTabRun.id, syncImages), /Chưa lưu được toàn bộ ảnh/);
    assert.deepEqual((await properties.findOneByOrFail({ id: importedProperty.id })).images, importedProperty.images);
    assert.equal(await media.count(), mediaBefore + 1);
    failInterior = false;
    assert.deepEqual(await service.importItems(openTabRun.id, syncImages), { created: 0, updated: 1, skipped: 0 });
    assert.deepEqual(await service.importItems(openTabRun.id, syncImages), { created: 0, updated: 0, skipped: 1 });
    const afterSync = await properties.findOneByOrFail({ id: importedProperty.id });
    assert.equal(await media.count(), mediaBefore + sourceImages.length);
    assert.equal(photoDownloads.filter((url) => url === sourceImages[0].src).length, 1);
    assert.equal(photoDownloads.filter((url) => url === sourceImages[1].src).length, 2);
    assert.deepEqual(afterSync.images?.map(({ alt }) => alt), sourceImages.map(({ alt }) => alt));
    for (const { src, alt } of afterSync.images ?? []) {
      assert.match(src, /^uploads\/zillow\//);
      assert.deepEqual(await readFile(join(uploadFixtureRoot, src)), photoBytes);
      const row = await media.findOneByOrFail({ path: src });
      assert.equal(row.alt, alt);
      assert.equal(row.width, 32);
      assert.ok((await library.findUsages(src)).some(({ title }) => title === afterSync.title));
    }
    assert.equal(afterSync.price, importedProperty.price);
    assert.equal(afterSync.isActive, importedProperty.isActive);
    await new RemoveLegacyZillowCrawl1792301800000().up(runner);
    assert.equal(await runs.existsBy({ id: legacyRun.id }), false);
    assert.equal(await items.countBy({ runId: legacyRun.id }), 0);
    assert.equal(await items.countBy({ runId: openTabRun.id }), 1);
    assert.equal(await items.countBy({ runId: browserRun.id }), 2);
    assert.equal((await properties.findOneByOrFail({ sourceKey: '54678' })).source, 'zillow');
    await new PropertyCrawlMode1792301700000().down(runner);
    await new CrawlResilience1792200100000().down(runner);
    await new PropertyCrawl1792200000000().down(runner);
    await new PropertyCrawl1792200000000().up(runner);
    await new CrawlResilience1792200100000().up(runner);
    await new PropertyCrawlMode1792301700000().up(runner);
    await runner.release();
    console.log('PASS: migrations, legacy cleanup, import, checkpoints, browser mode, persistent retry/exhaustion, 429 cooldown, fair scheduling, two-worker exclusion, cancel/shutdown recovery, atomic page rollback and cache failure after import.');
  } finally {
    axios.defaults.adapter = originalAdapter;
    if (database.isInitialized) await database.destroy();
    if (created && /^crawl_check_[a-f0-9]{12}$/.test(databaseName)) await connection.query(`DROP DATABASE \`${databaseName}\``);
    await connection.end();
    await rm(uploadFixtureRoot, { recursive: true, force: true });
  }
}

void main().catch((error: unknown) => { console.error(error instanceof Error ? error.stack : 'Kiểm thử thất bại'); process.exitCode = 1; });
