import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  cnReleaseRankKey,
  getCnReleaseHeadingVersion,
  normalizeCnReleaseVersion,
} from './cn-release-version';
import { queryCnSearch } from './cn-search.server';
import { buildCnSearchDocument } from './cn-search-strategy';
import type { SearchSection } from './kb-record';
import {
  createSearchIndexClient,
  prepareSearchIndex,
} from './meilisearch-index.server';
import { buildPublishedCnSearchSettings } from './meilisearch-settings';
import { parseSearchPageState } from './search-page-state';

const config = {
  host: 'http://127.0.0.1:7700/',
  indexUid: 'cn-kb-demo-v1',
  searchOnlyKey: 'public-search-only',
};
const section: SearchSection = {
  id: 'release',
  url: '/realtime-media/local-server-recording/reference/release-notes/cpp#44151-版',
  pageTitle: '发版说明',
  sectionTitle: '4.4.151 版',
  content: '该版本于 2026 年 6 月 10 日发布。',
  headingPath: ['发版说明', '4.4.151 版'],
  locale: 'zh-CN',
  product: 'local-server-recording',
  docType: 'docs',
  audience: ['developer'],
  status: 'published',
  hidden: false,
};
const heading = (...headingPath: string[]) =>
  buildCnSearchDocument({
    ...section,
    sectionTitle: headingPath.at(-1) ?? '',
    headingPath,
  });

afterEach(() => vi.restoreAllMocks());

describe('Chinese release version', () => {
  it('reads one release from either spelling, a date or any number of components', () => {
    expect(
      [
        '4.4.151',
        'v4.4.151',
        ' V4.4.151 ',
        '2026.11.13',
        'v2.16',
        '3.8.202.20',
        'v1.0.0-beta.2',
        '4.5.40-RC.2',
      ].map(normalizeCnReleaseVersion),
    ).toEqual([
      '4.4.151',
      '4.4.151',
      '4.4.151',
      '2026.11.13',
      '2.16',
      '3.8.202.20',
      '1.0.0-beta.2',
      '4.5.40-rc.2',
    ]);
  });

  it('does not read a query with other words, one number or a quantity as a release', () => {
    for (const query of [
      'simulcast 4.6.0',
      '4.7.0 新增特性',
      '109',
      '-5',
      '99.99%',
      '1.2.3x',
      'v4',
      '4.',
      'joinChannel',
    ])
      expect(normalizeCnReleaseVersion(query), query).toBeUndefined();
  });

  const notes = '/realtime-media/rtc/reference/release-notes/android';
  const label = (url: string, headingPath: string[], version?: string) =>
    getCnReleaseHeadingVersion({ url, headingPath, version });

  it('reads the release that a heading on a release route labels, with its qualifiers', () => {
    expect(
      [
        ['发版说明', '4.4.151 版'],
        ['发版说明', '2026.11.13'],
        ['发版说明', 'v2.16'],
        ['发版说明', '3.8.202.20 版'],
        ['发版说明', 'v6.6.4 (对应 Native v4.6.4)'],
        ['发版说明', 'v4.5.2(对应 Native v4.5.1)'],
        ['发版说明', '2.12.2 版之前'],
        ['发版说明', 'v1.1.2 Beta'],
        ['发版说明', '2.3.0-beta.0 版'],
        ['更新历史', '2022.06 前'],
      ].map((path) => label(`${notes}#anchor`, path)),
    ).toEqual([
      '4.4.151',
      '2026.11.13',
      '2.16',
      '3.8.202.20',
      '6.6.4',
      '4.5.2',
      '2.12.2',
      '1.1.2',
      '2.3.0-beta.0',
      '2022.06',
    ]);
  });

  it.each([
    '/ai/release-notes#v216',
    '/zh-CN/realtime-media/whiteboard/whiteboard-sdk/reference/release-notes-wb/android#v216',
    '/realtime-media/rtc/build/extensions/web/release#v216',
    '/realtime-media/cloud-recording/reference/release-notes',
  ])('recognizes the release route %s', (url) => {
    expect(label(url, ['发版说明', 'v2.16'])).toBe('2.16');
  });

  it('reads a heading outside a release route only when it is the published SDK version', () => {
    const overview =
      '/api-reference/whiteboard/whiteboard-sdk/android/overview';
    const path = [
      'Agora Interactive Whiteboard Java API Reference',
      '2.16.134 当前 API',
    ];
    expect(label(`${overview}#216134-当前-api`, path, '2.16.134')).toBe(
      '2.16.134',
    );
    expect(
      label(`${overview}#216134-当前-api`, path, '2.16.59'),
    ).toBeUndefined();
    expect(label(`${overview}#216134-当前-api`, path)).toBeUndefined();
  });

  it('does not read a numbered outline outside a release route as a release', () => {
    for (const path of [
      // A top-level decimal outline under an unnumbered parent.
      ['安全白皮书', '5.4 业务连续性管理'],
      ['安全白皮书', '5. 业务连续性', '5.4 业务连续性管理', '5.4.2 灾备与冗余'],
      ['API 使用限制', '4. 客户端级限制', '4.6 Lock 规格'],
      ['平行操控概览', '方案优势', '99.99% 全球服务高可用'],
    ])
      expect(
        label('/introduction/security/whitepaper#anchor', path, '4.7.0'),
        path.at(-1),
      ).toBeUndefined();
    // The route name must be a whole path segment.
    expect(
      label('/realtime-media/rtc/build/released-features#v2', [
        '功能',
        'v2.16',
      ]),
    ).toBeUndefined();
  });

  it('does not read a quantity or a later mention on a release route as a label', () => {
    for (const path of [
      ['发版说明', '99.99% 可用性'],
      ['发版说明', 'v4.7.0', '声网高级美颜 2.1'],
      ['发版说明', 'v4.7.0', '新增特性'],
    ])
      expect(label(`${notes}#anchor`, path), path.at(-1)).toBeUndefined();
  });
});

