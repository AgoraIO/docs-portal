// bun scripts/search/replay-english-preview.ts <base-checkout>
// Both English clients read this build's page array. No hosted searches.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { SearchEntry } from '../../src/lib/docs-search';
import { createEnglishSearchClient } from '../../src/lib/search/english-search-client';
import { scoreEnglishMcpQuery } from './english-mcp-replay-result.mjs';
import monitor from './fixtures/english-mcp-monitor-questions.json';
import questions from './fixtures/english-mcp-questions.json';

const root = process.argv[2];
if (!root) throw new Error('Supply the baseline checkout path');
const baseline = await import(
  resolve(root, 'src/lib/search/english-search-client.ts')
);
const pages: SearchEntry[] = JSON.parse(
  await readFile('public/__static/docs-search/en.json', 'utf8'),
);
const urls = new Set(pages.map((page) => page.url));
const seen = new Set(questions.map((row) => row.query.toLowerCase()));

type Question = (typeof questions)[number] | (typeof monitor)[number];
async function run(create: typeof createEnglishSearchClient, row: Question) {
  const facets = 'facets' in row ? row.facets : undefined;
  const product = facets?.product?.[0];
  const client = create({
    config: null,
    locale: 'en',
    loadPages: () => pages,
    scope: product ? { field: 'product', value: product } : undefined,
  });
  try {
    const hits = (await client.search(row.query)).slice(0, 10);
    const { rank, scopeMatches } = scoreEnglishMcpQuery(row, hits);
    return { rank: scopeMatches ? rank : null, returned: hits.length };
  } catch (error) {
    console.error(row.id, error);
    process.exitCode = 1;
    return null;
  }
}

async function compare(rows: Question[]) {
  const results = [];
  for (const row of rows) {
    const before = await run(baseline.createEnglishSearchClient, row);
    const after = await run(createEnglishSearchClient, row);
    if (!before || !after) continue;
    results.push({
      id: row.id,
      negative: row.group === 'negative',
      indexed: row.expectedUrls.some((url) => urls.has(url.split('#')[0])),
      before,
      after,
    });
  }
  const positive = results.filter((row) => !row.negative);
  const negative = results.filter((row) => row.negative);
  function metrics(key: 'before' | 'after') {
    const ranks = positive.map((row) => row[key].rank).filter(Boolean);
    return {
      top1: ranks.filter((rank) => rank === 1).length,
      top3: ranks.filter((rank) => rank <= 3).length,
      top10: ranks.length,
      falsePositives: negative.filter((row) => row[key].returned > 0).length,
    };
  }
  return {
    answerable: positive.length,
    indexed: positive.filter((row) => row.indexed).length,
    noAnswer: negative.length,
    errors: rows.length - results.length,
    before: metrics('before'),
    after: metrics('after'),
    worse: results
      .filter(({ negative, before, after }) =>
        negative
          ? !before.returned && after.returned
          : before.rank && (!after.rank || before.rank < after.rank),
      )
      .map((row) => row.id),
  };
}

console.log(
  JSON.stringify(
    {
      pages: pages.length,
      questions: await compare(questions),
      monitor: await compare(
        monitor.filter((row) => !seen.has(row.query.toLowerCase())),
      ),
    },
    null,
    2,
  ),
);
