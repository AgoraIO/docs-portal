import { afterEach, describe, expect, it, vi } from 'vitest';
import { queryCnSearch } from './cn-search.server';
import { mergeSearchPageGroups } from './cn-search-page';
import { getCnSearchResultEntries } from './cn-search-presentation';
import type { SearchHit } from './meilisearch-client';
import { parseSearchPageState } from './search-page-state';

const config = {
  host: 'http://127.0.0.1:7700',
  indexUid: 'presentation-test',
  searchOnlyKey: 'local-test-key',
};

function section(url: string, content = '搜索说明'): SearchHit {
  return {
    id: url,
    sourceId: url,
    url,
    canonicalUrl: url.split('#')[0],
    pageTitle: '文档',
    sectionTitle: url.split('#')[1] ?? '文档',
    headingPath: ['文档', url.split('#')[1] ?? '文档'],
    content,
    snippet: content,
    locale: 'zh-CN',
    product: 'rtc',
    platform: ['web'],
    docType: 'docs',
    audience: ['developer'],
    status: 'published',
    hidden: false,
    highlights: {
      sectionTitle: [{ text: '文档', highlighted: false }],
      content: [{ text: content, highlighted: false }],
    },
  };
}

// Only the external engine is replaced. Exercise production request building,
// normalization, grouping, pagination merging and card selection together.
function engine(hits: SearchHit[]) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    const result = (query: {
      filter: string;
      page: number;
      hitsPerPage: number;
    }) => {
      const family = query.filter.match(/searchFamily = "(\w+)"/)?.[1];
      const matching = hits.filter((hit) =>
        family === 'api'
          ? hit.url.startsWith('/api-reference/')
          : family === 'docs'
            ? hit.url.startsWith('/realtime-media/')
            : false,
      );
      const offset = (query.page - 1) * query.hitsPerPage;
      return {
        hits: matching.slice(offset, offset + query.hitsPerPage),
        totalHits: matching.length,
        totalPages: Math.ceil(matching.length / query.hitsPerPage),
        page: query.page,
        facetDistribution: {},
      };
    };
    return Response.json(
      body.queries ? { results: body.queries.map(result) } : result(body),
    );
  });
}

afterEach(() => vi.restoreAllMocks());

