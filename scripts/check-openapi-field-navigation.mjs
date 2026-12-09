import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { load } from 'cheerio';
import { serveBuild } from './check-api-reference-quality.mjs';
import { connectChrome } from './lib/api-reference-quality/chrome.mjs';
import { fontFixtures } from './lib/api-reference-quality/fonts.mjs';
import {
  digest,
  git,
  sourceFingerprint,
} from './lib/api-reference-quality/policy.mjs';

/** A real destination must expose the field name and the beginning of its prose.
 * Requiring the entire row to fit would wrongly reject long explanations. */
export function inspectFieldDestination(anchor) {
  const matches = [...document.querySelectorAll('[id]')].filter(
    (element) => element.id === anchor,
  );
  const row = matches[0]?.closest(
    '.openapi-schema-field-row, .openapi-response-header-row',
  );
  const name = row?.querySelector('code');
  const description = row?.querySelector(
    '.openapi-schema-field-description, .openapi-schema-description',
  );
  const nameRect = name?.getBoundingClientRect();
  const descriptionRect = description?.getBoundingClientRect();
  const header = document.querySelector('[data-testid="docs-shell-header"]');
  const headerRect = header?.getBoundingClientRect();
  const headerStyle = header ? getComputedStyle(header) : null;
  const headerValid =
    !!headerRect &&
    headerRect.width > 0 &&
    headerRect.height > 0 &&
    headerRect.bottom > 0 &&
    headerRect.top < innerHeight &&
    !header?.closest('[hidden],[aria-hidden="true"],[inert]') &&
    headerStyle?.display !== 'none' &&
    headerStyle?.visibility !== 'hidden' &&
    headerStyle?.opacity !== '0';
  const headerBottom = headerRect?.bottom ?? null;
  const highlighted =
    row?.hasAttribute('data-openapi-schema-highlighted') ?? false;
  const hidden = !!row?.closest('[hidden]');
  const nameVisible =
    headerValid &&
    !!nameRect &&
    nameRect.width > 0 &&
    nameRect.height > 0 &&
    nameRect.top >= headerBottom &&
    nameRect.bottom <= innerHeight &&
    nameRect.left >= 0 &&
    nameRect.right <= innerWidth;
  const descriptionVisible =
    headerValid &&
    !!description?.textContent.trim() &&
    !!descriptionRect &&
    descriptionRect.width > 0 &&
    descriptionRect.height > 0 &&
    descriptionRect.top >= headerBottom &&
    descriptionRect.top < innerHeight &&
    descriptionRect.bottom > headerBottom &&
    descriptionRect.left < innerWidth &&
    descriptionRect.right > 0;
  return {
    url: location.href,
    matches: matches.length,
    name: name?.textContent,
    highlighted,
    hidden,
    nameVisible,
    descriptionVisible,
    nameRect: nameRect?.toJSON(),
    descriptionRect: descriptionRect?.toJSON(),
    headerBottom,
    headerValid,
    viewport: { width: innerWidth, height: innerHeight },
    passed:
      matches.length === 1 &&
      highlighted &&
      !hidden &&
      nameVisible &&
      descriptionVisible,
  };
}

