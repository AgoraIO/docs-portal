import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import consoleApiMeta from '../../content/docs/zh-CN/api-reference/console/general/api/meta.json';
import { docsMetaSchema } from '../../src/lib/docs-meta-schema';
import {
  createCnRestReferenceScope,
  findCnRestReferencePages,
  findLinkedSdkPages,
  readCnRestReferenceScope,
} from './linked-sdk-pages.mjs';

it('publishes an unseen REST reference by its maintained search platform', () => {
  const base = '/zh-CN/api-reference';
  const endpoint = '[创建任务](/zh-CN/api-reference/api-ref/new-rest/create)';
  const isRest = createCnRestReferenceScope([
    // A sidebar that mixes GUI guides with REST endpoints tags only its API.
    {
      scopeUrl: `${base}/new-rest/general`,
      pages: ['user-guides/token', endpoint, 'api/limits'],
    },
    {
      scopeUrl: `${base}/new-rest/general/api`,
      pages: ['limits', '!draft'],
      navScope: { searchPlatforms: ['restful'] },
    },
    // An SDK publication may link an endpoint without becoming REST.
    {
      scopeUrl: `${base}/new-rest/android`,
      navScope: { searchPlatforms: ['android'] },
      pages: [endpoint],
    },
    // The route's REST platform segment, as the records use it.
    { scopeUrl: `${base}/other/restful-api`, pages: ['call'] },
  ]);
  const route = (url: string, extra: object = { searchableSdkPage: true }) => ({
    url,
    canonicalPath: url,
    ...extra,
  });
  expect(
    findCnRestReferencePages(
      [
        route(`${base}/new-rest/general/api/limits`),
        route(`${base}/new-rest/general/api/draft`),
        route(`${base}/new-rest/general/api/unpublished`, {}),
        route(`${base}/new-rest/general/user-guides/token`),
        route(`${base}/new-rest/android/overview`),
        route(`${base}/other/restful-api/call`),
        route(`${base}/api-ref/other/restful/create`),
        route(`${base}/iot-apaas/restful/api/call`),
      ],
      isRest,
    ),
  ).toEqual(
    new Set([
      '/api-reference/new-rest/general/api/limits',
      '/api-reference/other/restful-api/call',
    ]),
  );
});

it('classifies the maintained CN REST references by platform', () => {
  const consoleSearchScope = docsMetaSchema.parse(consoleApiMeta);
  expect(consoleSearchScope.navScope).toBeUndefined();
  expect(consoleSearchScope.searchPlatforms).toEqual(['restful']);
  const isRest = readCnRestReferenceScope();
  for (const page of [
    '/api-reference/cloud-transcoding/restful/api/video-profile',
    '/api-reference/conversational-ai/rest-api/agent',
    '/api-reference/conversational-ai/rest-api/api/response-code',
    '/api-reference/console/general/api/quota',
    '/api-reference/console/general/api/response-code',
    '/api-reference/console/general/api/guarantee-rest',
  ])
    expect(isRest(page), page).toBe(true);
  for (const page of [
    '/api-reference/console/general/user-guides/token-authentication',
    '/api-reference/rtc/android/overview',
    '/api-reference/conversational-ai/android/overview',
    '/api-reference/api-ref/cloud-transcoding/create',
  ])
    expect(isRest(page), page).toBe(false);
});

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
