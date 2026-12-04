import { writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';
import {
  GLOBAL_GOLDEN_SEARCH_CASES,
  matchesGoldenDestination,
} from '../src/lib/search/golden-search-queries';

// Exercise the deployed dialog, its filters, result ordering and outbound link.
const base = process.env.SEARCH_UI_ORIGIN ?? 'https://docs.agora.io';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE_PATH,
});
const observations = [];

async function selectFilter(page: Page, label: string, value: string) {
  const option = new RegExp(`^${value}\\b`, 'i');
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option }).click();
}

try {
  for (const test of GLOBAL_GOLDEN_SEARCH_CASES.filter(
    (test) => test.firstResult,
  )) {
    const context = await browser.newContext();
    // Keep scheduled probes out of production visitor analytics.
    await context.route(/\/(?:i\/v0\/e|e|capture|batch)\/?(?:\?|$)/, (route) =>
      route.request().method() === 'POST' ? route.abort() : route.continue(),
    );
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const dialog = page.getByRole('dialog', { name: 'Search docs' });
    const options = dialog.locator('[role="option"]');
    const filters = {
      query: test.query,
      product: test.product,
      platform: test.platform,
    };
    try {
      await page.goto(new URL('/en/introduction', base).href, {
        waitUntil: 'load',
        timeout: 60000,
      });
      // The server renders the button before the client attaches its handler.
      const openSearch = page.getByRole('button', {
        name: 'Search docs',
        exact: true,
      });
      for (let attempt = 0; attempt < 3; attempt++) {
        if (await dialog.isVisible()) break;
        await openSearch.click();
        try {
          await dialog.waitFor({ timeout: 6000 });
          break;
        } catch (error) {
          if (attempt === 2) throw error;
        }
      }
      if (test.product) await selectFilter(page, 'All products', test.product);
      if (test.platform)
        await selectFilter(page, 'All platforms', test.platform);
      await dialog
        .getByRole('combobox', { name: '', exact: true })
        .fill(test.query);
      const first = options.first();
      await first.filter({ hasText: test.query }).waitFor({ timeout: 12000 });
      const [target] = await Promise.all([
        context.waitForEvent('page', { timeout: 10000 }),
        first.click(),
      ]);
      if (!test.expectedUrl)
        throw new Error('Missing expected SDK destination');
      await target.waitForURL(
        (url) => matchesGoldenDestination(test, url.href),
        {
          timeout: 12000,
          waitUntil: 'domcontentloaded',
        },
      );
      const anchor = new URL(target.url()).hash.slice(1);
      if (anchor)
        await target
          .locator(`[id="${anchor}"], a[name="${anchor}"]`)
          .first()
          .waitFor({ state: 'attached', timeout: 10000 });
      // Some generated pages link to #content at the top of the class. Check
      // the definition is actually present even when the link is coarse.
      await target
        .getByRole('heading', { name: test.query, exact: true })
        .first()
        .waitFor({ state: 'attached', timeout: 10000 });
      observations.push({
        ...filters,
        passed: true,
        destination: target.url(),
      });
    } catch (error) {
      process.exitCode = 1;
      observations.push({
        ...filters,
        passed: false,
        expectedUrl: test.expectedUrl,
        actualOptions: (await options.allTextContents()).slice(0, 3),
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify(observations, null, 2));
if (process.env.SEARCH_UI_REPORT) {
  await writeFile(
    process.env.SEARCH_UI_REPORT,
    JSON.stringify(observations, null, 2),
  );
}
