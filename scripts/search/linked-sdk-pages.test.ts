import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { findLinkedSdkPages } from './linked-sdk-pages.mjs';

it('follows rendered SDK links transitively within the current publication', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'sdk-links-'));
  const sdk = '/api-reference/rtc/flutter';
  const cases = [
    [
      'chapter',
      '<a href="./stats">Stats</a><a href="./old">History</a><a href="https://other.example/api-reference/rtc/flutter/private">External</a><div data-platform-panel hidden><a href="./private">Hidden</a></div>',
    ],
    [
      'stats',
      `<pre><code><a href="/zh-CN${sdk}/enum#value">Enum</a></code></pre>`,
    ],
    [
      'enum',
      '<a href="./stats">Cycle</a><a href="/api-reference/rtc/other/guide/ios">Only iOS</a>',
    ],
    ['old', ''],
    ['private', ''],
  ];
  try {
    const routes = await Promise.all(
      cases.map(async ([slug, body]) => {
        const url = `/zh-CN${sdk}/${slug}`;
        const dir = path.join(root, url);
        await mkdir(dir, { recursive: true });
        await writeFile(
          path.join(dir, 'index.html'),
          `<aside><a href="./private">Sidebar</a></aside><article data-static-docs-body>${body}</article>`,
        );
        return { url, canonicalPath: url, searchableSdkPage: slug !== 'old' };
      }),
    );
    const shared = '/api-reference/rtc/other/guide';
    for (const suffix of ['', '/ios', '/android']) {
      const url = `/zh-CN${shared}${suffix}`;
      const dir = path.join(root, url);
      await mkdir(dir, { recursive: true });
      await writeFile(
        path.join(dir, 'index.html'),
        '<article data-static-docs-body></article>',
      );
      routes.push({
        url,
        canonicalPath: `/zh-CN${shared}`,
        searchableSdkPage: true,
      });
    }
    expect(await findLinkedSdkPages(root, routes, [`${sdk}/chapter`])).toEqual(
      new Set([`${sdk}/stats`, `${sdk}/enum`, `${shared}/ios`]),
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('matches an unlinked catalog label to one published definition in that SDK', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'sdk-catalog-'));
  const sdk = '/api-reference/whiteboard/whiteboard-sdk/ios';
  try {
    const routes = await Promise.all(
      [
        'overview',
        'constants/white-render-key',
        'classes/conflict',
        'constants/conflict',
        'classes/other',
      ].map(async (slug) => {
        const url = `${sdk}/${slug}`;
        const dir = path.join(root, url);
        await mkdir(dir, { recursive: true });
        await writeFile(
          path.join(dir, 'index.html'),
          slug === 'overview'
            ? '<article data-static-docs-body><ul><li>WhiteRenderKey</li><li>Conflict</li></ul></article>'
            : '',
        );
        return {
          url,
          canonicalPath: url,
          searchableSdkPage: true,
          version: '2.16.147',
        };
      }),
    );
    expect(await findLinkedSdkPages(root, routes, [])).toEqual(
      new Set([`${sdk}/overview`, `${sdk}/constants/white-render-key`]),
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
