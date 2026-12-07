import { randomUUID } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { liteClient } from 'algoliasearch/lite';
import { searchEnglishCandidate } from './english-mcp-candidate.mjs';
import { scoreEnglishMcpQuery } from './english-mcp-replay-result.mjs';

const { values } = parseArgs({
  options: {
    candidate: { type: 'boolean' },
    out: { type: 'string' },
    smoke: { type: 'boolean' },
    monitor: { type: 'boolean' },
  },
});
const cases = JSON.parse(
  await readFile(
    new URL('./fixtures/english-mcp-questions.json', import.meta.url),
    'utf8',
  ),
);
const checks = values.smoke ? cases.filter((row) => row.blocker) : cases;
let mcp;
async function retryRead(operation) {
  try {
    return await operation();
  } catch (error) {
    if (
      error.code !== -32001 &&
      !(error instanceof TypeError) &&
      !['ECONNRESET', 'ETIMEDOUT'].includes(error.code)
    )
      throw error;
    return await operation();
  }
}
const index = process.env.ENGLISH_MCP_INDEX || 'docs_portal_en';
const rows = [];
const report = {
  mode: values.candidate ? 'Algolia candidate' : 'hosted MCP',
  time: new Date().toISOString(),
  expected: checks.length,
  complete: false,
  stage: 'connect',
  groups: {},
  rows,
};
async function save() {
  if (!values.out) return;
  await writeFile(`${values.out}.tmp`, `${JSON.stringify(report, null, 2)}\n`);
  await rename(`${values.out}.tmp`, values.out);
}
function diagnostic(error) {
  return {
    type: error.name,
    code: error.code ?? error.cause?.code,
    message: String(error.message)
      .replace(/https?:\/\/[^\s]+/g, '[endpoint]')
      .slice(0, 180),
  };
}
let search;
try {
  if (values.candidate) {
    const app = process.env.VITE_ALGOLIA_APP_ID;
    const key = process.env.VITE_ALGOLIA_SEARCH_API_KEY;
    if (!app || !key)
      throw new Error(
        'Set the public English Algolia application ID and search-only key.',
      );
    const client = liteClient(app, key);
    search = (row) =>
      searchEnglishCandidate(client, index, row.query, row.facets);
  } else {
    await retryRead(async () => {
      await mcp?.close();
      mcp = new Client({
        name: 'agora-english-search-replay',
        version: '1.0.0',
      });
      await mcp.connect(
        new StreamableHTTPClientTransport(
          new URL(process.env.ENGLISH_MCP_URL || 'https://mcp.agora.io/'),
        ),
        { timeout: 15_000 },
      );
    });
    const tool =
      process.env.ENGLISH_MCP_TOOL || 'algolia_search_index_docs_portal_en';
    search = async (row) => {
      const filters = Object.fromEntries(
        Object.entries(row.facets ?? {}).map(([name, value]) => [
          `facet_${name}`,
          value,
        ]),
      );
      const result = await retryRead(() =>
        mcp.callTool(
          {
            name: tool,
            arguments: {
              queries: [{ query: row.query, ...filters }],
              attributesToRetrieve: [
                'title',
                'url',
                'section',
                'product',
                'platform',
                'tab',
              ],
              hitsPerPage: 20,
              clickAnalytics: false,
              userIntent: 'English documentation search regression replay',
              sessionId: randomUUID(),
            },
          },
          undefined,
          { timeout: 15_000 },
        ),
      );
      if (result.isError) throw new Error('MCP search tool returned an error.');
      const payload =
        result.structuredContent ??
        JSON.parse(result.content.find((item) => item.type === 'text').text);
      if (payload.partial || !Array.isArray(payload.hits))
        throw new Error('Incomplete MCP search response.');
      return payload.hits;
    };
  }

  report.stage = 'search';
  await save();
  for (const row of checks) {
    try {
      const hits = await search(row);
      rows.push(scoreEnglishMcpQuery(row, hits));
    } catch (error) {
      rows.push({
        id: row.id,
        group: row.group,
        query: row.query,
        status: 'error',
        error: diagnostic(error),
        blocker: Boolean(row.blocker),
      });
    }
    await save();
  }
  const groups = report.groups;
  for (const row of rows) {
    groups[row.group] ??= {
      pass: 0,
      miss: 0,
      observe: 0,
      error: 0,
    };
    groups[row.group][row.status]++;
  }
  report.complete = true;
  report.stage = 'done';
  report.regressions = rows
    .filter((row) => row.regression)
    .map((row) => row.id);
  report.unresolvedBlockers = rows
    .filter((row) => row.blocker && row.status !== 'pass')
    .map((row) => row.id);
  await save();
  console.table(groups);
  for (const row of rows.filter((entry) => entry.blocker))
    console.log(row.id, row.status, row.rank ?? '-', row.top?.[0] ?? '-');
  console.log('Regressions against the reviewed baseline', report.regressions);
  if (
    rows.some((row) => row.status === 'error') ||
    report.regressions.length ||
    (!values.monitor && report.unresolvedBlockers.length)
  )
    process.exitCode = 1;
} catch (error) {
  report.error = diagnostic(error);
  await save();
  throw error;
} finally {
  await mcp?.close();
}