describe('Chinese release version index fields', () => {
  it('indexes the same lookup key for prefixed, unprefixed and dated headings', () => {
    expect(heading('发版说明', '4.4.151 版')).toMatchObject({
      sectionTitle: '4.4.151 版',
      releaseHeadingRanks: { '4_4_151': 1 },
      aliases: ['4.4.151'],
    });
    expect(heading('发版说明', '2026.11.13')).toMatchObject({
      sectionTitle: '2026.11.13',
      releaseHeadingRanks: { '2026_11_13': 1 },
    });
    expect(heading('发版说明', 'v4.7.0')).toMatchObject({
      sectionTitle: 'v4.7.0',
      releaseHeadingRanks: { '4_7_0': 1 },
      aliases: ['4.7.0'],
    });
  });

  it('keeps a child section searchable by its release without making it a release heading', () => {
    const child = heading('发版说明', 'v4.7.0', '新增特性');
    expect(child.aliases).toEqual(['4.7.0']);
    expect(child).not.toHaveProperty('releaseHeadingRanks');
  });

  it('does not let a top-level decimal outline mask a release', () => {
    // An unnumbered parent and a decimal outline number that a release also uses.
    const outline = buildCnSearchDocument({
      ...section,
      url: '/introduction/security/whitepaper#54-业务连续性管理',
      pageTitle: '安全白皮书',
      sectionTitle: '5.4 业务连续性管理',
      headingPath: ['安全白皮书', '5.4 业务连续性管理'],
    });
    expect(outline).not.toHaveProperty('releaseHeadingRanks');
    expect(outline).not.toHaveProperty('aliases');
    expect(heading('发版说明', 'v5.4')).toMatchObject({
      releaseHeadingRanks: { '5_4': 1 },
    });
  });

  it('indexes the published SDK version heading of an API overview', () => {
    const overview = {
      ...section,
      url: '/api-reference/whiteboard/whiteboard-sdk/android/overview#216134-当前-api',
      pageTitle: 'Agora Interactive Whiteboard Java API Reference',
      sectionTitle: '2.16.134 当前 API',
      headingPath: [
        'Agora Interactive Whiteboard Java API Reference',
        '2.16.134 当前 API',
      ],
    };
    expect(
      buildCnSearchDocument({ ...overview, version: '2.16.134' }),
    ).toMatchObject({ releaseHeadingRanks: { '2_16_134': 1 } });
    expect(buildCnSearchDocument(overview)).not.toHaveProperty(
      'releaseHeadingRanks',
    );
  });

  it('collects whole version mentions from visible headings, prose and code', () => {
    const doc = buildCnSearchDocument({
      ...section,
      headingPath: ['安装'],
      sectionTitle: '安装',
      version: '88.9.9',
      content: [
        '适用 v7.8.90 及以后；对照 V7.8.9-BETA.1。旧版本 7.8.8.',
        '[v7.8.7](/hidden?release=v6.1.1) 和 [下载][pkg]',
        '[pkg]: https://example.test/v6.1.2',
        'https://example.test/?release=v6.1.3 及 <span data-version="6.1.4">正文</span>',
        '比例 99.99%；命名 foo7.8.91、v7.8.92abc；通配 7.8.x。主机 10.8.0.2:8。相对地址 `"/asset?release=6.1.9"`。',
        '<div data-version="6.1.5"><strong>7.8.6</strong><script>let x = "6.1.6"</script></div>',
        '```sh',
        'install --version 7.8.9',
        '```',
      ].join('\n\n'),
    });
    expect(doc.versionMentions?.sort()).toEqual([
      '7.8.6',
      '7.8.7',
      '7.8.8',
      '7.8.9',
      '7.8.9-beta.1',
      '7.8.90',
    ]);
    expect(doc).not.toHaveProperty('releaseHeadingRanks');
  });

  it('filters mentions and sorts release headings without making internal keys searchable', () => {
    const settings = buildPublishedCnSearchSettings();
    expect(settings.filterableAttributes).toContain('versionMentions');
    expect(settings.sortableAttributes).toContain('releaseHeadingRanks');
    expect(settings.searchableAttributes).not.toContain('versionMentions');
    expect(settings.searchableAttributes).not.toContain('releaseHeadingRanks');
  });
});

