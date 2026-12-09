import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { englishPath } from './corpus.mjs';
import { scoreEnglishMcpQuery } from '../../english-mcp-replay-result.mjs';

const { values } = parseArgs({
  options: {
    endpoint: { type: 'string' },
    out: { type: 'string' },
    'hosted-tool': { type: 'string' },
  },
});
if (!values.endpoint || !values.out)
  throw Error('Use --endpoint URL --out FILE.');
const groups = new Set([
  'negative',
  'fresh-blind',
  'independent-questions',
  'developer-questions',
  'unseen-task',
]);
const files = [
  'english-mcp-questions.json',
  'english-mcp-monitor-questions.json',
  'english-question-holdout.json',
];
const cases = (
  await Promise.all(
    files.map(async (f) =>
      JSON.parse(
        await readFile(new URL('../../fixtures/' + f, import.meta.url), 'utf8'),
      ),
    ),
  )
)
  .flat()
  .filter((r) => groups.has(r.group));
if (new Set(cases.map((row) => row.id)).size !== cases.length)
  throw Error('Duplicate question IDs.');
const c = new Client({ name: 'english-question-monitor', version: '0.1.0' });
const upstreamTool = values['hosted-tool'];
const tool = upstreamTool || 'search_english_documents';
const mode = upstreamTool ? 'hosted-original' : 'semantic-original';
const rows = [];
let publicationSha256;
try {
  await c.connect(new StreamableHTTPClientTransport(new URL(values.endpoint)));
  if (!(await c.listTools()).tools.some((t) => t.name === tool))
    throw Error('Question search tool missing.');
  for (const row of cases) {
    const start = performance.now();
    try {
      const result = await c.callTool(
        {
          name: tool,
          arguments: upstreamTool
            ? {
                queries: [
                  {
                    query: row.query,
                    ...Object.fromEntries(
                      Object.entries(row.facets ?? {}).map(([key, value]) => [
                        'facet_' + key,
                        value,
                      ]),
                    ),
                  },
                ],
                hitsPerPage: 20,
                attributesToRetrieve: [
                  'title',
                  'url',
                  'product',
                  'tab',
                  'platform',
                ],
                clickAnalytics: false,
                sessionId: randomUUID(),
                userIntent:
                  'Evaluate a single unchanged English document question',
              }
            : { query: row.query, filters: row.facets ?? {} },
        },
        undefined,
        { timeout: 90000 },
      );
      if (result.isError) throw Error('Tool error');
      const data =
        result.structuredContent ?? JSON.parse(result.content[0].text);
      if (
        data.partial ||
        !Array.isArray(data.hits) ||
        !data.hits.every((hit) => englishPath(hit.url))
      )
        throw Error('Incomplete response or invalid destination');
      if (!upstreamTool) {
        if (!/^[a-f0-9]{64}$/.test(data.publicationSha256))
          throw Error('Missing publication identity');
        publicationSha256 ??= data.publicationSha256;
        if (publicationSha256 !== data.publicationSha256)
          throw Error('Publication changed during replay');
      }
      rows.push({
        ...scoreEnglishMcpQuery(row, data.hits),
        milliseconds: Math.round(performance.now() - start),
      });
    } catch {
      rows.push({ id: row.id, group: row.group, status: 'error' });
    }
  }
} finally {
  await c.close();
  const groups = Object.create(null);
  for (const row of rows) {
    const g = (groups[row.group] ??= { pass: 0, miss: 0, error: 0 });
    g[row.status]++;
  }
  await writeFile(
    values.out,
    JSON.stringify(
      {
        expected: cases.length,
        mode,
        tool,
        publicationSha256,
        groups,
        results: rows,
      },
      null,
      2,
    ),
  );
  console.log(groups);
}
if (
  rows.length !== cases.length ||
  rows.some((r) => r.status !== 'pass' || r.regression)
)
  process.exitCode = 1;
