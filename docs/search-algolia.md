# Algolia search

Docs search uses two federated Algolia indexes:

- `docs_portal_en` contains portal documentation and REST OpenAPI pages.
- `agora_APIRefSearch` contains SDK API symbols managed by the API reference
  crawler.

The portal queries both indexes and displays SDK symbols in a separate API
Reference result group. The docs index is also intended to power the public
Agora MCP server configured in Algolia Public MCP.

## English search contract

A search result identifies a published destination within the selected product, platform and version. The publishing source supplies the identity and canonical URL. Reports of failed searches belong in regression fixtures.

- **Coverage.** Build the global static site from the release revision. Start with English pages that specify their own canonical URL. Honor explicit navigation exclusions (including subtrees), the published FAQ list, and mapped preview editions. Exclude edition selectors that redirect visitors to their saved edition. A published guide can have a search record even if the sidebar has no entry for it. Only the navigation source supplies breadcrumb labels.
- **Exact lookup.** A complete current OpenAPI title, operation ID or HTTP method and path identifies its definition. Titles use normalized case and spacing. Operation IDs and paths preserve case. Older reference pages remain searchable in the ordinary results. A mention in another page cannot take precedence over that definition. Keep every applicable definition for a shared identity. Product selection narrows the applicable set. A path without a method can identify several operations.
- **Task search.** Rank passages that answer the question. A passage retains its published page, section and applicable scope. Replay the original question in the daily relevance monitor. Measure retrieval of the answer separately from its rank and from unrelated queries that should yield no result.
- **Destination.** Use the current published title. A member with a published anchor opens at that member in the selected SDK language and version. A page match alone cannot establish a member match.
- **Verification.** Exercise the public website and the hosted MCP separately. Derive exact-query regressions from the catalog on every release, including new definitions and collisions. Keep both paired gains and losses for natural-language queries. A transport failure has its own status.

Before promotion, replay every distinct guide and FAQ title in the release export against production and the candidate. Compare the first result for each original query. Accept a matching published title and its platform sections. Save gains and losses individually in the release artifact. Each previously correct title must retain a valid first destination. Before writing to Algolia, compare eligible destinations with exported page summaries. A missing or unexpected destination stops publication. The artifact lists policy exclusions separately with their reasons. The daily audit rebuilds the catalog for the monitored release and repeats the coverage check.

The daily public MCP contract replay checks one of 30 rotating groups of guide and FAQ titles. The groups cover the current catalog over 30 days when it is stable. Run the full title, REST and keyword workload against a configured English document MCP with:

```shell
node scripts/search/replay-english-mcp.mjs --documents-only --contracts-only --all-titles --out=english-mcp-contracts.json
```

The English website builds its exact lookup from the same release as its pages. A matching operation uses the current title and canonical URL even when the hosted index contains an older record. The website replay exercises this behavior. The candidate publisher also queries native Algolia directly, and the production monitor separately calls the public MCP. Neither of those checks runs the website lookup. The native index stores each published title, qualified navigation name, operation ID and HTTP method with its path as a searchable name. Each record retains the canonical page ID, URL and scope. Product aliases come from English navigation metadata. A guide inherits an alias when its title starts with the owning product's primary name. Each published OpenAPI landing page also uses its navigation name followed by “REST API”.

One native Algolia rule handles complete names. It scores exact words in the published name, preserves stop words and groups hits by page ID. Other text can still match inside the selected product. The English index preserves hyphens so two operation IDs with the same words in a different order remain distinguishable. For otherwise tied results, shorter published names and REST declarations precede other records. These index settings also apply to ordinary English document searches.

After publication, the daily English MCP monitor saves the original-question report before checking SDK tools. It records each original's rank, missing destinations and request errors. A miss on an answerable full question is diagnostic. Off-topic controls must continue to return zero hits. Publication checks use product and operation keywords, exact identities and previously passing title and search results. The original incident wordings stay in the monitoring fixture. A separate client replay measures the same questions with frozen keyword alternatives. Its passing baseline applies only to that client workload.

To test a hosted candidate that exposes only an English documents index, set `ENGLISH_MCP_URL` and `ENGLISH_MCP_TOOL` to its endpoint and document tool. Run `node scripts/search/replay-english-mcp.mjs --documents-only --out=original.json`, then `node scripts/search/replay-english-mcp.mjs --client-queries --out=client.json`. The default production replay also checks the SDK tools.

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

Global site deployments and search publication run independently. Direct
links serve new content as soon as Vercel publishes it. Search results may
reflect the previous release until the next successful index sync.

### Daily schedule

The schedule is **off by default**. After confirming the Algolia Rules quota
allows publication, set the GitHub Actions repository variable
`GLOBAL_SEARCH_SCHEDULE_ENABLED` to `true`. Set it to `false` or remove it to
pause automatic indexing. Manual sync and read-only monitoring remain available.

