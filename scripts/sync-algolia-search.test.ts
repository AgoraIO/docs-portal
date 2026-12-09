import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { syncEnglishSearch } from './sync-algolia-search.mjs';

const mocks = vi.hoisted(() => ({
  writer: {
    getSettings: vi.fn(),
    getRule: vi.fn(),
    setSettings: vi.fn(),
    operationIndex: vi.fn(),
    saveObjects: vi.fn(),
    saveRule: vi.fn(),
    waitForTask: vi.fn(),
    deleteIndex: vi.fn(),
  },
  readClient: { read: true },
  coverage: vi.fn(),
  audit: vi.fn(),
  titles: vi.fn(),
  mcp: vi.fn(),
  replay: vi.fn(),
  report: vi.fn(),
  objects: vi.fn(),
}));
vi.mock('algoliasearch', () => ({
  algoliasearch: (_app: string, key: string) =>
    key === 'write' ? mocks.writer : mocks.readClient,
}));
vi.mock('../src/lib/search/english-publication.server.ts', () => ({
  buildEnglishSearchSite: vi.fn(),
}));
vi.mock('./search/generate-english-openapi-lookup.ts', () => ({
  writeEnglishOpenApiLookup: vi.fn(),
}));
vi.mock('./search/english-index-objects.ts', () => ({
  englishIndexObjects: mocks.objects,
}));
vi.mock(
  '../src/lib/search/algolia-search-source.server.ts',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('../src/lib/search/algolia-search-source.server')
    >()),
    getEnglishSearchSourceCoverage: mocks.coverage,
  }),
);
vi.mock('../src/lib/search/algolia-records.server.ts', () => ({
  getAlgoliaDocsRecords: async () => [{ title: 'Page' }],
}));
vi.mock('./search/english-guide-title-replay.ts', () => ({
  compareEnglishGuideTitles: mocks.titles,
}));
vi.mock('./search/check-english-index.ts', () => ({
  verifyHostedEnglishIndex: mocks.audit,
}));
vi.mock('./search/english-mcp-index.mjs', () => ({
  verifyEnglishMcpIndex: mocks.mcp,
}));
vi.mock('./replay-algolia-search.ts', () => ({
  replayEnglishSearch: mocks.replay,
}));
vi.mock('./replay-algolia-search-report.ts', () => ({
  writeReplayReport: mocks.report,
}));
vi.mock('../src/lib/site-region.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/site-region')>()),
  DOCS_REGION: 'global',
}));