describe('Chinese release version query', () => {
  const response = (hits: unknown[] = []) => ({
    hits,
    totalHits: hits.length,
    totalPages: hits.length ? 1 : 0,
    page: 1,
  });
  const requests = async (q: string, type?: string) => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (_url, options) => {
        const body = JSON.parse(options?.body as string);
        return Response.json(
          body.queries
            ? { results: body.queries.map(() => response()) }
            : response(),
        );
      });
    await queryCnSearch(
      config,
      parseSearchPageState({ q, ...(type ? { type } : {}) }),
    );
    const bodies = fetchMock.mock.calls.map(([, options]) =>
      JSON.parse(options?.body as string),
    );
    fetchMock.mockRestore();
    return bodies;
  };

  it.each([
    ['4.4.151', 'v4.4.151'],
    ['2026.11.13', 'v2026.11.13'],
    ['3.8.202.20', 'V3.8.202.20'],
    ['2.16', 'v2.16'],
  ])(
    'sends the same engine requests for %s and %s',
    async (plain, prefixed) => {
      const [first] = await requests(plain);
      expect((await requests(prefixed))[0]).toEqual(first);
      for (const query of first.queries) {
        expect(query.q).toBe('');
        expect(query.filter).toContain(`versionMentions = "${plain}"`);
        expect(query.sort).toEqual([
          `releaseHeadingRanks.${cnReleaseRankKey(plain)}:desc`,
        ]);
      }
    },
  );

  it('keeps a version with no headings in the same single paginated query', async () => {
    const bodies = await requests('v9.9.9', 'docs');
    expect(bodies).toHaveLength(1);
    expect(bodies[0].filter).toContain('versionMentions = "9.9.9"');
    expect(bodies[0].filter).toContain('searchFamily = "docs"');
  });

  it('leaves a query that only contains a release unchanged', async () => {
    const [{ queries }] = await requests('simulcast 4.6.0');
    for (const query of queries) {
      expect(query.q).toBe('simulcast 4.6.0');
      expect(query.filter).not.toContain('versionMentions');
      expect(query).not.toHaveProperty('sort');
    }
  });
});