describe('CN search result ranking across views', () => {
  it('keeps intervening API pages ahead of a later section from the first page', async () => {
    engine([
      section('/api-reference/rtc/web/first#one'),
      section('/api-reference/rtc/web/second#two'),
      section('/api-reference/rtc/web/third#three'),
      section('/api-reference/rtc/web/first#four'),
    ]);
    const result = await queryCnSearch(
      config,
      parseSearchPageState({ q: '排序', type: 'api' }),
    );
    expect(
      getCnSearchResultEntries(result.groups, '排序').map(({ hit }) => hit.url),
    ).toEqual([
      '/api-reference/rtc/web/first#one',
      '/api-reference/rtc/web/second#two',
      '/api-reference/rtc/web/third#three',
      '/api-reference/rtc/web/first#four',
    ]);
  });

  it('uses the same default-platform guide section in overview and category results', async () => {
    const canonicalUrl = '/realtime-media/rtc/guide';
    engine([
      {
        ...section(`${canonicalUrl}/android#android-config`, 'Android 配置'),
        canonicalUrl,
        platform: ['android'],
        defaultPlatform: 'web',
      },
      ...Array.from({ length: 4 }, (_, index) =>
        section(`/realtime-media/rtc/other-${index}#setup`),
      ),
      {
        ...section(`${canonicalUrl}/web#web-config`, 'Web 配置'),
        canonicalUrl,
        defaultPlatform: 'web',
      },
    ]);
    for (const type of ['all', 'docs'] as const) {
      const result = await queryCnSearch(
        config,
        parseSearchPageState({ q: '配置', type }),
      );
      const [entry] = getCnSearchResultEntries(result.groups, '配置');
      expect(entry.hit.url).toBe('/realtime-media/rtc/guide/web#web-config');
      expect(entry.hit.content).toBe('Web 配置');
    }
  });

  it('keeps the matching heading when a different default-platform section mentions it', async () => {
    const root = '/realtime-media/example/reference/releases';
    const direct = {
      ...section(`${root}/web#release`, '7.8.1'),
      sectionTitle: 'v7.8.1',
      headingPath: ['Release notes', 'v7.8.1'],
    };
    const mention = {
      ...section(`${root}/android#other`, 'Introduced in 7.8.1'),
      sectionTitle: 'v8.0.0',
      headingPath: ['Release notes', 'v8.0.0'],
      platform: ['android'],
    };
    engine(
      [direct, mention].map((hit) => ({
        ...hit,
        canonicalUrl: root,
        defaultPlatform: 'android',
      })),
    );
    const response = await queryCnSearch(
      config,
      parseSearchPageState({ q: '7.8.1' }),
    );
    expect(getCnSearchResultEntries(response.groups, '7.8.1')[0].hit.url).toBe(
      direct.url,
    );
  });

  it('puts the API name that justifies a category promotion on its first card', async () => {
    const root = '/api-reference/rtc/web/channel';
    const direct = {
      ...section(`${root}#reset-device`),
      sectionTitle: 'resetDevice [1/2]',
    };
    const mention = {
      ...section(`${root}#reset-options`),
      sectionTitle: 'resetDeviceOptions',
    };
    engine([
      mention,
      direct,
      section('/realtime-media/rtc/guide#configuration'),
    ]);
    const response = await queryCnSearch(
      config,
      parseSearchPageState({ q: 'reset device' }),
    );
    expect(response.groups[0].sections[0].url).toBe(direct.url);
    expect(
      getCnSearchResultEntries(response.groups, 'reset device')[0].hit.url,
    ).toBe(direct.url);
  });

  it('shows a named definition before later partial-word matches in its body', async () => {
    const url = '/api-reference/rtc/web/status#stale-key';
    const content = 'STALE_KEY\n70：密钥已过期。\n重新生成 Key。';
    const hit = {
      ...section(url, content),
      sectionTitle: 'STALE_KEY',
      _formatted: { content: '…重新生成 <mark>Key</mark>。' },
    };
    engine([hit]);
    const result = await queryCnSearch(
      config,
      parseSearchPageState({ q: 'STALE_KEY', type: 'api' }),
    );
    const snippet = result.groups[0].sections[0].highlights.content
      .map((part) => part.text)
      .join('');
    expect(snippet).toContain('70：密钥已过期');
  });

  it('keeps the actual section and platform when the default has no matching section', async () => {
    const canonicalUrl = '/realtime-media/rtm/get-started/quick-start';
    const matchedUrl = `${canonicalUrl}/cpp#initialize`;
    const q = 'RtmDemo 对象实例';
    engine([
      {
        ...section(matchedUrl, q),
        canonicalUrl,
        product: 'rtm',
        platform: ['client-cpp'],
        defaultPlatform: 'android',
      },
    ]);
    const result = await queryCnSearch(
      config,
      parseSearchPageState({ q, type: 'docs' }),
    );
    const [entry] = getCnSearchResultEntries(result.groups, q);
    expect(entry.hit.url).toBe(matchedUrl);
    expect(entry.hit.platform).toEqual(['client-cpp']);
    expect(entry.otherSections).toEqual([]);

    const [filtered] = getCnSearchResultEntries(result.groups, q, 'client-cpp');
    expect(filtered.hit.url).toBe(matchedUrl);
    expect(filtered.otherSections).toEqual([]);
  });

  it.each([
    ['参数', '返回值'],
    ['所属接口类', '触发时机'],
    ['嵌套说明', '任意新增标题'],
  ])(
    'groups %s and %s by the published method and overload',
    async (first, second) => {
      const url = '/api-reference/rtc/windows/video';
      const hits = ['one', 'two', 'three', 'four'].map((id, i) => ({
        ...section(url + '#' + id),
        sectionTitle: i % 2 ? second : first,
        headingPath: [
          'Video',
          i < 2 ? 'setVideo [1/2]' : 'setVideo [2/2]',
          i % 2 ? second : first,
        ],
      }));
      engine(hits);
      const data = await queryCnSearch(
        config,
        parseSearchPageState({ q: 'video', type: 'api' }),
      );
      const entries = getCnSearchResultEntries(data.groups, 'video');
      expect(
        entries.map(({ hit, otherSections }) => [
          hit.url,
          ...otherSections.map((x) => x.url),
        ]),
      ).toEqual([
        [url + '#one', url + '#two'],
        [url + '#three', url + '#four'],
      ]);
      expect(entries[0].hit.highlights.sectionTitle[0].text).toContain(
        'setVideo [1/2]',
      );
    },
  );
  // Objective-C members are named by their full selector. Published heading
  // paths from the RTC iOS and Whiteboard iOS references.
  it.each([
    [
      '/api-reference/rtc/ios/channel',
      ['频道相关'],
      'setClientRole:',
      'setClientRole:options:',
      ['参数', '调用时机', '相关回调'],
    ],
    [
      '/api-reference/rtc/macos/play/audio-effect-file',
      ['音效文件播放'],
      'playEffect:filePath:loopCount:pitch:pan:gain:publish:',
      'playEffect:filePath:loopCount:pitch:pan:gain:publish:startPos:',
      ['调用时机', '参数', '相关回调'],
    ],
    [
      '/api-reference/whiteboard/whiteboard-sdk/ios/classes/white-sdk',
      ['WhiteSDK Class Reference', '成员'],
      '– initWithWhiteBoardView:config:commonCallbackDelegate:',
      '– initWithWhiteBoardView:config:commonCallbackDelegate:pcmDataDelegate:',
      ['返回', '参数'],
    ],
  ])(
    'shows the owning selector and keeps the selectors of %s apart',
    async (page, parents, shorter, longer, titles) => {
      // Only subsections match; the member headings themselves are not hits.
      const hits = [shorter, longer].flatMap((member, m) =>
        titles.map((title, i) => ({
          ...section(`${page}#${m}-${i}`),
          canonicalUrl: page,
          platform: ['ios'],
          sectionTitle: title,
          headingPath: [...parents, member, title],
        })),
      );
      engine(hits);
      const result = await queryCnSearch(
        config,
        parseSearchPageState({ q: '参数', type: 'api' }),
      );
      const entries = getCnSearchResultEntries(result.groups, '参数');
      expect(
        entries.map(({ hit, otherSections }) => [
          hit.highlights.sectionTitle.map((part) => part.text).join(''),
          hit.url,
          ...otherSections.map((other) => other.url),
        ]),
      ).toEqual(
        [shorter, longer].map((member, m) => [
          `${member} · ${titles[0]}`,
          ...titles.map((_, i) => `${page}#${m}-${i}`),
        ]),
      );
    },
  );

  it('folds subsections into a matched selector without merging the next selector', async () => {
    const page = '/api-reference/rtc/ios/channel';
    const path = (...titles: string[]) => ['频道相关', ...titles];
    engine(
      [
        path('setClientRole:options:'),
        path('setClientRole:options:', '调用时机'),
        path('setClientRole:'),
        path('setClientRole:', '参数'),
      ].map((headingPath, i) => ({
        ...section(`${page}#s${i}`),
        canonicalUrl: page,
        platform: ['ios'],
        sectionTitle: headingPath.at(-1) ?? '',
        headingPath,
      })),
    );
    const result = await queryCnSearch(
      config,
      parseSearchPageState({ q: 'setClientRole', type: 'api' }),
    );
    expect(
      getCnSearchResultEntries(result.groups, 'setClientRole').map(
        ({ hit, otherSections }) => [
          hit.highlights.sectionTitle.map((part) => part.text).join(''),
          ...otherSections.map((other) => other.url),
        ],
      ),
    ).toEqual([
      ['setClientRole:options:', `${page}#s1`],
      ['setClientRole:', `${page}#s3`],
    ]);
  });

  it('keeps distinct anchors for named parameters shared by several methods', async () => {
    const page = '/api-reference/rtc/csharp-windows/video/screencapture';
    const urls = ['captureparams', 'captureparams-1'].map(
      (id) => page + '#' + id,
    );
    engine(
      urls.map((url) => ({
        ...section(url),
        canonicalUrl: url,
        platform: ['csharp', 'windows'],
        sectionTitle: 'captureParams',
        headingPath: ['屏幕共享', 'captureParams'],
      })),
    );
    const result = await queryCnSearch(
      config,
      parseSearchPageState({ q: '屏幕共享', type: 'api', platform: 'csharp' }),
    );
    const entries = getCnSearchResultEntries(
      result.groups,
      '屏幕共享',
      'csharp',
    );
    expect(entries.map((entry) => entry.hit.url)).toEqual(urls);
    expect(entries.every((entry) => entry.otherSections.length === 0)).toBe(
      true,
    );
  });

  it('preserves word boundaries and shows the matched passage from a long catalog', async () => {
    const names = Array.from({ length: 120 }, (_, i) => 'Enum' + i);
    engine([
      {
        ...section('/api-reference/rtc/flutter/types#enums', names.join('\n')),
        summary: 'Enum0Enum1Enum2',
        sectionTitle: 'Enums',
      } as SearchHit,
    ]);
    const data = await queryCnSearch(
      config,
      parseSearchPageState({ q: 'Enum112', type: 'api' }),
    );
    const snippet = data.groups[0].sections[0].highlights.content;
    expect(snippet).toContainEqual({ text: 'Enum112', highlighted: true });
    expect(snippet.map((part) => part.text).join('')).toMatch(
      /Enum111 Enum112 Enum113/,
    );
  });
  it('appends a later API section without inserting it ahead of earlier results when loading more', async () => {
    engine([
      section('/api-reference/rtc/web/first#one'),
      ...Array.from({ length: 19 }, (_, index) =>
        section(`/api-reference/rtc/web/other-${index}#method`),
      ),
      section('/api-reference/rtc/web/first#later'),
    ]);
    const first = await queryCnSearch(
      config,
      parseSearchPageState({ q: '排序', type: 'api' }),
    );
    const second = await queryCnSearch(
      config,
      parseSearchPageState({ q: '排序', type: 'api', page: 2 }),
    );
    const merged = mergeSearchPageGroups([first.groups, second.groups]);
    const urls = getCnSearchResultEntries(merged, '排序').map(
      ({ hit }) => hit.url,
    );
    expect(urls.slice(0, 3)).toEqual([
      '/api-reference/rtc/web/first#one',
      '/api-reference/rtc/web/other-0#method',
      '/api-reference/rtc/web/other-1#method',
    ]);
    expect(urls).toHaveLength(21);
    expect(urls[20]).toBe('/api-reference/rtc/web/first#later');
  });
});
