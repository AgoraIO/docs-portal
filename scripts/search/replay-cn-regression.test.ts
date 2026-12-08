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
            sections: [
              {
                url: `/realtime-media/sample#section-${page}`,
                sectionTitle: 'sample',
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
            sections: [
              {
                url: '/realtime-media/sample/guide#setup',
                canonicalUrl: '/realtime-media/sample/guide',
                sectionTitle: 'setup',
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