At 02:00 Asia/Shanghai (18:00 UTC), the scheduler on `main` checks that the
current `release/prod` commit has a successful **Deploy Production to Vercel**
job. It skips unconfirmed releases and revisions with a sync already in progress.
It compares this commit with the last confirmed index publication. A successful
index swap counts even if a later replay or a rerun of the same workflow fails.
The scheduler and monitor check all attempts for the publication step.

Changes to English docs, includes, OpenAPI sources, application code, scripts,
build configuration or the publisher can trigger a sync. Changes confined to
Chinese docs or repository notes do not. For speech-to-text, the English index
uses `v7.en.yaml` and ignores the legacy Chinese `v7.yaml`. If no publication
is recorded, the first eligible run requests a full sync.

The scheduler sets `scheduled=true`. Once the queued sync starts, it checks
the publication history again before installing dependencies. If a manual
sync already published the same SHA, the scheduled run skips the rebuild.

### Manual sync

For urgent updates or retries, run **Global production search** on
`release/prod` with the full SHA from the successful Global production
deployment. Leave `scheduled` at its default of `false` to force a manual
rebuild even if the schedule is off or the SHA has already been published.

```shell
gh workflow run global-search.yml --ref release/prod -f release_sha="$DEPLOYED_SHA"
```

Both paths use the same publisher. It verifies that the branch still points to
the requested SHA before writing to Algolia. If only the post-publication
checks failed, run **English search quality monitor** to check the live index
without rebuilding it.

### Local sync

```shell
bun run search:sync
```

After synchronization, replay the Global search regression cases against the live
Docs and SDK API indexes:

```shell
bun run search:replay -- --out=global-search-replay.json
```

The Global search workflow saves the previous searchable attributes, facet settings, custom ranking, indexed punctuation and destination rule in `global-search-previous-ranking.json`. To roll back, rebuild the previous release into a temporary index. Apply the saved settings to that index. Restore the saved rule, or remove `english-published-destination` if the saved rule is null. Replay the previous release's checks before moving the temporary index to the live name.

The sync creates a separate `<docs-index>_tmp_<uuid>` index for each run. It
copies the live settings, rules and synonyms when the live index exists. It then
applies the release settings and waits for every record batch. The sync compares
every candidate record and the total count with the release export. It also runs
every regression query through the portal's English client against the candidate
docs index and the existing SDK index. Both checks must pass before the sync
moves the candidate to the live index name. Failed pre-publication checks clean
up the candidate. The workflow also records a live replay after a sync failure
so the two reports identify which index produced a failed result.

