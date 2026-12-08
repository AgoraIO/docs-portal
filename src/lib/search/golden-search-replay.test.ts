import { describe, expect, it, vi } from 'vitest';
import type { GoldenSearchCase } from './golden-search-queries';
import { replayGoldenSearchCases } from './golden-search-replay';

const cases = [
  {
    expectedKind: 'guide',
    expectedTitle: 'Quickstart',
    expectedUrl: '/en/quickstart',
    query: 'quickstart',
  },
  {
    expectedKind: 'empty',
    query: 'does-not-exist',
  },
] satisfies GoldenSearchCase[];

const sdkCase = {
  expectedCanonicalKey: 'video-sdk|rtcengine|setaudioprofile|member',

  expectedKind: 'sdk-symbol',
  expectedTitle: 'setAudioProfile',
  expectedUrl:
    'https://api-ref.agora.io/en/video-sdk/ios/4.x/documentation/agorartckit/agorartcenginekit/setaudioprofile(_:)?language=objc#app-main',
  query: 'setAudioProfile method',
} satisfies GoldenSearchCase;

describe('replayGoldenSearchCases', () => {
  it('evaluates supplied live results against the golden top-three contract', async () => {
    const search = vi.fn(async (query: string) =>
      query === 'quickstart'
        ? [
            {
              recordKind: 'guide',
              title: 'Voice agent Quickstart',
              url: '/en/quickstart',
            },
          ]
        : [],
    );

    const report = await replayGoldenSearchCases(cases, search);

    expect(search).toHaveBeenCalledTimes(2);
    expect(report).toMatchObject({ failed: 0, passed: 2, total: 2 });
    expect(report.cases).toEqual([
      expect.objectContaining({ passed: true, query: 'quickstart' }),
      expect.objectContaining({ passed: true, query: 'does-not-exist' }),
    ]);
  });

  it('accepts a direct member anchor on the expected class page', async () => {
    const field = {
      ...sdkCase,
      firstResult: true,
      expectedUrl: 'https://example.com/Stats.html#//api/name/field',
    };
    const search = async (url: string) =>
      replayGoldenSearchCases([field], async () => [
        {
          url,
          title: field.expectedTitle,
          canonicalKey: field.expectedCanonicalKey,
          recordKind: field.expectedKind,
        },
      ]);
    expect(
      (await search('https://example.com/Stats.html#//api/name/field')).passed,
    ).toBe(1);
    expect(
      (await search('https://example.com/Stats.html#content')).passed,
    ).toBe(0);
    expect(
      (await search('https://example.com/Stats.html#unrelated')).passed,
    ).toBe(0);
    expect(
      (await search('https://example.com/Other.html#//api/name/field')).passed,
    ).toBe(0);
  });

  it('requires the top visible destination for a filtered incident query', async () => {
    const incident = {
      ...sdkCase,
      firstResult: true,
      product: 'rtc',
      platform: 'windows',
    };
    const expected = {
      title: sdkCase.expectedTitle,
      url: sdkCase.expectedUrl,
      recordKind: 'sdk-symbol',
      canonicalKey: sdkCase.expectedCanonicalKey,
    };
    const other = {
      ...expected,
      url: '/other',
      platformUrls: { android: sdkCase.expectedUrl },
    };
    const search = vi.fn(async () => [other, expected]);
    const report = await replayGoldenSearchCases([incident], search);
    expect(search).toHaveBeenCalledWith(incident.query, incident);
    expect(report.cases[0]).toMatchObject({
      passed: false,
      product: 'rtc',
      platform: 'windows',
    });
    expect(
      (await replayGoldenSearchCases([incident], async () => [expected]))
        .passed,
    ).toBe(1);
  });

  it('reports the observed top three when the live target is missing', async () => {
    const report = await replayGoldenSearchCases(
      cases.slice(0, 1),
      async () => [
        {
          recordKind: 'guide',
          title: 'Unrelated guide',
          url: '/en/unrelated',
        },
      ],
    );

    expect(report).toMatchObject({ failed: 1, passed: 0, total: 1 });
    expect(report.cases[0]).toMatchObject({
      actualUrls: ['/en/unrelated'],
      expectedUrl: '/en/quickstart',
      passed: false,
    });
  });

  it('accepts a Documentation result on the expected page with a different section hash', async () => {
    const docsCase = {
      expectedKind: 'guide',
      expectedTitle: 'Quickstart',
      expectedUrl: '/en/guide',
      query: 'guide section',
    } satisfies GoldenSearchCase;

    const matchingReport = await replayGoldenSearchCases(
      [docsCase],
      async () => [
        {
          recordKind: 'guide',
          title: 'Quickstart',
          url: '/en/guide#section',
        },
      ],
    );
    const differentPathReport = await replayGoldenSearchCases(
      [docsCase],
      async () => [
        {
          recordKind: 'guide',
          title: 'Quickstart',
          url: '/en/other#section',
        },
      ],
    );

    expect(matchingReport.cases[0]).toMatchObject({
      actualUrls: ['/en/guide#section'],
      passed: true,
    });
    expect(differentPathReport.cases[0]).toMatchObject({ passed: false });
  });

  it('matches a golden title when live highlights split every title term', async () => {
    const markedTitleCase = {
      expectedKind: 'guide',
      expectedTitle: 'Voice agent quickstart',
      expectedUrl: '/en/quickstart',
      query: 'voice agent quickstart',
    } satisfies GoldenSearchCase;
    const report = await replayGoldenSearchCases(
      [markedTitleCase],
      async () => [
        {
          recordKind: 'guide',
          title:
            '<mark>Voice</mark> <mark>agent</mark> <mark>quickstart</mark>',
          url: markedTitleCase.expectedUrl,
        },
      ],
    );

    expect(report).toMatchObject({ failed: 0, passed: 1, total: 1 });
  });

  it('accepts an aggregated SDK result when a platform URL contains the expected target', async () => {
    const report = await replayGoldenSearchCases([sdkCase], async () => [
      {
        canonicalKey: sdkCase.expectedCanonicalKey,
        platformUrls: {
          blueprint:
            'https://api-ref.agora.io/en/video-sdk/blueprint/4.x/API/class_irtcengine.html#ariaid-title90',
          ios: sdkCase.expectedUrl,
        },
        recordKind: 'sdk-symbol',
        title: 'setAudioProfile',
        url: 'https://api-ref.agora.io/en/video-sdk/blueprint/4.x/API/class_irtcengine.html#ariaid-title90',
      },
    ]);

    expect(report).toMatchObject({ failed: 0, passed: 1, total: 1 });
    expect(report.cases[0]).toMatchObject({
      expectedUrl: sdkCase.expectedUrl,
      passed: true,
      query: sdkCase.query,
    });
  });

  it('rejects an aggregated SDK result when neither representative nor platform URLs contain the expected target', async () => {
    const report = await replayGoldenSearchCases([sdkCase], async () => [
      {
        canonicalKey: sdkCase.expectedCanonicalKey,
        platformUrls: {
          android:
            'https://api-ref.agora.io/en/video-sdk/android/4.x/API/class_irtcengine.html#ariaid-title90',
        },
        recordKind: 'sdk-symbol',
        title: 'setAudioProfile',
        url: 'https://api-ref.agora.io/en/video-sdk/blueprint/4.x/API/class_irtcengine.html#ariaid-title90',
      },
    ]);

    expect(report).toMatchObject({ failed: 1, passed: 0, total: 1 });
    expect(report.cases[0]).toMatchObject({
      expectedUrl: sdkCase.expectedUrl,
      passed: false,
      query: sdkCase.query,
    });
  });

  it('requires an exact query and hash match for absolute SDK URLs', async () => {
    const differentHashReport = await replayGoldenSearchCases(
      [sdkCase],
      async () => [
        {
          canonicalKey: sdkCase.expectedCanonicalKey,
          recordKind: 'sdk-symbol',
          title: 'setAudioProfile',
          url: sdkCase.expectedUrl.replace('#app-main', '#different-anchor'),
        },
      ],
    );
    const differentQueryReport = await replayGoldenSearchCases(
      [sdkCase],
      async () => [
        {
          canonicalKey: sdkCase.expectedCanonicalKey,
          recordKind: 'sdk-symbol',
          title: 'setAudioProfile',
          url: sdkCase.expectedUrl.replace('?language=objc', '?language=swift'),
        },
      ],
    );

    expect(differentHashReport).toMatchObject({
      failed: 1,
      passed: 0,
      total: 1,
    });
    expect(differentQueryReport).toMatchObject({
      failed: 1,
      passed: 0,
      total: 1,
    });
  });

  it('observes every case while preview blockers alone determine the gate', async () => {
    const previewCases = [
      {
        expectedKind: 'guide',
        expectedTitle: 'Blocking guide',
        expectedUrl: '/en/blocking',
        query: 'blocking query',
      },
      {
        expectedKind: 'guide',
        expectedTitle: 'Monitoring guide',
        expectedUrl: '/en/monitoring',
        previewBlocking: false,
        query: 'monitoring query',
      },
    ] satisfies GoldenSearchCase[];

    const report = await replayGoldenSearchCases(
      previewCases,
      async (query) => [
        {
          recordKind: 'guide',
          title: query === 'blocking query' ? 'Blocking guide' : 'Wrong guide',
          url: query === 'blocking query' ? '/en/blocking' : '/en/wrong',
        },
      ],
      { gateMode: 'preview-blockers' },
    );

    expect(report).toMatchObject({
      failed: 1,
      gate: {
        failed: 0,
        mode: 'preview-blockers',
        passed: 1,
        total: 1,
      },
      passed: 1,
      total: 2,
    });
    expect(report.cases).toEqual([
      expect.objectContaining({ passed: true, previewBlocking: true }),
      expect.objectContaining({ passed: false, previewBlocking: false }),
    ]);
  });

  it('uses all observed cases as the default gate', async () => {
    const report = await replayGoldenSearchCases(cases, async () => []);

    expect(report.gate).toEqual({
      failed: 1,
      mode: 'all',
      passed: 1,
      total: 2,
    });
  });
});

