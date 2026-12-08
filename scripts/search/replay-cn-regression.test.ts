// @vitest-environment node
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

it('retains exact raw pages while aggregating repeated cards across pagination', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'search-replay-'));
  const fixture = JSON.stringify({
    cases: [
      {
        id: 'held-out',
        params: { q: 'sample', type: 'docs', page: 1 },
        targets: ['/realtime-media/sample'],
      },
    ],
  });
  const queries: string[] = [];
  const server = createServer((request, response) => {
    const url = new URL(request.url!, 'http://localhost');
    queries.push(url.searchParams.get('q')!);
    const page = Number(url.searchParams.get('page'));
    response.setHeader('Content-Type', 'application/json');
    response.end(
      JSON.stringify({
        groups: [
          {
            pageUrl: '/realtime-media/sample',
            platform: [],
            title: 'Sample',
            docType: 'docs',
            sections: [
              {
                url: `/realtime-media/sample#section-${page}`,
                sectionTitle: 'sample',
                pageTitle: 'Sample',
                headingPath: ['Sample', `section-${page}`],
                content: `section-${page}`,
                resultRank: page,
              },
            ],
          },
        ],
        totalHits: 2,
        totalPages: 2,
        page,
        indexRevision: 'held-out-revision',
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No local server port');
    const cases = join(directory, 'cases.json');
    await writeFile(cases, fixture);
    await promisify(execFile)('python3', [
      'scripts/search/replay-cn-regression.py',
      '--origin',
      `http://127.0.0.1:${address.port}`,
      '--label',
      'sample',
      '--out',
      directory,
      '--cases',
      cases,
    ]);
    const raw = JSON.parse(
      await readFile(join(directory, 'sample', 'held-out.json'), 'utf8'),
    );
    expect(
      raw.map(
        (r: { data: { groups: { sections: unknown[] }[] } }) =>
          r.data.groups[0].sections.length,
      ),
    ).toEqual([1, 1]);
    const summary = JSON.parse(
      await readFile(join(directory, 'sample.json'), 'utf8'),
    );
    expect(summary.querySHA256).toBe(
      createHash('sha256').update(fixture).digest('hex'),
    );
    expect(
      summary.results[0].matched.map(
        (m: { sectionRank: number }) => m.sectionRank,
      ),
    ).toEqual([1, 2]);
    expect(summary.results[0].rank).toBe(1);
    expect(queries).toEqual(['sample', 'sample']);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  }
});

it('evaluates a historical document target as its canonical page rather than its whole product namespace', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'search-replay-canonical-'));
  const fixture = JSON.stringify({
    cases: [
      {
        id: 'historical',
        origin: 'observed-keyword',
        params: { q: 'sample', type: 'docs', page: 1 },
        targets: ['/realtime-media/sample'],
      },
    ],
  });
  const server = createServer((_request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.end(
      JSON.stringify({
        groups: [
          {
            pageUrl: '/realtime-media/sample/guide',
            platform: [],
            title: 'Sample',
            docType: 'docs',
            sections: [
              {
                url: '/realtime-media/sample/guide#setup',
                canonicalUrl: '/realtime-media/sample/guide',
                sectionTitle: 'setup',
                pageTitle: 'Sample',
                headingPath: ['Sample', 'Setup'],
                content: 'Setup',
                resultRank: 1,
              },
            ],
          },
        ],
        totalHits: 1,
        totalPages: 1,
        page: 1,
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No local server port');
    const cases = join(directory, 'cases.json');
    await writeFile(cases, fixture);
    await promisify(execFile)('python3', [
      'scripts/search/replay-cn-regression.py',
      '--origin',
      `http://127.0.0.1:${address.port}`,
      '--label',
      'sample',
      '--out',
      directory,
      '--cases',
      cases,
    ]);
    const summary = JSON.parse(
      await readFile(join(directory, 'sample.json'), 'utf8'),
    );
    expect(summary.results[0].matched).toEqual([]);
    expect(summary.results[0].rank).toBe(null);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  }
});

async function replayFixture(testCase: object, groups: object[]) {
  const directory = await mkdtemp(join(tmpdir(), 'search-replay-contract-'));
  const server = createServer((_request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.end(
      JSON.stringify({
        groups,
        totalHits: groups.length,
        totalPages: 1,
        page: 1,
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No local server port');
    const cases = join(directory, 'cases.json');
    await writeFile(cases, JSON.stringify({ cases: [testCase] }));
    await promisify(execFile)('python3', [
      'scripts/search/replay-cn-regression.py',
      '--origin',
      `http://127.0.0.1:${address.port}`,
      '--label',
      'sample',
      '--out',
      directory,
      '--cases',
      cases,
    ]);
    return JSON.parse(await readFile(join(directory, 'sample.json'), 'utf8'))
      .results[0];
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  }
}
const apiGroup = (url: string, names: string[], platform = ['windows']) => ({
  pageUrl: url,
  title: 'API',
  platform,
  docType: 'docs',
  sections: names.map((name, i) => ({
    id: `${url}#${name}`,
    sourceId: `${url}#${name}`,
    url: `${url}#${name}`,
    canonicalUrl: url,
    pageTitle: 'API',
    sectionTitle: name,
    content: `${name} definition`,
    headingPath: ['API', name],
    resultRank: i + 1,
    product: 'rtc',
    products: ['rtc'],
    platform,
    docType: 'docs',
  })),
});
it('counts independently rendered API member cards rather than source pages', async () => {
  const first = apiGroup('/api-reference/rtc/example', ['one', 'two']);
  const third = apiGroup('/api-reference/rtc/target', ['third']);
  third.sections[0].resultRank = 3;
  const row = await replayFixture(
    {
      id: 'card',
      params: { q: 'typed', type: 'api', page: 1 },
      targets: ['/api-reference/rtc/target'],
    },
    [first, third],
  );
  expect(row.rank).toBe(3);
});
it('reports platform contamination while a valid target is also present', async () => {
  const row = await replayFixture(
    {
      id: 'platform',
      params: { q: 'typed', type: 'api', platform: 'windows', page: 1 },
      targets: ['/api-reference/rtc/valid'],
    },
    [
      apiGroup('/api-reference/rtc/foreign', ['mobile'], ['ios']),
      apiGroup('/api-reference/rtc/valid', ['desktop']),
    ],
  );
  expect(row.violations).toContainEqual(
    expect.objectContaining({ kind: 'platform' }),
  );
});
it('executes the frozen anchor and forbidden-text constraints', async () => {
  const group = apiGroup('/api-reference/rtc/example', [
    'implementation-csharp',
  ]);
  group.sections[0].content = 'MOBILE_ONLY';
  const row = await replayFixture(
    {
      id: 'guards',
      params: { q: 'typed', type: 'api', platform: 'windows', page: 1 },
      targets: ['/api-reference/rtc/example'],
      requiredHash: 'cpp',
      forbiddenText: ['MOBILE_ONLY'],
    },
    [group],
  );
  expect(row.violations).toContainEqual(
    expect.objectContaining({ kind: 'required-hash' }),
  );
  expect(row.violations).toContainEqual(
    expect.objectContaining({ kind: 'forbidden-text' }),
  );
});

it('matches an explicitly frozen field destination including its fragment', async () => {
  const row = await replayFixture(
    {
      id: 'fragment',
      params: { q: 'typed', type: 'api', page: 1 },
      targets: ['/api-reference/rtc/example#field'],
    },
    [apiGroup('/api-reference/rtc/example', ['field'])],
  );
  expect(row.rank).toBe(1);
  expect(row.targetFound).toBe(true);
});

it('checks the actual primary click target when another hidden chapter has the requested hash', async () => {
  const group = apiGroup('/realtime-media/rtc/example/windows', [
    'implementation-csharp',
    'implementation-cpp',
  ]);
  const row = await replayFixture(
    {
      id: 'primary-hash',
      params: { q: 'typed', type: 'docs', platform: 'windows', page: 1 },
      targets: ['/realtime-media/rtc/example/windows'],
      requiredHash: 'cpp',
    },
    [group],
  );
  expect(row.top[0].sections[0].url).toContain('#implementation-csharp');
  expect(row.violations).toContainEqual(
    expect.objectContaining({ kind: 'required-hash' }),
  );
});

it.each([
  ['request-body.applicationjson.body', 'locator', true],
  ['response.request.body', 'locator', false],
  ['other-request-body', 'locator', false],
  ['request-body.applicationjson.body', 'page-only', false],
])(
  'matches a replacement locator only with the frozen field identity (%s, %s)',
  async (scope, primary, expected) => {
    const group = apiGroup('/api-reference/rtc/example', [primary]);
    Object.assign(group.sections[0], {
      openapiField: {
        name: 'avatar',
        path: 'properties.avatar',
        scope,
        description: 'Avatar configuration.',
        anchor: 'locator',
      },
    });
    const row = await replayFixture(
      {
        id: 'field-identity',
        params: { q: 'avatar', type: 'api', page: 1 },
        targets: ['/api-reference/rtc/example#request.body.properties.avatar'],
      },
      [group],
    );
    expect(row.targetFound).toBe(expected);
  },
);

it('labels the service-clamped pagination window instead of claiming a complete replay', async () => {
  const { summarizeReplay } = await import('./replay-cn-regression');
  const summary = summarizeReplay(
    { id: 'bounded', params: { q: 'start', type: 'api' }, targets: [] },
    [
      {
        url: 'http://local/api/search',
        status: 200,
        data: {
          groups: [],
          facets: {},
          totalHits: 10010,
          totalPages: 500,
          page: 500,
        },
      },
    ],
  );
  expect(summary.truncated).toBe(true);
});
