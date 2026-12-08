// Paired experiment. The default release monitor always sends the original question alone.
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {
  englishMcpAttributes,
  englishMcpQuestions,
} from '../english-mcp-index.mjs';
import { scoreEnglishMcpQuery } from '../english-mcp-replay-result.mjs';

const { values } = parseArgs({
  options: { plans: { type: 'string' }, out: { type: 'string' } },
});
const rows = JSON.parse(await readFile(values.plans, 'utf8'));
const plans = new Map(rows.map((row) => [row.id, row]));
if (
  plans.size !== englishMcpQuestions.length ||
  englishMcpQuestions.some((q) => plans.get(q.id)?.query !== q.query)
)
  throw new Error(
    'Supply a passage ranking for every original question in this revision.',
  );
let client;
const report = [];
async function search(row, inferredScopes) {
  const scope = Object.fromEntries(
    Object.entries(row.facets ?? {}).map(([name, vs]) => ['facet_' + name, vs]),
  );
  const variants = new Map();
  for (const hit of plans.get(row.id).hits) {
    const filters = inferredScopes
      ? { facet_product: [hit.product], facet_tab: [hit.tab], ...scope }
      : scope;
    const variation = { query: hit.title, ...filters };
    const key = JSON.stringify(variation);
    if (!variants.has(key)) variants.set(key, variation);
    if (variants.size === 4) break;
  }
  const queries = [{ query: row.query, ...scope }, ...variants.values()];
  const result = await client.callTool(
    {
      name: 'algolia_search_index_docs_portal_en',
      arguments: {
        queries,
        hitsPerPage: 20,
        attributesToRetrieve: englishMcpAttributes,
        clickAnalytics: false,
        sessionId: randomUUID(),
        userIntent: 'Evaluate original questions with published guide titles',
      },
    },
    undefined,
    { timeout: 20000 },
  );
  const payload =
    result.structuredContent ??
    JSON.parse(result.content.find((x) => x.type === 'text').text);
  if (
    result.isError &&
    inferredScopes &&
    payload.error === 'invalid_facet_filter'
  )
    return search(row, false);
  if (
    result.isError ||
    payload.partial ||
    !Array.isArray(payload.hits) ||
    payload.hits.some((h) => !h?.url)
  )
    throw new Error('Incomplete public MCP response for ' + row.id);
  return {
    ...scoreEnglishMcpQuery(row, payload.hits),
    queries,
    inferredScopes,
  };
}
try {
  async function connect() {
    client = new Client({
      name: 'english-mcp-passage-comparison',
      version: '1',
    });
    await client.connect(
      new StreamableHTTPClientTransport(new URL('https://mcp.agora.io/')),
      { timeout: 20000 },
    );
  }
  try {
    await connect();
  } catch (error) {
    if (!(error instanceof TypeError) && error.code !== -32001) throw error;
    await client.close();
    await connect();
  }
  for (let i = 0; i < englishMcpQuestions.length; i += 3) {
    const slice = englishMcpQuestions.slice(i, i + 3);
    report.push(
      ...(await Promise.all(
        slice.map(async (row) => {
          try {
            return await search(row, true);
          } catch (err) {
            if (err.code !== -32001 && !(err instanceof TypeError)) throw err;
            return search(row, true);
          }
        }),
      )),
    );
  }
  await writeFile(values.out, JSON.stringify(report, null, 2));
} finally {
  await client.close();
}