it('rejects an obsolete first title even when the expected title is present lower down', async () => {
  const test = {
    query: 'renamed product',
    expectedKind: 'guide',
    expectedTitle: 'Current Product Overview',
    expectedUrl: '/en/product',
    firstResult: true,
  } satisfies GoldenSearchCase;
  const result = {
    recordKind: 'guide',
    title: test.expectedTitle,
    url: test.expectedUrl,
  };
  const run = (first: typeof result) =>
    replayGoldenSearchCases([test], async () => [first, result]);
  expect(
    (await run({ ...result, title: 'Legacy ' + test.expectedTitle })).failed,
  ).toBe(1);
  expect(
    (await run({ ...result, url: test.expectedUrl + '#obsolete' })).failed,
  ).toBe(1);
  expect((await run(result)).passed).toBe(1);
});

it('rejects an error table and a wrong product guide for an ordinary number, even if a valid result appears next', async () => {
  const entry = {
    query: '12345',
    product: 'rtc',
    firstResult: true,
    expectedKind: 'guide',
    expectedPathPrefix: '/en/rtc/',
    excludeErrorReference: true,
    expectedNumericText: '12345',
  } satisfies GoldenSearchCase;
  const valid = {
    title: 'Audio rates',
    snippet: 'Use <mark>12345</mark> Hz.',
    recordKind: 'guide',
    url: '/en/rtc/audio',
  };
  for (const other of [
    { ...valid, url: '/en/rtc/error-codes#sdk' },
    { ...valid, title: 'SDK error codes' },
    { ...valid, url: '/en/rtm/ports' },
    { ...valid, snippet: 'A browser release 90.0.123450.72' },
  ]) {
    expect(
      (await replayGoldenSearchCases([entry], async () => [other, valid]))
        .failed,
    ).toBe(1);
  }
  expect(
    (await replayGoldenSearchCases([entry], async () => [valid])).passed,
  ).toBe(1);
});