The indexing credential needs `settings`, `editSettings`, `addObject` and
`deleteIndex` access for the docs index and its temporary index pattern.
The validation credential needs `search` on the temporary pattern and the SDK
index. By default the workflow uses `VITE_ALGOLIA_SEARCH_API_KEY`. Sites with
an index-restricted browser credential can supply a separate CI search-only
secret, `ALGOLIA_CANDIDATE_SEARCH_API_KEY`. See the [Algolia index operation reference](https://www.algolia.com/doc/libraries/sdk/methods/search/operation-index).

The local sync skips indexing when `VITE_ALGOLIA_APP_ID` or
`ALGOLIA_ADMIN_API_KEY` is missing. The production search workflow reports
missing credentials as an error. The sync updates the docs index. A separate
crawler maintains the SDK API reference index. Set
`ALGOLIA_SYNC_DISABLED=true` to force-skip the step even when credentials are
available. The sync script indexes regular docs and generated OpenAPI operation
pages. Records include `locale`, `product`, `platform`, `tab`, and `objectType`
facets so Algolia Public MCP can expose platform-aware documentation search.

## English search quality monitoring

The English search pull request workflow checks changes to search and English
publication sources, including PRs with stacked base branches. It uses the
checked-out documents, the committed SDK catalog and local test doubles for
search responses. The tests check the exported URLs, titles, platform sections,
filter values, client ranking and search-dialog navigation. They run on forks
and same-repository PRs without Algolia credentials.

The production publisher runs the full query replay against a temporary
Algolia index before promotion. The production monitor checks real browser
clicks against the deployed portal.

The production monitor runs daily at 01:17 UTC, after a Global search sync,
and on manual dispatch. It checks out the latest release whose index publication
step succeeded, including releases that failed a later check. Older workflow
completions do not replace the current publication. The monitor summary
identifies releases that predate a check. The monitor fails when no release
has a confirmed index publication.

- The search replay checks query context, rank, result kind, visible title and
  destination. Cases for unfiltered SDK members accept documented definitions
  on supported platforms. Cases that specify a platform assert the selected destination.
- The browser checks the first displayed title and the URL reached by an actual
  click. An expected SDK member or section heading must enter the viewport.
  For platform-specific documents the heading must belong to the active panel.
- The index audit compares the exact hosted object count and all serialized
  fields on every expected ID. It detects missing, stale and surplus records.
- SDK publication drift has its own job. It compares the generated catalog
  with upstream definitions and the published Windows distribution. Run
  `bun scripts/search/refresh-english-sdk-catalog.ts` to refresh the snapshot.

The search replay and browser jobs retain JSON evidence for 30 days.
For a local browser check, install Chromium with
`bunx playwright-core install chromium`, then run
`bun scripts/check-english-search-ui.ts`. Set `SEARCH_UI_ORIGIN` to a candidate
configured for English Algolia search. Set `SEARCH_UI_GATE=preview-blockers`
to exercise only destinations supported by the existing hosted index.

The sync logs the temporary index name and each task ID before waiting. If the
move request times out, check the move status in Algolia before retrying. The
sync leaves an in-flight move's source available for that check.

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

For searches that check the published SDK catalog, `published_sdk_matches` counts matching published definitions for the requested scope independently of the final result list. Where the count is positive, `published_sdk_first` reports whether the first displayed URL corresponds to a matching definition. Count unique `query_attempt_id` values and use only attempts with a positive count as the denominator. This distinguishes a source-backed definition from an unrelated same-name result.

## MCP

Create an Algolia Public MCP server in the Algolia Dashboard and expose the
`docs_portal_en` index. If `mcp.agora.io` is required, point that
domain at a thin HTTP proxy that forwards Streamable HTTP requests to the
Algolia-managed MCP URL.

### English document tool description

The index description in Algolia Public MCP is visible to assistants through `tools/list`. The isolated English MCP uses this description:

> Search official English Agora guides and REST API documentation. For a full question, use https://docs.agora.io/llms.txt to find the relevant product's page list. Send the original question first and add up to two published titles that cover the task. If no title fits, send the original alone. Preserve the requested vendor, product and platform. For an exact title or identifier, send its original spelling. Check the source before citing it.

Verify the description through `tools/list` on the test endpoint. Replay single queries to measure what Algolia retrieves from the original wording. For clients you control, put the lookup steps in the assistant's project instructions and enable read access to the published documentation. For title variations, use a product filter when both the question and selected page identify a value exposed by the tool. Record whether the client opened the product list, sent the original and used listed titles. Score its final citations separately. See the [hosted and client comparison](agents/reports/2026-12-08-english-mcp-replay.md#december-9-comparison-on-the-existing-plan).

### English MCP relevance replay

The managed English MCP searches the published documentation index. The
production search job writes an isolated index, verifies its records, checks
the English website, and replays the release requirements before promotion.
A pull request does not write to Algolia.

To reproduce the checks, run either command from the repository root:

```sh
node scripts/search/replay-english-mcp.mjs --index="$CANDIDATE_INDEX" --out=candidate.json
node scripts/search/replay-english-mcp.mjs --out=hosted.json
```

The first command uses the public app ID and a search-only key from
`VITE_ALGOLIA_APP_ID` and `VITE_ALGOLIA_SEARCH_API_KEY`. Both commands send each
original question and its facets, request 20 hits, and score the same URLs.
Reports include raw rank, distinct destination rank, product scope, negative
controls, and transport errors. Use `--smoke` for the incident checks.

After publication and once a day, the English search monitor runs the hosted
suite from the revision that published the index. The job retains the report
for 30 days. The job reports unmet explicit requirements, baseline regressions and transport failures. The monitor scores full-question retrieval separately from publication requirements. The hosted tool can count these synthetic searches
in query analytics. The direct index replay disables analytics.

#### SDK references on the public MCP

The full document checks generate an additional query for every published REST title, with its navigation product and API tab. This detects references indexed under a different product name than their guides. The publisher and the daily public monitor run these checks.

The full hosted replay checks the general SDK crawler and the Swift reference tool separately. The crawler sample combines reported spellings with a fixed sample of each declaration kind from the English DITA and AppleDoc catalog. Its first distinct URL must be one of the published definitions, including the member anchor or text fragment. The report lists website query forms outside that catalog and the facets available on each tool. A valid reference from another publication can fall outside this bounded measurement.

For iOS and macOS RTC 4.x, the monitor reads the published DocC navigators. It samples methods, classes, properties and enum cases. The request carries the declared platform, version and symbol kind. The first destination and the returned scope must match. A missing reported declaration, unavailable tool, incomplete response or failed requirement makes the hosted check fail. Native document-index and smoke runs record why they omit SDK checks.

#### Replaying original questions on a test MCP

Set `ENGLISH_MCP_URL` and `ENGLISH_MCP_TOOL` to the isolated English document server and its document search tool. Run the same command before and after changing a setting in Algolia. This replay grades all frozen full questions and unrelated controls. The report records each positive question as a hit or a miss. Failed unrelated controls and transport errors fail the run.

```sh
node scripts/search/replay-english-mcp.mjs --questions-only --out=english-questions.json
```

The daily hosted monitor runs this command first and uploads its report. It then runs the `--contracts-only` workload for the release fixtures and SDK checks. Both workloads include the release negative controls so each can run independently. Running the CLI without a workload flag still replays both sets.
