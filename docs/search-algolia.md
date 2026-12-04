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

After synchronization, replay the 57 approved Global queries against the live
Docs and SDK API indexes:

```shell
bun run search:replay -- --out=global-search-replay.json
```

The command uses the same client-side credentials and V2 search path as the
portal. Production runs it after sync with the default strict gate, so all 57
cases determine the exit status. Preview also executes and reports all 57 cases,
but passes `--gate=preview-blockers` so only the seven regression cases determine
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

## English search quality monitoring

The English search quality monitor runs daily at 01:17 UTC, after the Global
production search workflow finishes, and on manual dispatch. Its two independent
GitHub Actions checks use read-only searches.

- **Live index replay** runs all 57 queries with the checked-out client against
  both live indexes. It records the filters and the top three titles, result
  types and URLs. Seven cases also gate preview. A source error fails the query,
  including queries where the expected result is empty.
- **Deployed search dialog** opens the English production site in Chromium.
  It searches for two enums under RTC and Windows, and one field under RTC
  across platforms. Each case requires the first option to open the expected
  SDK URL with a working anchor and a heading containing the definition name.
  The iOS field check also accepts the direct field anchor when the index supplies it.
  The browser blocks analytics capture requests from these automated visits.

A failed check marks the Actions run red. Each job retains its JSON evidence
for 30 days. Open the failed job to distinguish a missing result, ranking change,
wrong destination, or unavailable service. The release workflow also records
replay evidence after an index sync failure. It still reports the sync failure.

For a local browser check, install Chromium with
`bunx playwright-core install chromium`, then run
`bun scripts/check-english-search-ui.ts`. Set `SEARCH_UI_ORIGIN` to test a
candidate portal configured with the live search-only key.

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

## MCP

Create an Algolia Public MCP server in the Algolia Dashboard and expose the
`docs_portal_en` index. If `mcp.agora.io` is required, point that
domain at a thin HTTP proxy that forwards Streamable HTTP requests to the
Algolia-managed MCP URL.
