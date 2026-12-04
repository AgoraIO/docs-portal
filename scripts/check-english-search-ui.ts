import { writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';
import {
  type DestinationCase,
  ENGLISH_DESTINATION_CASES,
} from '../src/lib/search/english-destination-cases';
import { GLOBAL_GOLDEN_SEARCH_CASES } from '../src/lib/search/golden-search-queries';

// Exercise the deployed dialog, its filters, result ordering and outbound link.
const base = process.env.SEARCH_UI_ORIGIN ?? 'https://docs.agora.io';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE_PATH,
});
const observations = [];

async function selectFilter(page: Page, label: string, value: string) {
  const labelText = value === 'cpp' ? 'C++' : value;
  const escaped = labelText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const option = new RegExp(`^${escaped}(?:\\s|$)`, 'i');
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option }).click();
}

try {
  const cases: DestinationCase[] = [
    ...GLOBAL_GOLDEN_SEARCH_CASES.filter((test) => test.firstResult),
    ...ENGLISH_DESTINATION_CASES,
  ];
  for (const test of cases) {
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
      if (!test.expectedUrl) throw new Error('Missing search destination');
      await first
        .filter({ hasText: test.expectedTitle ?? test.query })
        .waitFor({ timeout: 12000 });
      const external = test.expectedUrl.startsWith('https://');
      const target = external
        ? (await Promise.all([context.waitForEvent('page'), first.click()]))[0]
        : page;
      if (!external) await first.click();
      const expected = new URL(test.expectedUrl, base);
      // Chromium consumes text directives when exposing location.href to script.
      const textFragment = expected.hash.startsWith('#:~:text=');
      await target.waitForURL(
        (url) =>
          url.origin === expected.origin &&
          url.pathname === expected.pathname &&
          url.search === expected.search &&
          (url.hash === expected.hash || (textFragment && !url.hash)),
        { timeout: 12000 },
      );
      if (expected.hash && !textFragment) {
        const id = decodeURIComponent(expected.hash.slice(1));
        // Older AppleDoc templates place an empty named anchor immediately before the heading.
        const selector =
          '[id=' + JSON.stringify(id) + '], a[name=' + JSON.stringify(id) + ']';
        const anchor = target.locator(selector).first();
        await anchor.waitFor({ state: 'attached' });
        if (!external || test.platformPanel)
          await anchor.waitFor({ state: 'visible' });
        if (test.platformPanel) {
          await target
            .locator('[data-platform-panel="' + test.platformPanel + '"]')
            .locator(selector)
            .first()
            .waitFor({ state: 'visible' });
        }
      }
      if (external) {
        const text = test.memberText ?? test.query;
        // Blink's text directive scrolls directly to the term in a definition list.
        const definition = textFragment
          ? target.locator('dt').filter({ hasText: text }).first()
          : target.getByRole('heading', { name: text, exact: true }).first();
        await definition.waitFor({ state: 'visible' });
        if (textFragment)
          await target.waitForFunction(
            (term) =>
              [...document.querySelectorAll('dt')].some((el) => {
                const box = el.getBoundingClientRect();
                return (
                  el.textContent?.trim() === term &&
                  box.bottom > 0 &&
                  box.top < innerHeight
                );
              }),
            text,
            { timeout: 12000 },
          );
      }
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
