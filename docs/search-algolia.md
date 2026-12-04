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

After synchronization, replay the Global search regression cases against the live
Docs and SDK API indexes:

```shell
bun run search:replay -- --out=global-search-replay.json
```

The command uses the same client-side credentials and V2 search path as the
portal. Production requires all 69 cases to pass after sync. Preview reports the
same cases and gates on the 15 marked with `previewBlocking`. Checks that require
a newly published index run as release gates. The optional JSON output is suitable for retaining as rollout
evidence.

The local sync skips indexing when `VITE_ALGOLIA_APP_ID` or
`ALGOLIA_ADMIN_API_KEY` is missing. The production search workflow reports
missing credentials as an error. The sync updates the docs index. A separate
crawler maintains the SDK API reference index. Set
`ALGOLIA_SYNC_DISABLED=true` to force-skip the step even when credentials are
available. The sync script indexes regular docs and generated OpenAPI operation
pages. Records include `locale`, `product`, `platform`, `tab`, and `objectType`
facets so Algolia Public MCP can expose platform-aware documentation search.

## English search quality monitoring

The English search quality monitor runs daily at 01:17 UTC, after the Global
production search workflow finishes, and on manual dispatch. Its two independent
GitHub Actions checks use read-only searches.

- The live index replay checks the approved English queries and destination regressions. Preview gates the cases that run against the existing index. The release gate also requires the new section routes and exact numeric error-code facets after indexing.
- The browser opens each expected first result. It checks the active platform's visible section, the named AppleDoc field, or the SDK enum value in view. Some reference templates provide no member ID. Those links use a browser text fragment and still open the parent definition in browsers without text-fragment support.
- The index audit compares all expected English objects with their server copies, including their title, section, platform, and content. The scheduled job consumes the production release branch.
- The SDK catalog check compares the checked-in data with the live Video SDK enum sitemap, the Android and C++ engine references, and the published iOS 3.x class lists for Video and Voice SDK. The Windows method filter reads the shipped native Windows SDK header with Windows preprocessor definitions. Run `bun scripts/search/refresh-english-sdk-catalog.ts` to refresh the snapshot and review its diff.

A failed check marks the Actions run red. Each job retains its JSON evidence
for 30 days. Open the failed job to distinguish a missing result, ranking change,
wrong destination, or unavailable service. The release workflow also records
replay evidence after an index sync failure. It still reports the sync failure.

For a local browser check, install Chromium with
`bunx playwright-core install chromium`, then run
`bun scripts/check-english-search-ui.ts`. Set `SEARCH_UI_ORIGIN` to test a
candidate portal configured with the live search-only key.

The document sync logs the settings task ID before waiting and the swap task ID after publication. If a task times out, check its status in Algolia before rerunning the workflow.

### Actual search attempts

The English `docs_search_completed` event records the number of SDK candidates
returned by Algolia in `api_retrieved_count` and the number of SDK results
retained by the client in `api_result_count`. When the raw response contains
a literal title or symbol match, `api_exact_hit_retained` reports whether the
returned SDK results include that match. The comparison runs independently
of query intent. Older clients omit these fields.

Use the following PostHog query to compare failed exact matches against all
attempts with a raw exact match. The denominator includes attempts where
documentation results concealed the loss of the SDK result.

```sql
SELECT toDate(timestamp) AS day,
       count() AS attempts_with_exact_hit,
       countIf(properties.api_exact_hit_retained = false) AS lost_exact_hit,
       round(100.0 * lost_exact_hit / attempts_with_exact_hit, 2) AS lost_percent
FROM events
WHERE event = 'docs_search_completed'
  AND properties.docs_locale = 'en'
  AND properties.$host = 'docs.agora.io'
  AND properties.search_provider = 'algolia'
  AND properties.api_exact_hit_retained IS NOT NULL
  AND timestamp >= now() - INTERVAL 14 DAY
GROUP BY day
ORDER BY day DESC
```

For a nonzero numerator, group failed attempts by `product_scope` and
`platform_filter`, then replay the affected queries. For SDK-symbol queries
with `api_available = true` and `api_retrieved_count = 0`, inspect crawler
coverage and platform filters before investigating client ranking.

For searches that check the published SDK catalog, `published_sdk_matches` counts eligible definition records after scope and case checks. Where the count is positive, `published_sdk_first` reports whether the first displayed URL matches one of them. Count unique `query_attempt_id` values and use only attempts with a positive count as the denominator. This distinguishes a source-backed definition from an unrelated same-name result.

## MCP

Create an Algolia Public MCP server in the Algolia Dashboard and expose the
`docs_portal_en` index. If `mcp.agora.io` is required, point that
domain at a thin HTTP proxy that forwards Streamable HTTP requests to the
Algolia-managed MCP URL.
