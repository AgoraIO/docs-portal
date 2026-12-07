# Algolia search

Docs search uses two federated Algolia indexes:

- `docs_portal_en` contains portal documentation and REST OpenAPI pages.
- `agora_APIRefSearch` contains SDK API symbols managed by the API reference
  crawler.

The portal queries both indexes and displays SDK symbols in a separate API
Reference result group. The docs index is also intended to power the public
Agora MCP server configured in Algolia Public MCP.

## Environment

Client-side search:

```shell
VITE_ALGOLIA_APP_ID=...
VITE_ALGOLIA_SEARCH_API_KEY=...
# Optional override; defaults to agora_APIRefSearch.
VITE_ALGOLIA_API_REFERENCE_INDEX_NAME=...
```

Index sync:

```shell
ALGOLIA_ADMIN_API_KEY=...
ALGOLIA_INDEX_NAME=docs_portal_en
```

## Sync

After Vercel publishes a Global release, GitHub Actions starts the
`Global production search` workflow for the deployed commit. While the index updates,
direct page links serve the release and search results can reflect earlier content.

To retry a failed sync or replay, rerun the failed search job in GitHub Actions.
If the deploy summary reports a dispatch failure, use the full SHA from the
successful production deployment as `DEPLOYED_SHA`.

```shell
gh workflow run global-search.yml --ref release/prod -f release_sha="$DEPLOYED_SHA"
```

The workflow checks the requested SHA against the current release branch before
writing to Algolia. Run the sync locally with the following command.

```shell
bun run search:sync
```

After synchronization, replay the 54 approved Global queries against the live
Docs and SDK API indexes:

```shell
bun run search:replay -- --out=global-search-replay.json
```

The command uses the same client-side credentials and V2 search path as the
portal. Production runs it after sync with the default strict gate, so all 54
cases determine the exit status. Preview also executes and reports all 54 cases,
but passes `--gate=preview-blockers` so only the four review blockers determine
its exit status. The optional JSON output is suitable for retaining as rollout
evidence.

The local sync skips indexing when `VITE_ALGOLIA_APP_ID` or
`ALGOLIA_ADMIN_API_KEY` is missing. The production search workflow reports
missing credentials as an error. The sync updates the docs index. A separate
crawler maintains the SDK API reference index. Set
`ALGOLIA_SYNC_DISABLED=true` to force-skip the step even when credentials are
available. The sync script indexes regular docs and generated OpenAPI operation
pages. Records include `locale`, `product`, `platform`, `tab`, and `objectType`
facets so Algolia Public MCP can expose platform-aware documentation search.

## MCP

Create an Algolia Public MCP server in the Algolia Dashboard and expose the
`docs_portal_en` index. If `mcp.agora.io` is required, point that
domain at a thin HTTP proxy that forwards Streamable HTTP requests to the
Algolia-managed MCP URL.

### English MCP relevance replay

Run `node scripts/search/replay-english-mcp.mjs --out=hosted.json` to send the
original questions to the public English MCP. The runner uses the MCP SDK and
requests 20 hits. It compares the first occurrence of each page URL. The
weekly workflow runs the hosted replay with `--monitor` and retains the per-query report for 30 days.
Use `--smoke` for the incident, vendor role, off-topic and product-filter checks.

Run `node scripts/search/replay-english-mcp.mjs --candidate --out=candidate.json`
to evaluate an experimental ranking method against the same published Algolia
index. This command requires `VITE_ALGOLIA_APP_ID` and the public
`VITE_ALGOLIA_SEARCH_API_KEY`. Each question makes one multi-search request
with three variations. All variations use the original text and the same facets.

The candidate searches headings, full text and English natural-language
variations. It gives priority to a complete page title in the question, then
a heading with multiple exact words and an ordinary full-text result. It uses
broader matches only if a stricter search supports the query. Equal page URLs
consume one result slot. This code runs only when the replay selects it.

Reports record original hit position and rank among distinct pages. They include
partial progress if the run is interrupted. Monitor mode fails on errors or a
loss against any reviewed passing page or raw top position in the fixture.
The default release check also fails on any unresolved blocking case.
The hosted tool exposes click analytics but has no control for disabling search
analytics. Its weekly synthetic requests can appear in Algolia query counts.
The candidate disables search and click analytics. Neither replay runs an AI
client that rewrites the question. Other labeled cases
record a pass when an accepted page enters the first three. Compare individual
rows as well as group totals before promoting a change. The current blockers
include selecting the speech-recognition guide for a provider with multiple
roles and finding the Quickstart with the actual product filter.

The managed MCP accepts text and facets per variation. It cannot apply the
candidate's three independent parameter sets and merge policy through its
index description. A production rollout needs an implementation in the request
path for the English documentation tool and a passing hosted replay. The
website's Algolia defaults, SDK tools and Chinese search use separate paths.
