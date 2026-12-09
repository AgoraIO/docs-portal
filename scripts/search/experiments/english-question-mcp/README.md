# English document questions over MCP

This opt-in MCP accepts a developer's original English question. It ranks passages from an English release and returns up to four links confirmed by a read-only Algolia Public MCP. The static docs site and its default search tool have no dependency on this process.

## How a question is resolved

1. SQLite full-text search and a local BGE encoder retrieve candidate pages. A MiniLM cross-encoder scores their passages against the original question.
2. Requested product, tab and platform filters constrain candidates. Capitalized names inside a sentence must occur with the same spelling in the product's published material. This heuristic can miss lowercase names and reject unusual capitalization.
3. The service sends one batch to the configured Algolia MCP. It includes the unchanged question followed by up to four published route lookups. The client sends one question and supplies no alternatives.
4. The service returns a link only when the hosted response contains the same destination, product, tab and requested platform. The title and description come from the hosted record. An upstream error produces a tool error. A completed search can return an empty list.

The local ranker judges relevance. Algolia confirms the address and scope of a published record. The independent replay scores relevance against expected destinations.

## Run the isolated candidate

Use Node.js 22.13 or later with SQLite FTS5 and the repository's Bun version. Use an English-only test index and an Algolia Public MCP that exposes its search tool. Append `unordered(url)` to the **test index's** searchable attributes so the service can confirm published routes. A source release and an upstream test index from the same publication give comparable results.

From the repository root, export the English publication and prepare the optional package.

```sh
tool_dir=scripts/search/experiments/english-question-mcp
mkdir -p /tmp/english-question-mcp
VITE_DOCS_REGION=global bun "$tool_dir/export.ts" /tmp/english-question-mcp/records.json
npm ci --prefix "$tool_dir"
node "$tool_dir/fetch-models.mjs" /tmp/english-question-mcp/models
npm test --prefix "$tool_dir"
```

The model manifest pins the public weights, tokenizers and SHA-256 digests. The server loads the downloaded quantized models locally. It uses no inference API key. Each search makes one upstream tool call containing up to five Algolia queries.

Supply the test MCP URL and the search tool name advertised by its `tools/list` response. Run an HTTP test on the loopback interface.

```sh
node "$tool_dir/server.mjs" \
  --records /tmp/english-question-mcp/records.json \
  --models /tmp/english-question-mcp/models \
  --upstream "$ENGLISH_TEST_ALGOLIA_MCP_URL" \
  --tool "$ENGLISH_TEST_ALGOLIA_TOOL" \
  --port 4317
```

A local MCP client can connect to `http://127.0.0.1:4317/mcp` and call `search_english_documents`. Omit `--port` when configuring a client that launches an MCP command over stdio.

## Replay original questions

```sh
node "$tool_dir/replay.mjs" \
  --endpoint http://127.0.0.1:4317/mcp \
  --out /tmp/english-question-mcp/results.json
```

The replay includes 64 questions with an expected destination and 30 unrelated questions. It records per-question latency, rank, misses and tool errors. It exits unsuccessfully when any required destination misses the first three results, an unrelated question returns hits, or a request fails. The question fixtures and expected URLs are read only by the replay. To obtain the native baseline, use the same command with the Algolia endpoint and add `--hosted-tool "$ENGLISH_TEST_ALGOLIA_TOOL"`. That mode sends only the original question to the vendor in each call.

The weekly comparison starts an independent, loopback MCP on the GitHub runner and replays all 94 cases through both paths. Configure `ENGLISH_QUESTION_TEST_ALGOLIA_MCP_URL` and `ENGLISH_QUESTION_TEST_ALGOLIA_TOOL` for a read-only English test index. It can also run on demand. The workflow takes no index write credentials. Pull request checks run the scope tests offline.
