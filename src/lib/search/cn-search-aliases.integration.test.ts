// @vitest-environment node
import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { queryCnSearch } from './cn-search.server';
import type { SearchSection } from './kb-record';
import {
  createSearchIndexClient,
  prepareSearchIndex,
} from './meilisearch-index.server';
import { parseSearchPageState } from './search-page-state';

// Authored alternate titles (frontmatter `searchAliases`) are the only source
// of these results: no query code names a page, a title or a product.
const host = process.env.MEILI_INTEGRATION_URL;
const key = process.env.MEILI_INTEGRATION_KEY ?? 'local-integration-key';
const rtcPage = '/realtime-media/rtc/build/video/video-profile';
const mixPage = '/realtime-media/cloud-recording/build/set-composite';
const playbackPage = '/realtime-media/cloud-recording/build/playback';

// The aliases that the published RTC page maintains.
const frontmatter = readFileSync(
  `content/docs/zh-CN${rtcPage}.mdx`,
  'utf8',
).match(/^---\r?\n([\s\S]*?)\r?\n---/);
const { searchAliases: rtcAliases } = load(frontmatter?.[1] ?? '') as {
  searchAliases: string[];
};

const base: SearchSection = {
  id: '',
  url: '',
  pageTitle: '',
  sectionTitle: '',
  headingPath: [],
  content: '',
  locale: 'zh-CN',
  product: 'rtc',
  products: ['rtc'],
  isDefaultPlatform: true,
  docType: 'docs',
  audience: ['developer'],
  status: 'published',
  hidden: false,
};
const page = (
  url: string,
  title: string,
  content: string,
  searchAliases?: string[],
): SearchSection => ({
  ...base,
  id: `${url}::page`,
  url,
  canonicalUrl: url,
  product: url.split('/')[2],
  products: [url.split('/')[2]],
  pageTitle: title,
  sectionTitle: title,
  headingPath: [title],
  content,
  ...(searchAliases ? { searchAliases } : {}),
});
const section = (
  url: string,
  anchor: string,
  pageTitle: string,
  title: string,
  content: string,
): SearchSection => ({
  ...page(url, pageTitle, content),
  id: `${url}::heading:${anchor}`,
  url: `${url}#${anchor}`,
  sectionTitle: title,
  headingPath: [pageTitle, title],
});
const records = [
  page(
    rtcPage,
    '设置视频编码属性',
    '调用 setVideoEncoderConfiguration 设置视频编码属性。',
    rtcAliases,
  ),
  // The same alias on a page of another product.
  page(mixPage, '实现合流录制', '通过 transcodingConfig 实现合流录制。', [
    '设置视频分辨率、帧率、码率',
  ]),
  // Held-out page: another product, another title, another alias.
  page(playbackPage, '同步回放', '按时间戳对齐音视频文件。', ['回看录像']),
  // Pages without aliases that contain the same words.
  section(
    '/solutions/showroom/build/hq-video',
    'profile',
    '高清视频',
    '2. 设置视频分辨率、帧率、码率',
    '调整或配置视频的分辨率、帧率、码率。',
  ),
  section(
    '/realtime-media/cloud-recording/reference/api-reference',
    'video',
    '参数参考',
    '常用视频属性',
    '设置、配置或调整视频分辨率、帧率、码率的推荐值。',
  ),
  section(
    '/realtime-media/whiteboard/build/replay',
    'replay',
    '回放',
    '产品能力',
    '支持回看课堂录像。',
  ),
];

describe('authored page aliases on the published RTC page', () => {
  it('maintains alternate titles in its frontmatter', () => {
    expect(rtcAliases.length).toBeGreaterThan(0);
  });
});

describe.skipIf(!host)('authored page aliases against Meilisearch', () => {
  let stagedUid: string | undefined;
  const pages = async (q: string, product?: string) =>
    (
      await queryCnSearch(
        {
          host: host as string,
          indexUid: stagedUid as string,
          searchOnlyKey: key,
        },
        parseSearchPageState({ q, ...(product ? { product } : {}) }),
      )
    ).groups.map((group) => group.pageUrl);

  beforeAll(async () => {
    if (
      !host ||
      !['localhost', '127.0.0.1', '[::1]'].includes(new URL(host).hostname)
    )
      throw new Error('Integration tests require a local Meilisearch instance');
    stagedUid = (
      await prepareSearchIndex({
        client: createSearchIndexClient({ host, writeKey: key }),
        indexUid: 'docs_search_integration_aliases',
        revision: 'integration',
        records,
      })
    ).stagedUid;
  }, 30_000);

  afterAll(async () => {
    if (!host || !stagedUid) return;
    const response = await fetch(`${host}/indexes/${stagedUid}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!response.ok) throw new Error('Failed to remove integration index');
    await createSearchIndexClient({ host, writeKey: key }).wait(
      (await response.json()).taskUid,
    );
  });

  const queries = ['设置', '配置', '调整'].flatMap((verb) =>
    ['分辨率', '帧率', '码率'].map((property) => `${verb}视频${property}`),
  );

  it.each(queries)('ranks the RTC guide as a title match for %s', async (q) => {
    for (const query of [q, `怎么${q}`, `RTC 如何${q}`])
      expect((await pages(query, 'rtc'))[0], query).toBe(rtcPage);
    // The page that only shares the verb 设置 does not own 配置/调整.
    expect(q.startsWith('设置') ? [rtcPage, mixPage] : [rtcPage]).toContain(
      (await pages(q))[0],
    );
  });

  it('ranks every page that owns the alias before body matches', async () => {
    expect((await pages('设置视频分辨率')).slice(0, 2).sort()).toEqual(
      [mixPage, rtcPage].sort(),
    );
  });

  it('keeps an explicit product filter: no RTC page under cloud recording', async () => {
    const result = await pages('怎么设置视频分辨率', 'cloud-recording');
    expect(result[0]).toBe(mixPage);
    expect(result).not.toContain(rtcPage);
    expect(await pages('调整视频帧率', 'cloud-recording')).toEqual([
      '/realtime-media/cloud-recording/reference/api-reference',
    ]);
  });

  it('finds a held-out page of another product by its alias alone', async () => {
    expect((await pages('回看录像'))[0]).toBe(playbackPage);
    expect((await pages('同步回放'))[0]).toBe(playbackPage);
  });
});