const live = 'test-docs';
const records = [{ objectID: 'one', page_title: 'Page', url: '/en/test/page' }];
const candidateName = /^test-docs_tmp_[a-f\d-]{36}$/;
const { writer } = mocks;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('VITE_ALGOLIA_APP_ID', 'app');
  vi.stubEnv('ALGOLIA_ADMIN_API_KEY', 'write');
  vi.stubEnv('VITE_ALGOLIA_SEARCH_API_KEY', 'read');
  vi.stubEnv('ALGOLIA_CANDIDATE_SEARCH_API_KEY', '');
  vi.stubEnv('ALGOLIA_CANDIDATE_REPLAY_REPORT', 'candidate-report.json');
  vi.stubEnv('ALGOLIA_INDEX_NAME', live);
  vi.stubEnv('ALGOLIA_SYNC_DISABLED', 'false');
  mocks.objects.mockReturnValue(records);
  mocks.coverage.mockResolvedValue({ sourcePages: 1, missing: [], extra: [] });
  writer.getSettings.mockResolvedValue({
    mode: 'keywordSearch',
    enableReRanking: true,
  });
  writer.setSettings.mockResolvedValue({ taskID: 2 });
  writer.saveRule.mockResolvedValue({ taskID: 7 });
  writer.saveObjects.mockResolvedValue([{ taskID: 3 }, { taskID: 4 }]);
  writer.operationIndex.mockImplementation(
    async ({ operationIndexParams: { operation } }) => ({
      taskID: operation === 'copy' ? 1 : 5,
    }),
  );
  writer.deleteIndex.mockResolvedValue({ taskID: 6 });
  writer.waitForTask.mockResolvedValue(undefined);
  mocks.audit.mockResolvedValue(1);
  mocks.titles.mockResolvedValue({ losses: [] });
  mocks.replay.mockResolvedValue({ gate: { failed: 0 } });
  mocks.report.mockResolvedValue(0);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('audits and replays a completely indexed candidate before submitting the move', async () => {
  vi.stubEnv('ALGOLIA_CANDIDATE_SEARCH_API_KEY', 'ci-read');
  const verified: number[] = [];
  writer.waitForTask.mockImplementation(async ({ indexName, taskID }) => {
    expect(indexName).toMatch(candidateName);
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining(`${indexName}/${taskID}`),
    );
    verified.push(taskID);
  });
  let releaseReplay!: () => void;
  mocks.report.mockImplementation(
    () =>
      new Promise<number>((resolve) => {
        releaseReplay = () => resolve(0);
      }),
  );
  const run = syncEnglishSearch();
  await vi.waitFor(() => expect(mocks.report).toHaveBeenCalled());
  const candidate = writer.setSettings.mock.calls[0][0].indexName;
  expect(candidate).toMatch(candidateName);
  expect(verified).toEqual([1, 2, 3, 4, 7]);
  expect(writer.operationIndex).toHaveBeenCalledTimes(1);
  expect(writer.operationIndex).toHaveBeenCalledWith({
    indexName: live,
    operationIndexParams: {
      operation: 'copy',
      destination: candidate,
      scope: ['settings', 'rules', 'synonyms'],
    },
  });
  expect(writer.setSettings).toHaveBeenCalledWith({
    indexName: candidate,
    indexSettings: expect.objectContaining({
      mode: 'keywordSearch',
      enableReRanking: true,
      attributesForFaceting: expect.arrayContaining([
        'filterOnly(locale)',
        'filterOnly(published_name)',
      ]),
    }),
  });
  expect(writer.saveRule).toHaveBeenCalledWith({
    indexName: candidate,
    objectID: 'english-published-destination',
    forwardToReplicas: false,
    rule: expect.objectContaining({
      conditions: [
        {
          anchoring: 'is',
          pattern: '{facet:published_name}',
          alternatives: false,
        },
      ],
      consequence: {
        params: {
          ranking: [
            'typo',
            'geo',
            'words',
            'filters',
            'exact',
            'attribute',
            'proximity',
            'custom',
          ],
          distinct: 1,
          queryType: 'prefixNone',
          disableExactOnAttributes: expect.arrayContaining([
            'page_labels',
            'title',
            'content',
          ]),
          removeStopWords: false,
        },
      },
    }),
  });
  expect(writer.saveObjects).toHaveBeenCalledWith({
    indexName: candidate,
    objects: records,
    waitForTasks: false,
  });
  expect(mocks.audit).toHaveBeenCalledWith(
    mocks.readClient,
    candidate,
    records,
  );
  expect(mocks.replay).toHaveBeenCalledWith(
    { appId: 'app', indexName: candidate, searchApiKey: 'ci-read' },
    'all',
  );
  expect(mocks.report).toHaveBeenCalledWith(
    { gate: { failed: 0 } },
    'candidate-report.json',
  );
  releaseReplay();
  await run;
  expect(writer.operationIndex).toHaveBeenLastCalledWith({
    indexName: candidate,
    operationIndexParams: { operation: 'move', destination: live },
  });
  expect(verified).toEqual([1, 2, 3, 4, 7, 5]);
  expect(writer.deleteIndex).not.toHaveBeenCalled();
});

it.each(['audit', 'titles', 'replay', 'report'] as const)(
  'removes only its own candidate when %s fails',
  async (stage) => {
    if (stage === 'report') mocks.report.mockResolvedValue(1);
    else mocks[stage].mockRejectedValue(new Error(`${stage} failed`));
    await expect(syncEnglishSearch()).rejects.toThrow(/failed/);
    const candidate = writer.setSettings.mock.calls[0][0].indexName;
    expect(candidate).toMatch(candidateName);
    expect(writer.operationIndex).toHaveBeenCalledTimes(1);
    expect(writer.deleteIndex).toHaveBeenCalledWith({ indexName: candidate });
    expect(writer.waitForTask).toHaveBeenLastCalledWith({
      indexName: candidate,
      taskID: 6,
      maxRetries: 800,
    });
  },
);

it('collects title and MCP failures and still records website evidence before cleanup', async () => {
  mocks.titles.mockResolvedValue({ losses: [{ query: 'A published guide' }] });
  mocks.mcp.mockRejectedValue(new Error('MCP check failed'));
  await expect(syncEnglishSearch()).rejects.toThrow(
    /A published guide[\s\S]*MCP check failed/,
  );
  expect(mocks.report).toHaveBeenCalled();
  expect(writer.operationIndex).toHaveBeenCalledTimes(1);
});