const integrationHost = process.env.MEILI_INTEGRATION_URL;
describe.skipIf(!integrationHost)(
  'precise version search on Meilisearch',
  () => {
    const host = integrationHost ?? '';
    const key = process.env.MEILI_INTEGRATION_KEY ?? 'local-integration-key';
    let stagedUid: string;
    const headingPath = '/realtime-media/rtc/reference/release-notes/android';
    const guidePath = '/realtime-media/rtc/build/install/android';
    const apiPath = '/api-reference/rtc/android/audio';
    const makeSection = (
      url: string,
      title: string,
      content: string,
    ): SearchSection => ({
      ...section,
      id: url,
      url,
      product: 'rtc',
      isDefaultPlatform: true,
      platform: ['android'],
      sectionTitle: title,
      headingPath: [title],
      content,
    });
    beforeAll(async () => {
      const { stagedUid: uid } = await prepareSearchIndex({
        client: createSearchIndexClient({ host, writeKey: key }),
        indexUid: 'docs_search_integration',
        revision: 'version-literal-fixture',
        records: [
          makeSection(`${headingPath}#v789`, 'v7.8.9', '九月发布。'),
          makeSection(`${headingPath}#v7891`, 'v7.8.9.1', '与 7.8.9 对比。'),
          makeSection(
            guidePath,
            '安装组件',
            '较旧版本 7.8.90。安装时运行 `install --version V7.8.9`。',
          ),
          makeSection(apiPath, 'getTrack', '自 v7.8.9 起支持。'),
          makeSection(
            `${apiPath}-ex`,
            'getTrackEx',
            '仅适用于 v7.8.9-beta.1。',
          ),
          makeSection(
            `${guidePath}-next`,
            '其他安装方式',
            '[下载](https://example.org/7.8.9)；仅适用于 7.8.90。',
          ),
        ],
      });
      stagedUid = uid;
    });
    afterAll(async () => {
      if (!stagedUid) return;
      const client = createSearchIndexClient({ host, writeKey: key });
      const res = await fetch(`${host}/indexes/${stagedUid}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) throw new Error('Could not remove the temporary index');
      await client.wait((await res.json()).taskUid);
    });
    const lookup = (
      q: string,
      params: Record<string, string> = {},
      pageSize?: number,
    ) =>
      queryCnSearch(
        { host, searchOnlyKey: key, indexUid: stagedUid },
        {
          ...parseSearchPageState({ q, ...params }),
          pageSize,
        },
      );
    it('orders the exact release first, preserves scoped mentions and highlights their own spelling', async () => {
      for (const q of ['7.8.9', 'v7.8.9']) {
        const result = await lookup(q);
        expect(result.familyTotalHits).toEqual({ docs: 3, api: 1, faq: 0 });
        expect(result.groups[0].sections[0].url).toBe(`${headingPath}#v789`);
        const hits = result.groups.flatMap(({ sections }) => sections);
        expect(hits[0].highlights.sectionTitle).toEqual([
          { text: 'v7.8.9', highlighted: true },
        ]);
        expect(
          hits.find((hit) => hit.sectionTitle === 'v7.8.9.1')?.highlights
            .sectionTitle,
        ).toEqual([{ text: 'v7.8.9.1', highlighted: false }]);
        for (const [url, token] of [
          [guidePath, 'V7.8.9'],
          [apiPath, 'v7.8.9'],
          [`${headingPath}#v7891`, '7.8.9'],
        ]) {
          expect(
            hits.find((hit) => hit.url === url)?.highlights.content,
          ).toContainEqual({ text: token, highlighted: true });
        }
      }
      expect(
        (await lookup('7.8.9', { type: 'api', platform: 'android' })).totalHits,
      ).toBe(1);
      expect(
        (await lookup('7.8.9', { type: 'api', platform: 'web' })).totalHits,
      ).toBe(0);
      expect((await lookup('7.8.9', { product: 'rtm' })).totalHits).toBe(0);
      expect(
        (await lookup('v7.8.9-beta.1', { type: 'api' })).groups[0].sections[0]
          .url,
      ).toBe(`${apiPath}-ex`);
      expect((await lookup('7.8.900')).totalHits).toBe(0);
    });
    it('paginates distinct document groups with the release and all references in a single result set', async () => {
      const urls = [];
      for (const page of ['1', '2', '3']) {
        const response = await lookup('7.8.9', { page }, 1);
        expect(response.totalHits).toBe(3);
        expect(response.totalPages).toBe(3);
        urls.push(response.groups[0].sections[0].url);
      }
      expect(urls[0]).toBe(`${headingPath}#v789`);
      expect(new Set(urls)).toEqual(
        new Set([`${headingPath}#v789`, guidePath, apiPath]),
      );
    });
  },
);
