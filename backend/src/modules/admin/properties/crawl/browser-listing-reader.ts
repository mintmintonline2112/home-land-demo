import { chromium, errors } from 'playwright-core';
import { parseBrowserListing } from './browser-listing-parser';
import { browserListingUrl, type BrowserListingSource } from './browser-listing-source';
import { CrawlFailure, requireHtmlResponse } from './crawl-failure';
import type { CrawlPage } from './zillow-parser';

export async function readBrowserListing(input: string, source: BrowserListingSource, signal: AbortSignal): Promise<CrawlPage> {
  const hosts = new Set([source.host]);
  const url = browserListingUrl(input, hosts);
  if (!url) throw new CrawlFailure('BROWSER_SOURCE_URL', 'URL chi tiết không thuộc nguồn trình duyệt đã cấu hình.');
  signal.throwIfAborted();

  const browser = await chromium.launch({ executablePath: source.executablePath, chromiumSandbox: true, timeout: 10000 }).catch(() => {
    throw new CrawlFailure('BROWSER_UNAVAILABLE', 'Không mở được Chromium. Kiểm tra đường dẫn Chrome và quyền chạy của backend.');
  });
  const cancel = () => { void browser.close().catch((): void => undefined); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    signal.throwIfAborted();
    const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false });
    let navigationFailure: CrawlFailure | undefined;
    await context.routeWebSocket('**/*', async (socket) => { await socket.close(); });
    await context.route('**/*', async (route) => {
      const request = route.request();
      const navigation = request.isNavigationRequest();
      const requested = browserListingUrl(request.url(), hosts);
      if (!requested || request.method() !== 'GET' || ['image', 'font', 'media'].includes(request.resourceType()) || (navigation && requested !== url)) {
        await route.abort();
        return;
      }
      // Kiểm tra phản hồi đầu tiên để URL từ nguồn không chuyển hướng trình duyệt sang host khác.
      try {
        const response = await route.fetch({ maxRedirects: 0, timeout: 10000 });
        try {
          if ([301, 302, 303, 307, 308].includes(response.status())) {
            throw new CrawlFailure('BROWSER_REDIRECT', 'Nguồn chuyển hướng. Hãy dùng URL chi tiết đích trên cùng host đã cấu hình.');
          }
          if (navigation) {
            const headers = response.headers();
            requireHtmlResponse(response.status(), headers['content-type'], headers['retry-after']);
          }
          await route.fulfill({ response });
        } finally { await response.dispose(); }
      } catch (error) {
        if (navigation && error instanceof CrawlFailure) navigationFailure = error;
        if (navigation && error instanceof errors.TimeoutError) navigationFailure = new CrawlFailure('BROWSER_TIMEOUT', 'Trình duyệt tải trang quá lâu.', true);
        await route.abort().catch((): void => undefined);
      }
    });

    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 }).catch((error: unknown) => {
      if (navigationFailure) throw navigationFailure;
      if (error instanceof errors.TimeoutError) throw new CrawlFailure('BROWSER_TIMEOUT', 'Trình duyệt tải trang quá lâu.', true);
      throw new CrawlFailure('BROWSER_NAVIGATION', 'Trình duyệt không tải được trang chi tiết.');
    });
    if (!response) throw new CrawlFailure('BROWSER_NAVIGATION', 'Trình duyệt không nhận được phản hồi của trang chi tiết.');
    const ready = await page.waitForFunction(() => {
      const text = document.body?.innerText.slice(0, 500) ?? '';
      if (/^\s*(?:human verification|access denied|just a moment|robot check|verify you are human)/i.test(document.title) ||
        /press\s*&\s*hold\s+to\s+confirm|verify you are human/i.test(text) || document.querySelector('#px-captcha')) return 'blocked';
      const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')];
      return scripts.some((script) => script.textContent?.includes('RealEstateListing')) ? 'ready' : false;
    }, null, { timeout: 5000 }).catch((error: unknown) => {
      if (error instanceof errors.TimeoutError) throw new CrawlFailure('BROWSER_LISTING_SCHEMA', 'Trang không hiển thị dữ liệu RealEstateListing.');
      throw error;
    });
    if (await ready.jsonValue() === 'blocked') throw new CrawlFailure('HUMAN_VERIFICATION', 'Nguồn yêu cầu xác minh người dùng. Đã giữ URL chi tiết.', false, true, 60000);
    const scripts = await page.locator('script[type="application/ld+json"]').evaluateAll((elements) =>
      elements.slice(0, 30).map((element) => element.textContent ?? '').filter((value) => value.length <= 500000),
    );
    const listing = parseBrowserListing(scripts, url, source.imageHosts);
    return { listings: listing ? [listing] : [], nextUrl: null, total: 1, skipped: listing ? 0 : 1, limitedBySource: false };
  } finally {
    signal.removeEventListener('abort', cancel);
    await browser.close().catch((): void => undefined);
  }
}