it('ties the identity of an unscoped SDK result to its published binding and declaration', async () => {
  const url = 'https://api-ref.agora.io/en/voice-sdk/platform/Stats.html#field';
  const entry = {
    query: 'sampleField',
    firstResult: true,
    expectedKind: 'sdk-symbol',
    publishedDestinationKeys: { [url]: ['voice-sdk|stats|samplefield|member'] },
  } satisfies GoldenSearchCase;
  const run = (canonicalKey: string) =>
    replayGoldenSearchCases([entry], async () => [
      { title: 'sampleField', url, recordKind: 'sdk-symbol', canonicalKey },
    ]);
  expect((await run('video-sdk|other|samplefield|member')).failed).toBe(1);
  expect((await run('voice-sdk|stats|different|member')).failed).toBe(1);
  expect((await run('voice-sdk|stats|samplefield|member')).passed).toBe(1);
});

it('requires every canonical definition ahead of other results for a shared identity', async () => {
  const definition = (url: string) => ({
    url,
    title: 'Shared operation',
    recordKind: 'rest-api',
  });
  const expectedLeadingUrls = ['/en/a', '/en/b'];
  const cases = [
    {
      query: 'GET /shared',
      expectedKind: 'rest-api' as const,
      expectedLeadingUrls,
    },
  ];
  expect(
    (
      await replayGoldenSearchCases(cases, async () => [
        definition('/en/b'),
        definition('/en/a'),
      ])
    ).passed,
  ).toBe(1);
  expect(
    (
      await replayGoldenSearchCases(cases, async () => [
        definition('/en/a'),
        definition('/en/c'),
        definition('/en/b'),
      ])
    ).failed,
  ).toBe(1);
});
