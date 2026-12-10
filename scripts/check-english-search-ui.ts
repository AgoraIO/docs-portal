import { writeFile } from 'node:fs/promises';
import { chromium, type Locator, type Page } from 'playwright-core';
import {
  type DestinationCase,
  ENGLISH_DESTINATION_CASES,
} from '../src/lib/search/english-destination-cases';
import { GLOBAL_GOLDEN_SEARCH_CASES } from '../src/lib/search/golden-search-queries';
import {
  englishOpenApiDefinitions,
  loadEnglishOpenApiCatalog,
  loadEnglishOpenApiContractCases,
} from './search/english-openapi-contract';
import { includePublishedDestinations } from './search/published-golden-destinations';

// Exercise the deployed dialog, its filters, result ordering and outbound link.
const base = process.env.SEARCH_UI_ORIGIN ?? 'https://docs.agora.io';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE_PATH,
});
const observations = [];
const gate = process.env.SEARCH_UI_GATE ?? 'all';
if (!['all', 'preview-blockers'].includes(gate))
  throw new Error('Invalid browser gate: ' + gate);

function exactText(title: string) {
  return new RegExp(
    '^' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$',
    'i',
  );
}

async function selectFilter(page: Page, label: string, value: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  // The dropdown's value is its published display label followed by the filter ID.
  // A product can be displayed as "Signaling" while its stable scope ID is "product:rtm".
  await page
    .locator('[role="option"][data-value$=' + JSON.stringify(' ' + value) + ']')
    .click();
}

async function assertInViewport(page: Page, target: Locator) {
  await target.waitFor({ state: 'visible' });
  const handle = await target.elementHandle();
  if (!handle) throw new Error('Search destination disappeared');
  try {
    // Playwright's visible state also passes when a heading is far below the fold.
    await page.waitForFunction(
      (element) => {
        const rect = element.getBoundingClientRect();
        return (
          rect.height > 0 &&
          rect.width > 0 &&
          rect.bottom > 0 &&
          rect.top < innerHeight &&
          rect.right > 0 &&
          rect.left < innerWidth
        );
      },
      handle,
      { timeout: 12000 },
    );
  } finally {
    await handle.dispose();
  }
}

// The client replay covers the entire catalog. Exercise each input form and
// the published product filters in the deployed dialog as well.
async function openApiBrowserCases(): Promise<DestinationCase[]> {
  const [definitions, cases] = await Promise.all([
    loadEnglishOpenApiCatalog().then(englishOpenApiDefinitions),
    loadEnglishOpenApiContractCases(),
  ]);
  const byUrl = new Map(definitions.map((item) => [item.url, item]));
  const first = definitions.find((definition) =>
    [
      definition.title,
      definition.operationId,
      `${definition.method} ${definition.path}`,
    ].every((query) =>
      cases.some(
        (row) =>
          row.query === query && !row.facets && row.expectedUrls.length === 1,
      ),
    ),
  );
  const probes = new Set(
    first
      ? [first.title, first.operationId, `${first.method} ${first.path}`]
      : [],
  );
  return cases
    .filter(
      (row) =>
        row.expectedUrls.length === 1 && (row.facets || probes.has(row.query)),
    )
    .map((row) => {
      const url = row.expectedUrls[0];
      return {
        query: row.query,
        product: row.facets?.product[0],
        expectedKind: 'rest-api',
        expectedUrl: new URL(url).pathname,
        expectedTitle: byUrl.get(url)?.title,
        firstResult: true,
        previewBlocking: false,
      };
    });
}

try {
  const cases: DestinationCase[] = [
    ...(await includePublishedDestinations(
      GLOBAL_GOLDEN_SEARCH_CASES.filter(
        (test) =>
          test.firstResult && (test.expectedUrl || test.publishedSdkSymbol),
      ),
    )),
    ...ENGLISH_DESTINATION_CASES,
    ...(await openApiBrowserCases()),
  ];
  const selected = cases.filter(
    (test) => gate === 'all' || test.previewBlocking !== false,
  );
  if (!selected.length) throw new Error('The browser gate has no cases.');
  for (const test of selected) {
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
        waitUntil: 'domcontentloaded',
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
      if (test.product)
        await selectFilter(page, 'All products', 'product:' + test.product);
      if (test.platform)
        await selectFilter(page, 'All platforms', test.platform);
      await dialog
        .getByRole('combobox', { name: '', exact: true })
        .fill(test.query);
      const first = options.first();
      const urls = test.expectedUrl
        ? [test.expectedUrl]
        : Object.keys(test.publishedDestinationKeys ?? {});
      if (!urls.length) throw new Error('Missing search destination');
      const title = test.expectedTitle ?? test.query;
      // The matched title must be on the first row, independent of its breadcrumbs and snippet.
      await first
        .locator('.font-medium')
        .filter({ hasText: exactText(title) })
        .waitFor();
      const external = urls.every((url) => url.startsWith('https://'));
      const target = external
        ? (await Promise.all([context.waitForEvent('page'), first.click()]))[0]
        : page;
      if (!external) await first.click();
      const destinations = urls.map((url) => new URL(url, base));
      // Chromium may consume text directives before it exposes location.href.
      const matches = (actual: URL, expected: URL) =>
        actual.origin === expected.origin &&
        actual.pathname === expected.pathname &&
        actual.search === expected.search &&
        (actual.hash === expected.hash ||
          (expected.hash.startsWith('#:~:text=') && !actual.hash));
      await target.waitForURL(
        (url) => destinations.some((candidate) => matches(url, candidate)),
        { timeout: 20000, waitUntil: 'domcontentloaded' },
      );
      const clicked = new URL(target.url());
      const expected = destinations.find((candidate) =>
        matches(clicked, candidate),
      );
      if (!expected)
        throw new Error(
          'Clicked URL did not resolve to a published declaration',
        );
      const textFragment = expected.hash.startsWith('#:~:text=');
      if (expected.hash && !textFragment) {
        const id = decodeURIComponent(expected.hash.slice(1));
        // Older AppleDoc templates place an empty named anchor immediately before the heading.
        const selector =
          '[id=' + JSON.stringify(id) + '], a[name=' + JSON.stringify(id) + ']';
        const anchor = target.locator(selector).first();
        await anchor.waitFor({ state: 'attached' });
        if (!external) {
          const destination = test.platformPanel
            ? target
                .locator('[data-platform-panel="' + test.platformPanel + '"]')
                .locator(selector)
                .first()
            : anchor;
          await assertInViewport(target, destination);
        }
      }
      if (external) {
        const text = test.memberText ?? test.query;
        const definition = textFragment
          ? target
              .locator('dt')
              .filter({ hasText: exactText(text) })
              .first()
          : target.getByRole('heading', { name: text, exact: true }).first();
        await assertInViewport(target, definition);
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
        actualOptions: (await options.allTextContents().catch(() => [])).slice(
          0,
          3,
        ),
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      const result = observations.at(-1);
      console.error(
        result?.passed ? 'PASS' : 'FAIL',
        JSON.stringify(filters),
        result && 'error' in result ? result.error : '',
      );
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