it('supports first publication, uses the normal reader, and isolates retries', async () => {
  writer.getSettings.mockRejectedValue(
    Object.assign(new Error('missing'), { status: 404 }),
  );
  await syncEnglishSearch();
  await syncEnglishSearch();
  const candidates = writer.setSettings.mock.calls.map(
    ([settings]) => settings.indexName,
  );
  expect(candidates.every((name) => candidateName.test(name))).toBe(true);
  expect(new Set(candidates).size).toBe(2);
  expect(
    writer.operationIndex.mock.calls.map(
      ([request]) => request.operationIndexParams.operation,
    ),
  ).toEqual(['move', 'move']);
  expect(mocks.replay.mock.calls[0][0].searchApiKey).toBe('read');
});

it('saves the original ranking and rule for rollback before publication', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'english-ranking-'));
  try {
    const file = join(directory, 'previous.json');
    vi.stubEnv('ALGOLIA_PREVIOUS_RANKING_REPORT', file);
    writer.getSettings.mockResolvedValue({
      customRanking: ['desc(popularity)'],
      separatorsToIndex: '+',
    });
    writer.getRule.mockRejectedValue(
      Object.assign(new Error('absent'), { status: 404 }),
    );
    await syncEnglishSearch();
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({
      indexName: live,
      objectID: 'english-published-destination',
      rule: null,
      settings: {
        customRanking: ['desc(popularity)'],
        separatorsToIndex: '+',
        attributesForFaceting: [],
        searchableAttributes: null,
      },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('stops promotion if the destination rule cannot be indexed', async () => {
  writer.saveRule.mockRejectedValue(new Error('Rule rejected'));
  await expect(syncEnglishSearch()).rejects.toThrow('Rule rejected');
  expect(mocks.audit).not.toHaveBeenCalled();
  expect(writer.operationIndex).toHaveBeenCalledTimes(1);
  expect(writer.deleteIndex).toHaveBeenCalledWith({
    indexName: expect.stringMatching(candidateName),
  });
});

it('keeps the candidate if a submitted move times out', async () => {
  writer.waitForTask.mockImplementation(async ({ taskID }) => {
    if (taskID === 5) throw new Error('wait timed out');
  });
  await expect(syncEnglishSearch()).rejects.toThrow('wait timed out');
  expect(writer.deleteIndex).not.toHaveBeenCalled();
  expect(console.error).toHaveBeenCalledWith(
    expect.stringContaining('before retrying'),
  );
});

it('leaves both indexes alone when the export or credentials are missing', async () => {
  mocks.objects.mockReturnValue([]);
  await expect(syncEnglishSearch()).rejects.toThrow('empty');
  vi.stubEnv('VITE_ALGOLIA_SEARCH_API_KEY', '');
  await expect(syncEnglishSearch()).rejects.toThrow('search-only');
  expect(writer.operationIndex).not.toHaveBeenCalled();
  expect(writer.setSettings).not.toHaveBeenCalled();
});

it('propagates permission errors from the live settings check without attempting publication', async () => {
  writer.getSettings.mockRejectedValue(
    Object.assign(new Error('forbidden'), { status: 403 }),
  );
  await expect(syncEnglishSearch()).rejects.toThrow('forbidden');
  expect(writer.setSettings).not.toHaveBeenCalled();
  expect(writer.operationIndex).not.toHaveBeenCalled();
  expect(writer.deleteIndex).not.toHaveBeenCalled();
});

it('keeps the live index when the native MCP candidate loses an incident query', async () => {
  mocks.mcp.mockRejectedValue(new Error('English MCP candidate checks failed'));
  await expect(syncEnglishSearch()).rejects.toThrow(
    'English MCP candidate checks failed',
  );
  expect(
    writer.operationIndex.mock.calls.map(
      ([request]) => request.operationIndexParams.operation,
    ),
  ).toEqual(['copy']);
  expect(writer.deleteIndex).toHaveBeenCalledWith({
    indexName: expect.stringMatching(candidateName),
  });
});

it.each([
  { sourcePages: 0, missing: [], extra: [] },
  { sourcePages: 2, missing: [{ url: '/en/another' }], extra: [] },
  { sourcePages: 1, missing: [], extra: ['/en/redirect'] },
])(
  'checks the canonical English publication before writing an index',
  async (coverage) => {
    mocks.objects.mockReturnValue([
      ...records,
      { objectID: 'two', url: '/en/test/page/android', section: 'Setup' },
    ]);
    mocks.coverage.mockResolvedValue(coverage);
    await expect(syncEnglishSearch()).rejects.toThrow('publication mismatch');
    expect(mocks.coverage).toHaveBeenCalledWith(new Set(['/en/test/page']));
    expect(writer.getSettings).not.toHaveBeenCalled();
    expect(writer.saveObjects).not.toHaveBeenCalled();
  },
);
