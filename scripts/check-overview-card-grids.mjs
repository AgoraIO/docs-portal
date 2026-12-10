// Run with Bun so the fixture uses the actual TSX component registry.
// This browser regression needs agent-browser and its installed Chrome.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build } from 'vite';
import { getOverviewMDXComponents } from '../src/components/docs-overview/mdx-components.tsx';
import { connectChrome } from './lib/api-reference-quality/chrome.mjs';

const output = path.resolve('.agent/artifacts/overview-card-grid-regression');
const widths = [320, 620, 624, 800, 960, 1161, 1600];
const counts = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const fontSizes = [16, 20, 32];
const report = {
  componentHash: createHash('sha256')
    .update(await readFile('src/components/docs-overview/mdx-components.tsx'))
    .digest('hex'),
  results: [],
  calibration: [],
  failures: [],
};
await mkdir(output, { recursive: true });
const chrome = await connectChrome();

try {
  for (const locale of ['zh-CN', 'en']) {
    const cssFile = locale === 'zh-CN' ? 'app.zh-cn.css' : 'app.css';
    const bundle = await build({
      configFile: false,
      publicDir: false,
      logLevel: 'error',
      plugins: [tailwindcss()],
      build: {
        write: false,
        cssMinify: 'lightningcss',
        rollupOptions: { input: path.resolve('src/styles', cssFile) },
      },
    });
    const assets = (Array.isArray(bundle) ? bundle : [bundle]).flatMap(
      (item) => item.output,
    );
    const css = assets
      .filter((item) => item.type === 'asset' && item.fileName.endsWith('.css'))
      .map((item) => String(item.source))
      .join('\n');
    if (!css) throw new Error(`No compiled stylesheet for ${locale}`);
    await writeFile(path.join(output, `${locale}.css`), css);

    const Grid = getOverviewMDXComponents(
      `${locale}/realtime-media/overview.mdx`,
    ).SolutionCardGrid;
    const fixtures = ['small', 'large'].flatMap((size) =>
      counts.map((count) => ({
        size,
        count,
        // Null children and a Fragment must not distort the DOM card count.
        html: renderToStaticMarkup(
          createElement(
            Grid,
            { size },
            null,
            createElement(
              Fragment,
              null,
              ...Array.from({ length: count }, (_, index) =>
                createElement('div', { key: index, style: { height: 10 } }),
              ),
            ),
            false,
          ),
        ),
      })),
    );
    const { targetId } = await chrome.send('Target.createTarget', {
      url: 'about:blank',
    });
    const { sessionId } = await chrome.send('Target.attachToTarget', {
      targetId,
      flatten: true,
    });
    await chrome.send('Page.enable', {}, sessionId);
    const { frameTree } = await chrome.send('Page.getFrameTree', {}, sessionId);
    await chrome.send(
      'Page.setDocumentContent',
      {
        frameId: frameTree.frame.id,
        html: `<!doctype html><style>${css}</style><body></body>`,
      },
      sessionId,
    );
    const result = await chrome.evaluate(
      sessionId,
      `(() => {
        const fixtures = ${JSON.stringify(fixtures)};
        const results = [], failures = [], calibration = [];
        const columns = grid => {
          const boxes = [...grid.children].map(e => e.getBoundingClientRect());
          return boxes.filter(b => Math.abs(b.top - boxes[0].top) < 1).length;
        };
        for (const fontSize of ${JSON.stringify(fontSizes)}) {
          document.documentElement.style.fontSize = fontSize + 'px';
          for (const width of ${JSON.stringify(widths)}) for (const fixture of fixtures) {
            const host = document.createElement('div');
            host.style.width = width + 'px';
            host.innerHTML = fixture.html;
            document.body.append(host);
            const grid = host.firstElementChild;
            const actual = columns(grid);
            const overflow = grid.scrollWidth > grid.clientWidth + 1;
            const min = fixture.size === 'small' ? '19rem' : '18rem';
            grid.style.gridTemplateColumns = 'repeat(auto-fit,minmax(min(100%,' + min + '),1fr))';
            const baseline = columns(grid);
            const expected = fixture.count === 4 ? Math.min(2, baseline) : baseline;
            const row = {fontSize, width, size: fixture.size, count: fixture.count, actual, baseline, expected, overflow};
            results.push(row);
            if (actual !== expected || overflow) failures.push(row);
            // Prove that this probe catches the rejected blanket two-column cap.
            const gap = getComputedStyle(grid).columnGap;
            grid.style.gridTemplateColumns = 'repeat(auto-fit,minmax(min(100%,max(' + min + ',calc((100% - ' + gap + ') / 2))),1fr))';
            const blanketColumns = columns(grid);
            if (fixture.count !== 4 && blanketColumns !== expected) calibration.push(row);
            host.remove();
          }
        }
        return {results, failures, calibration};
      })()`,
    );
    report.results.push({ locale, checks: result.results.length });
    report.failures.push(...result.failures.map((row) => ({ locale, ...row })));
    report.calibration.push({ locale, caught: result.calibration.length });
    if (!result.calibration.length) {
      throw new Error(
        `Regression probe failed to catch the blanket cap: ${locale}`,
      );
    }
    await chrome.send('Target.closeTarget', { targetId });
  }
  await writeFile(
    path.join(output, 'report.json'),
    JSON.stringify(report, null, 2),
  );
  if (report.failures.length) {
    throw new Error(
      `Card grid regressions: ${JSON.stringify(report.failures)}`,
    );
  }
  console.log(JSON.stringify(report));
} finally {
  await chrome.close();
}
