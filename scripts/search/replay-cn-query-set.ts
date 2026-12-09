import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { load } from 'cheerio';
import { mergeSearchPageGroups } from '../../src/lib/search/cn-search-page';
import { getCnSearchResultEntries } from '../../src/lib/search/cn-search-presentation';
import {
  createSearchIndexClient,
  prepareSearchIndex,
} from '../../src/lib/search/meilisearch-index.server';
import { handleSearchRequest } from '../../src/lib/search/search-api.server';
import { type ReplayResponse, summarizeReplay } from './replay-cn-regression';

// Local isolated replay: real published records, real engine, public handler,
// and the same presentation function used by both search UI surfaces.
const { values } = parseArgs({
  options: {
    records: { type: 'string' },
    fixture: { type: 'string' },
    out: { type: 'string' },
    public: { type: 'string', default: 'dist/client' },
    label: { type: 'string' },
  },
  strict: true,
});
if (!values.records || !values.fixture || !values.out || !values.label)
  throw new Error('Provide --records --fixture --out --label');
const fixtureText = await readFile(values.fixture, 'utf8');
const recordsText = await readFile(values.records, 'utf8');
const host = process.env.MEILI_HOST;
const key = process.env.MEILI_VERIFY_API_KEY;
if (!host || !key)
  throw new Error('Set local MEILI_HOST and MEILI_VERIFY_API_KEY');
const sha = (text: string) => createHash('sha256').update(text).digest('hex');
const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
const sourceFiles = execFileSync(
  'git',
  [
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '-z',
    '--',
    'src',
    'scripts',
    'package.json',
    'bun.lock',
    '.github',
  ],
  { encoding: 'utf8' },
)
  .split('\0')
  .filter(Boolean);
const sourceHash = createHash('sha256');
for (const file of [...new Set(sourceFiles)].sort())
  sourceHash.update(file + '\0').update(await readFile(file));
const codeSHA256 = sourceHash.digest('hex');
const receipt = await prepareSearchIndex({
  client: createSearchIndexClient({ host, writeKey: key }),
  indexUid: values.label,
  records: JSON.parse(recordsText),
  revision: commit,
});
Object.assign(process.env, {
  MEILI_HOST: host,
  MEILI_SEARCH_API_KEY: key,
  MEILI_INDEX_UID: receipt.stagedUid,
  DOCS_SEARCH_INDEX_REVISION: commit,
});
const fixture = JSON.parse(fixtureText);
const routes = JSON.parse(
  await readFile(path.join(values.public, '__static/docs-routes.json'), 'utf8'),
);
const publicUrl = (url: string) => url.replace(/^\/zh-CN(?=\/)/, '');
const routeMap = new Map<string, { url: string }>(
  routes.map((route: { url: string }) => [publicUrl(route.url), route]),
);
const linkCache = new Map<string, { status: string; anchor?: string }>();
async function checkLink(url: string) {
  if (linkCache.has(url)) return linkCache.get(url)!;
  const [page, anchor] = publicUrl(url).split('#');
  const route = routeMap.get(page);
  let status = 'missing-route';
  if (route) {
    try {
      const html = await readFile(
        path.join(values.public!, route.url, 'index.html'),
        'utf8',
      );
      const $ = load(html);
      const body =
        $('[data-docs-body-ready="true"]').length ||
        $('article').text().trim().length;
      status = !body
        ? 'body-not-ready'
        : !anchor ||
            $('[id]')
              .toArray()
              .some((e) => $(e).attr('id') === decodeURIComponent(anchor))
          ? 'valid'
          : 'missing-anchor';
    } catch {
      status = 'missing-html';
    }
  }
  const result = { status, ...(anchor ? { anchor } : {}) };
  linkCache.set(url, result);
  return result;
}
const results = [];
for (const item of fixture.cases) {
  const responses: ReplayResponse[] = [];
  let totalPages = 1;
  for (let page = 1; page <= Math.min(totalPages, 500); page++) {
    const params = new URLSearchParams({ ...item.params, page: String(page) });
    const response = await handleSearchRequest(
      new Request('http://local.test/api/search?' + params),
    );
    const data = await response.json();
    if (!response.ok)
      throw new Error(
        `${item.id}: HTTP ${response.status}: ${JSON.stringify(data)}`,
      );
    totalPages = data.totalPages;
    responses.push({
      url: 'http://local.test/api/search?' + params,
      status: response.status,
      data,
    });
  }
  const summary = summarizeReplay(item, responses);
  const entries = getCnSearchResultEntries(
    mergeSearchPageGroups(responses.map((r) => r.data.groups)),
    item.params.q,
    item.params.platform,
  );
  const cards = await Promise.all(
    entries.map(async (entry, index) => ({
      rank: index + 1,
      url: publicUrl(entry.hit.url),
      title: entry.hit.sectionTitle,
      pageTitle: entry.hit.pageTitle,
      product: entry.hit.product,
      products: entry.hit.products,
      platform: entry.hit.platform,
      snippet: entry.hit.content,
      openapiField: entry.hit.openapiField,
      openapiOperation: entry.hit.openapiOperation,
      link: await checkLink(entry.hit.url),
      otherSections: entry.otherSections.map((hit) => ({
        url: hit.url,
        title: hit.sectionTitle,
      })),
    })),
  );
  const targetResults = item.targets.map((target: string) => {
    const single = summarizeReplay({ ...item, targets: [target] }, responses);
    return {
      target,
      rank: single.rank,
      matched: single.matched,
      guardsPassed: single.guardsPassed,
    };
  });
  results.push({
    ...summary,
    targetResults,
    cards,
    targetLinks: await Promise.all(
      item.targets.map(async (target: string) => ({
        target,
        link: await checkLink(target),
      })),
    ),
    responses,
  });
  console.log(
    JSON.stringify({
      id: item.id,
      rank: summary.rank,
      violations: summary.violations.length,
      cards: cards.length,
    }),
  );
}
await writeFile(
  values.out,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      environment:
        'local isolated real Meilisearch; public API handler and UI card presentation',
      commit,
      codeSHA256,
      recordsSHA256: sha(recordsText),
      fixtureSHA256: sha(fixtureText),
      receipt,
      results,
    },
    null,
    2,
  ),
);