export function selectFieldCases(fixture, region) {
  const selected = fixture.cases.filter(
    (item) => !item.regions || item.regions.includes(region),
  );
  const omitted = fixture.cases.filter(
    (item) => item.regions && !item.regions.includes(region),
  );
  if (!selected.length)
    throw new Error('No field navigation cases for ' + region);
  if (omitted.some((item) => !item.reason))
    throw new Error('Regional field omission needs an explicit reason');
  return {
    selected,
    omitted: omitted.map((item) => ({ ...item, status: 'N/A' })),
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      region: { type: 'string' },
      root: { type: 'string', default: 'dist/client' },
      origin: { type: 'string' },
      out: { type: 'string' },
      'font-cache': { type: 'string' },
    },
    strict: true,
  });
  if (!['cn', 'global'].includes(values.region))
    throw new Error('Provide --region cn|global');
  const locale = values.region === 'cn' ? 'zh-CN' : 'en';
  const out =
    values.out ??
    `.agent/artifacts/api-reference-quality/${values.region}/field-navigation`;
  await mkdir(out, { recursive: true });
  const report = {
    status: 'INCOMPLETE',
    startedAt: new Date().toISOString(),
    head: git('rev-parse', 'HEAD'),
    source: sourceFingerprint(),
    region: values.region,
    root: path.resolve(values.root),
    results: [],
  };
  const save = () =>
    writeFile(path.join(out, 'browser.json'), JSON.stringify(report, null, 2));
  await save();
  let chrome, server;
  try {
    let fonts;
    if (values['font-cache']) {
      fonts = new Map(JSON.parse(await readFile(values['font-cache'], 'utf8')));
      const styles = await Promise.all(
        ['src/styles/app.css', 'src/styles/app.zh-cn.css'].map((file) =>
          readFile(file, 'utf8'),
        ),
      );
      const declared = new Set(
        styles.flatMap((css) =>
          [
            ...css.matchAll(/url\(["']?(https:\/\/[^\s"')]+\.woff2)["']?\)/g),
          ].map((match) => match[1]),
        ),
      );
      if (fonts.size !== declared.size)
        throw new Error('Font cache differs from declared URLs');
      for (const [url, font] of fonts)
        if (
          !declared.has(url) ||
          digest(Buffer.from(font.body, 'base64')) !== font.hash ||
          Buffer.from(font.body, 'base64').subarray(0, 4).toString() !== 'wOF2'
        )
          throw new Error('Invalid font cache ' + url);
    } else fonts = await fontFixtures('fixture');
    report.fontDelivery = {
      mode: values['font-cache'] ? 'cached-fixture' : 'fixture',
      fixtures: [...fonts].map(([url, font]) => ({
        url,
        hash: font.hash,
        bytes: font.bytes,
      })),
      limitation:
        'Exact recorded font bytes through CDP; this does not certify production CDN/CORS.',
    };
    server = values.origin
      ? { origin: values.origin, close: async () => {} }
      : await serveBuild(values.root, values.region);
    report.origin = server.origin;
    chrome = await connectChrome();
    report.browser = await chrome.send('Browser.getVersion');
    const { targetId } = await chrome.send('Target.createTarget', {
      url: 'about:blank',
    });
    const { sessionId: sid } = await chrome.send('Target.attachToTarget', {
      targetId,
      flatten: true,
    });
    await chrome.send('Page.enable', {}, sid);
    let fontError;
    chrome.events.set(sid, [
      (message) => {
        if (message.method !== 'Fetch.requestPaused') return;
        const font = fonts.get(message.params.request.url);
        (font
          ? chrome.send(
              'Fetch.fulfillRequest',
              {
                requestId: message.params.requestId,
                responseCode: 200,
                responseHeaders: [
                  { name: 'Content-Type', value: 'font/woff2' },
                  { name: 'Access-Control-Allow-Origin', value: '*' },
                ],
                body: font.body,
              },
              sid,
            )
          : chrome.send(
              'Fetch.continueRequest',
              { requestId: message.params.requestId },
              sid,
            )
        ).catch((error) => {
          fontError = error;
        });
      },
    ]);
    await chrome.send(
      'Fetch.enable',
      {
        patterns: [...fonts.keys()].map((urlPattern) => ({
          urlPattern,
          requestStage: 'Request',
        })),
      },
      sid,
    );
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const wait = async (expression) => {
      const started = Date.now();
      while (Date.now() - started < 25000) {
        try {
          if (await chrome.evaluate(sid, expression)) return;
        } catch {}
        await pause(100);
      }
      throw new Error('Browser did not become ready: ' + expression);
    };
    const fixtureText = await readFile(
      'scripts/openapi-field-navigation-cases.json',
      'utf8',
    );
    report.fixture = digest(fixtureText);
    const cases = selectFieldCases(JSON.parse(fixtureText), values.region);
    report.omitted = cases.omitted;
    report.expectedStates = cases.selected.length * 4;
    for (const viewport of [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'phone', width: 390, height: 844 },
    ]) {
      await chrome.send(
        'Emulation.setDeviceMetricsOverride',
        {
          width: viewport.width,
          height: viewport.height,
          deviceScaleFactor: 1,
          mobile: false,
        },
        sid,
      );
      for (const item of JSON.parse(fixtureText).cases.filter(
        (item) => !item.regions || item.regions.includes(values.region),
      )) {
        const html = await readFile(
          path.join(values.root, locale, item.page, 'index.html'),
          'utf8',
        );
        const $ = load(html);
        const targets = $('script[data-openapi-search-targets]')
          .toArray()
          .flatMap((element) => JSON.parse($(element).text()));
        const target = targets.find((target) => target.path === item.path);
        if (!target)
          throw new Error(
            'Missing published field ' + item.page + ' ' + item.path,
          );
        const url = new URL(
          (values.region === 'global' ? '/en' : '') +
            item.page +
            '#' +
            target.anchor,
          server.origin,
        ).href;
        for (const mode of ['fresh', 'refresh']) {
          const result = { item, target, viewport, mode, html: digest(html) };
          report.results.push(result);
          try {
            if (mode === 'fresh') {
              await chrome.send('Page.navigate', { url: 'about:blank' }, sid);
              await wait(
                `location.href === 'about:blank' && document.readyState === 'complete'`,
              );
              const navigation = await chrome.send(
                'Page.navigate',
                { url },
                sid,
              );
              if (!navigation.loaderId)
                throw new Error(
                  'Fresh field navigation did not create a new document',
                );
              result.loaderId = navigation.loaderId;
            } else await chrome.send('Page.reload', { ignoreCache: true }, sid);
            await wait(
              `document.getElementById(${JSON.stringify(target.anchor)})?.closest('.openapi-schema-field-row, .openapi-response-header-row')?.hasAttribute('data-openapi-schema-highlighted')`,
            );
            await wait(`document.fonts.status === 'loaded'`);
            await pause(700);
            result.actual = await chrome.evaluate(
              sid,
              `(${inspectFieldDestination.toString()})(${JSON.stringify(target.anchor)})`,
            );
            result.destinationMatches =
              new URL(result.actual.url).pathname === new URL(url).pathname &&
              new URL(result.actual.url).hash === new URL(url).hash;
            result.passed = result.actual.passed && result.destinationMatches;
            if (!result.passed) {
              const png = await chrome.send(
                'Page.captureScreenshot',
                { format: 'png' },
                sid,
              );
              result.screenshot = `${viewport.name}-${item.path.replaceAll('.', '-')}-${mode}.png`;
              await writeFile(
                path.join(out, result.screenshot),
                Buffer.from(png.data, 'base64'),
              );
            }
          } catch (error) {
            result.error = String(error);
            result.passed = false;
          }
          console.log(item.path, viewport.name, mode, result.passed);
          await save();
        }
      }
    }
    if (fontError) throw fontError;
    report.status =
      report.results.length === report.expectedStates &&
      report.results.every((result) => result.passed)
        ? 'PASS'
        : 'FAIL';
  } catch (error) {
    report.error = String(error);
    throw error;
  } finally {
    report.finishedAt = new Date().toISOString();
    await save();
    await chrome?.close();
    await server?.close();
  }
  console.log(
    JSON.stringify({
      status: report.status,
      region: values.region,
      states: report.results.length,
      out,
    }),
  );
  if (report.status !== 'PASS') process.exitCode = 1;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
