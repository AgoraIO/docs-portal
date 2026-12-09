import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { z } from 'zod';
import { buildCorpus } from './corpus.mjs';
import { createRanker } from './ranker.mjs';
import { createQuestionSearch } from './question-search.mjs';

const { values: args } = parseArgs({
  options: {
    records: { type: 'string' },
    models: { type: 'string' },
    upstream: { type: 'string' },
    tool: { type: 'string' },
    port: { type: 'string' },
  },
});
if (!args.records || !args.models || !args.upstream || !args.tool)
  throw Error(
    'Use --records FILE --models DIR --upstream URL --tool NAME and optionally --port PORT.',
  );
const url = new URL(args.upstream);
if (url.protocol !== 'https:' || url.username || url.password)
  throw Error('Expected an HTTPS MCP endpoint.');
const port = args.port === undefined ? undefined : Number(args.port);
if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535))
  throw Error('Invalid port.');
const upstream = new Client({
  name: 'english-document-questions',
  version: '0.1.0',
});
await upstream.connect(new StreamableHTTPClientTransport(url));
const schema = (await upstream.listTools()).tools.find(
  (tool) => tool.name === args.tool,
)?.inputSchema;
const fields = schema?.properties?.queries?.items?.properties;
if (
  !fields?.query ||
  !['product', 'tab', 'platform'].every((key) => fields['facet_' + key])
)
  throw Error(
    'The upstream search tool must accept queries and English product, tab and platform filters.',
  );
const publication = await readFile(args.records);
const publicationSha256 = createHash('sha256')
  .update(publication)
  .digest('hex');
const corpus = buildCorpus(JSON.parse(publication.toString('utf8')));
const ranker = await createRanker(corpus, args.models);
const search = createQuestionSearch({
  corpus,
  rank: ranker.rank,
  searchHosted: async (queries) => {
    const response = await upstream.callTool(
      {
        name: args.tool,
        arguments: {
          queries,
          attributesToRetrieve: [
            'title',
            'url',
            'platform',
            'product',
            'tab',
            'description',
          ],
          hitsPerPage: 20,
          clickAnalytics: false,
          sessionId: randomUUID(),
          userIntent: 'Find published documentation for an English question',
        },
      },
      undefined,
      { timeout: 20000 },
    );
    if (response.isError) throw Error('The hosted document search failed.');
    const data =
      response.structuredContent ?? JSON.parse(response.content[0].text);
    if (data.partial || !Array.isArray(data.hits))
      throw Error(
        'The hosted document search returned an incomplete response.',
      );
    return data.hits;
  },
});
const values = z.array(z.string().min(1).max(95)).min(1).max(12).optional();
let queue = Promise.resolve(),
  pending = 0;
function server() {
  const mcp = new McpServer({
    name: 'english-document-questions',
    version: '0.1.0',
  });
  mcp.registerTool(
    'search_english_documents',
    {
      description:
        'Find English documentation for an original natural-language question. Include the user’s original wording. Results contain links confirmed by the configured Algolia MCP.',
      inputSchema: {
        query: z
          .string()
          .min(1)
          .max(700)
          .refine((s) => s.trim().length > 0),
        filters: z
          .object({ product: values, tab: values, platform: values })
          .strict()
          .default({}),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ query, filters }) => {
      if (pending >= 12) throw Error('The English question search is busy.');
      pending++;
      const run = queue.then(() => search(query, filters));
      queue = run.catch(() => {});
      try {
        const payload = { hits: await run, publicationSha256 };
        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload) }],
        };
      } finally {
        pending--;
      }
    },
  );
  return mcp;
}
let closeTransport;
if (port === undefined) {
  const mcp = server();
  await mcp.connect(new StdioServerTransport());
  closeTransport = () => mcp.close();
} else {
  const app = createMcpExpressApp({ host: '127.0.0.1' });
  app.post('/mcp', async (req, res) => {
    const mcp = server(),
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
    res.on('close', () => {
      void transport.close();
      void mcp.close();
    });
    try {
      await mcp.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent)
        res.status(503).json({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32603, message: 'Document search is unavailable.' },
        });
    }
  });
  const listener = app.listen(port, '127.0.0.1', () =>
    console.error(
      'English question MCP ready at http://127.0.0.1:' +
        listener.address().port +
        '/mcp',
    ),
  );
  closeTransport = () => new Promise((resolve) => listener.close(resolve));
}
let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  await closeTransport();
  await queue;
  await upstream.close();
  await ranker.close();
  corpus.close();
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    void stop().then(() => process.exit(0));
  });
