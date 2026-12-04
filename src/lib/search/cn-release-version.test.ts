import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getCnReleaseHeadingVersion,
  normalizeCnReleaseVersion,
} from './cn-release-version';
import { queryCnSearch } from './cn-search.server';
import { buildCnSearchDocument } from './cn-search-strategy';
import type { SearchSection } from './kb-record';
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
      releaseVersions: ['4.4.151'],
      aliases: ['4.4.151'],
    });
    expect(heading('发版说明', '2026.11.13')).toMatchObject({
      sectionTitle: '2026.11.13',
      releaseVersions: ['2026.11.13'],
    });
    expect(heading('发版说明', 'v4.7.0')).toMatchObject({
      sectionTitle: 'v4.7.0',
      releaseVersions: ['4.7.0'],
      aliases: ['4.7.0'],
    });
  });

  it('keeps a child section searchable by its release without making it a release heading', () => {
    const child = heading('发版说明', 'v4.7.0', '新增特性');
    expect(child.aliases).toEqual(['4.7.0']);
    expect(child).not.toHaveProperty('releaseVersions');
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
    expect(outline).not.toHaveProperty('releaseVersions');
    expect(outline).not.toHaveProperty('aliases');
    expect(heading('发版说明', 'v5.4')).toMatchObject({
      releaseVersions: ['5.4'],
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
    ).toMatchObject({ releaseVersions: ['2.16.134'] });
    expect(buildCnSearchDocument(overview)).not.toHaveProperty(
      'releaseVersions',
    );
  });

  it('can filter on the lookup key', () => {
    expect(buildPublishedCnSearchSettings().filterableAttributes).toContain(
      'releaseVersions',
    );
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
      const [docs, api, faq] = first.queries;
      expect(docs.q).toBe(`"${plain}"`);
      expect(docs.filter).toContain(`releaseVersions = "${plain}"`);
      for (const other of [api, faq]) {
        expect(other.q).toBe(`"${plain}"`);
        expect(other.filter).not.toContain('releaseVersions');
      }
    },
  );

  it('searches guides for the phrase when no heading publishes the release', async () => {
    const bodies = await requests('v9.9.9', 'docs');
    expect(bodies).toHaveLength(2);
    expect(bodies[0].filter).toContain('releaseVersions = "9.9.9"');
    expect(bodies[1].q).toBe('"9.9.9"');
    expect(bodies[1].filter).not.toContain('releaseVersions');
    expect(bodies[1].filter).toContain('searchFamily = "docs"');
  });

  it('leaves a query that only contains a release unchanged', async () => {
    const [{ queries }] = await requests('simulcast 4.6.0');
    for (const query of queries) {
      expect(query.q).toBe('simulcast 4.6.0');
      expect(query.filter).not.toContain('releaseVersions');
    }
  });
});
