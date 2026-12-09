import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { algoliasearch } from 'algoliasearch';
import monitorQuestions from './fixtures/english-mcp-monitor-questions.json' with {
  type: 'json',
};
import clientQueries from './fixtures/english-mcp-client-queries.json' with {
  type: 'json',
};
import {
  englishSwiftTool,
  publishedEnglishDoccCases,
} from './english-docc-mcp.mjs';
import {
  englishMcpAttributes,
  englishMcpQuestions,
  searchEnglishIndex,
} from './english-mcp-index.mjs';
import { scoreEnglishMcpQuery } from './english-mcp-replay-result.mjs';

const { values } = parseArgs({
  options: {
    index: { type: 'string' },
    out: { type: 'string' },
    smoke: { type: 'boolean' },
    'documents-only': { type: 'boolean' },
    'questions-only': { type: 'boolean' },
    'contracts-only': { type: 'boolean' },
    'all-titles': { type: 'boolean' },
    'client-queries': { type: 'boolean' },
  },
});
// The generators read TypeScript application sources with Bun.
async function loadContract(file, ...args) {
  const source = fileURLToPath(new URL(file, import.meta.url));
  const runtime = process.versions.bun ? process.execPath : 'bun';
  const { stdout } = await promisify(execFile)(runtime, [source, ...args], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(stdout);
}
const sdkTool = 'algolia_search_index_agora_api_refapirefcrawler';
const compareClientQueries = values['client-queries'];
const questionsOnly = values['questions-only'];
const contractsOnly = values['contracts-only'];
if (values['all-titles'] && !contractsOnly)
  throw new Error('--all-titles requires --contracts-only.');
if (
  [questionsOnly, contractsOnly, compareClientQueries, values.smoke].filter(
    Boolean,
  ).length > 1
)
  throw new Error('Choose one English MCP replay workload.');
const allQuestions = [...englishMcpQuestions, ...monitorQuestions];
let documentQuestions = allQuestions;
if (questionsOnly) {
  // Keep the release negative controls in both workloads so each can run alone.
  documentQuestions = [
    ...englishMcpQuestions.filter((row) => row.group === 'negative'),
    ...monitorQuestions,
  ];
} else if (values.smoke) {
  documentQuestions = englishMcpQuestions.filter((row) => row.blocker);
} else if (contractsOnly || values.index) {
  documentQuestions = englishMcpQuestions;
}
const checks = [];
const includeOperations =
  !values.smoke && !compareClientQueries && !questionsOnly;
const fullHosted =
  !values.index && includeOperations && !values['documents-only'];
const publicEndpoint = 'https://mcp.agora.io/';
const endpoint = new URL(process.env.ENGLISH_MCP_URL || publicEndpoint);
const publicDocsTool = 'algolia_search_index_docs_portal_en';
const tool = process.env.ENGLISH_MCP_TOOL || publicDocsTool;
const batchSize = values.index ? 8 : 4;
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
const index = values.index;
const rows = [];
const report = {
  mode: values.index
    ? 'native Algolia index'
    : endpoint.href === publicEndpoint && tool === publicDocsTool
      ? 'public English MCP'
      : 'configured MCP endpoint',
  ...(values.index
    ? { index }
    : { origin: endpoint.origin, documentTool: tool }),
  queryMode: compareClientQueries
    ? 'original and keyword alternatives'
    : 'original only',
  time: new Date().toISOString(),
  expected: compareClientQueries
    ? clientQueries.length
    : documentQuestions.length,
  complete: false,
  stage: 'load-contracts',
  sdk: fullHosted
    ? { tools: {} }
    : {
        mode: 'skipped',
        reason: values.index
          ? 'Native documents index only'
          : values.smoke
            ? 'Document smoke check'
            : 'Document-only replay',
      },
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
  await save();
  if (compareClientQueries) {
    if (values.smoke || values.index)
      throw new Error(
        'Client query replay requires a hosted document search tool.',
      );
    const originals = new Map(documentQuestions.map((row) => [row.id, row]));
    for (const { id, query, variations, baselinePass } of clientQueries) {
      const original = originals.get(id);
      if (!original || original.query !== query)
        throw new Error(
          'Client query fixture does not match the original: ' + id,
        );
      checks.push({
        ...original,
        variations,
        baselinePass,
        baselineRawTop: false,
      });
    }
  } else {
    checks.push(...documentQuestions);
  }
  if (includeOperations)
    checks.push(
      ...(await loadContract(
        './english-openapi-contract.ts',
        '--publication-scopes',
      )),
    );
  if (contractsOnly)
    checks.push(
      ...(await loadContract(
        './english-guide-title-replay.ts',
        ...(values['all-titles'] ? ['--all'] : []),
      )),
    );
  if (fullHosted) {
    const sdk = await loadContract('./english-sdk-mcp-contract.ts');
    checks.push(...sdk.cases);
    Object.assign(report.sdk, {
      checked: 'Unscoped exact names in the declaration snapshot',
      outsideCatalog: sdk.outsideCatalog,
    });
  }
  report.expected = checks.length;
  report.stage = 'connect';
  if (values.index) {
    const app = process.env.VITE_ALGOLIA_APP_ID;
    const key = process.env.VITE_ALGOLIA_SEARCH_API_KEY;
    if (!app || !key)
      throw new Error(
        'Set the public English Algolia application ID and search-only key.',
      );
    const client = algoliasearch(app, key);
    search = (row) => retryRead(() => searchEnglishIndex(client, index, row));
  } else {
    await retryRead(async () => {
      await mcp?.close();
      mcp = new Client({
        name: 'agora-english-search-replay',
        version: '1.0.0',
      });
      await mcp.connect(new StreamableHTTPClientTransport(endpoint), {
        timeout: 15_000,
      });
    });
    if (fullHosted) {
      report.stage = 'sdk-publications';
      checks.push(...(await retryRead(publishedEnglishDoccCases)));
      report.expected = checks.length;
      report.stage = 'sdk-tool-discovery';
      const required = new Set([sdkTool, englishSwiftTool]);
      let cursor;
      do {
        const page = await retryRead(() =>
          mcp.listTools(cursor ? { cursor } : undefined, { timeout: 15_000 }),
        );
        for (const item of page.tools.filter((t) => required.has(t.name))) {
          const fields =
            item.inputSchema.properties?.queries?.items?.properties;
          if (!fields?.query)
            throw new Error('Unexpected SDK tool query schema: ' + item.name);
          const facets = Object.keys(fields).filter((key) =>
            key.startsWith('facet_'),
          );
          if (
            item.name === englishSwiftTool &&
            ['platform', 'version', 'symbol_kind'].some(
              (key) => !facets.includes('facet_' + key),
            )
          )
            throw new Error(
              'The public Swift SDK tool does not declare the required scope.',
            );
          report.sdk.tools[item.name] = facets;
          required.delete(item.name);
        }
        cursor = page.nextCursor;
      } while (required.size && cursor);
      if (required.size)
        throw new Error(
          'Missing English MCP tools: ' + [...required].join(', '),
        );
    }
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
            name:
              row.group === 'sdk-apple'
                ? englishSwiftTool
                : row.group === 'sdk-exact'
                  ? sdkTool
                  : tool,
            arguments: {
              queries: [...new Set([row.query, ...(row.variations ?? [])])].map(
                (query) => ({
                  query,
                  ...filters,
                }),
              ),
              attributesToRetrieve:
                row.group === 'sdk-apple'
                  ? ['url', 'platform', 'version', 'symbol_kind']
                  : row.group === 'sdk-exact'
                    ? ['url']
                    : englishMcpAttributes,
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
      if (
        payload.partial ||
        !Array.isArray(payload.hits) ||
        payload.hits.some((hit) => typeof hit?.url !== 'string' || !hit.url)
      )
        throw new Error('Incomplete MCP search response.');
      return payload.hits;
    };
  }

  report.stage = 'search';
  await save();
  for (let start = 0; start < checks.length; start += batchSize) {
    const batch = checks.slice(start, start + batchSize);
    rows.push(
      ...(await Promise.all(
        batch.map(async (row) => {
          const blocker = !compareClientQueries && Boolean(row.blocker);
          try {
            return { ...scoreEnglishMcpQuery(row, await search(row)), blocker };
          } catch (error) {
            return {
              id: row.id,
              group: row.group,
              query: row.query,
              status: 'error',
              error: diagnostic(error),
              blocker,
            };
          }
        }),
      )),
    );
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
  report.requestErrors = rows
    .filter((row) => row.status === 'error')
    .map((row) => row.id);
  report.unresolvedBlockers = rows
    .filter(
      (row) => row.blocker && row.status !== 'pass' && row.status !== 'error',
    )
    .map((row) => row.id);
  await save();
  console.table(groups);
  // Generated exact-lookup cases are printed only when they do not pass.
  for (const row of rows.filter(
    (entry) =>
      entry.blocker &&
      (entry.group !== 'openapi-exact' || entry.status !== 'pass'),
  ))
    console.log(row.id, row.status, row.rank ?? '-', row.top?.[0] ?? '-');
  console.log('Regressions against the reviewed baseline', report.regressions);
  if (
    report.requestErrors.length ||
    report.regressions.length ||
    report.unresolvedBlockers.length
  )
    process.exitCode = 1;
} catch (error) {
  report.error = diagnostic(error);
  await save();
  console.error(report.error);
  process.exitCode = 1;
} finally {
  await mcp?.close();
}
