# English MCP search verification, December 8, 2026

## December 9 verified candidate

The dedicated Algolia Public MCP searched the release export. The full document replay completed 1,188 requests with zero request errors, required misses or baseline regressions. Production still serves its existing index.

| Check | Earlier English candidate | Verified English candidate |
| --- | --- | --- |
| Guide and FAQ titles with a correct first result | 712/745, including 19 losses against production | 745/745, zero losses |
| Complete REST identities at the required rank | 238/260 | 260/260 |
| REST titles first within their published product and API tab | 83/86 | 86/86 |
| Conversational AI quickstart, distinct page rank | 16 unscoped, 12 under the AI filter | First in both |
| Cloud Recording REST API overview | Raw hit 13, distinct page 3 | First raw hit |
| English website with its SDK source | 341/341 | 341/341 |

Previously, Algolia could give a reference in a guide, a breadcrumb or a URL slug the same weight as a declared name. It also split hyphenated operation IDs into words. The candidate derives searchable names from current titles, English navigation and OpenAPI. The native rule recognizes a complete name, ranks its owning page and groups records by that page's ID. An unscoped search for `update-agent` now returns that operation before `agent-update`.

A strict filter on the published name removed all Marketplace results for “Pricing”. The candidate changes ranking and allows these scoped body matches. The Marketplace quickstart, which explains how to choose a pricing plan, ranked first. The bare “voice agent” query returned the product overview first and the quickstart third in the raw results.

The native Search API independently passed the same 745 title and 346 REST checks. The isolated index matched all 47,939 exported records field by field. These cover 1,037 published destinations and retain the previous 47,719 object IDs. A read-only spot check of the production document tool still found the Conversational AI quickstart at distinct page 13 without a filter and outside the first 20 with the AI filter.

The separate unchanged-question monitor completed 102 calls. It found the accepted page in the first three for 2/64 general questions and 8/8 original incident wordings. All 30 unrelated controls returned zero hits. The website replay used the candidate documents and the live read-only SDK source. The isolated document MCP does not expose the SDK tools.

The daily public monitor rotates through 30 groups of published titles. The publication gate compares the full title catalog before promotion. Reproduce the complete hosted run with [the English search replay command](../../search-algolia.md).

## December 9 pre-fix release review

Original full-question relevance is a monitoring metric. The candidate publisher checks product and operation keywords, previously passing searches, exact REST identities, title regressions and the English website. The daily document monitor retains all original wordings, scores their ranks and uploads its report before discovering any SDK tools.

| Isolated English Public MCP replay | Result |
| --- | --- |
| Original questions | 2/64 accepted pages in the top three |
| Original wording of reported product tasks | 8/8 passed |
| Unrelated controls | 30/30 returned zero hits |
| Full-question monitor exit | 0 across 102 calls, with zero request errors |
| Document contract replay | 442 calls, zero request errors, 27 unmet explicit requirements and one baseline regression |
| Exact REST definitions | 238/260 reached the required rank |
| REST titles under the published product and API tab | 83/86 ranked first |

The 27 unmet requirements comprise 22 exact REST lookups, three scoped REST titles and two searches for the Conversational AI quickstart. The quickstart ranked 16th without a product filter and 12th with the AI filter. “Interrupt the agent” ranked fourth inside its product. “Retrieve an agent” and “Update an agent” ranked second. “Cloud recording REST API” returned its expected page at raw hit 13, third after deduplicating pages. Its historical baseline requires a raw top-three hit. The Web screen-sharing lookup returned the documented Web variant first and passes the corrected platform expectation.

A separate read-only comparison sent all 745 published guide and FAQ titles to the production index and the managed candidate. Production returned an accepted first result for 629 titles and the candidate for 712. The candidate gained 102 and lost 19. The release contract protects each previously correct title. For example, “Acquire a builder token” now points to an integration guide. This comparison supersedes the earlier count of 16 losses below.

The independent test MCP exposes only the English document index. The previously measured SDK figures below describe the production tools. The general SDK figure counts matches to the bounded DITA and AppleDoc catalog. A reference in a different template needs a separate destination and anchor check.

## December 9 comparison on the existing plan

The same 94 questions went to the isolated English Algolia Public MCP. The test scored the first three distinct destination URLs in Algolia's response order. Each unrelated question had to return zero hits. All requests completed.

| Inputs prepared for one hosted call | Earlier blind tasks | Independent tasks | Developer tasks | Held-out tasks | Unrelated questions returning zero hits |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original alone | 1/16 | 1/12 | 0/20 | 0/16 | 30/30 |
| Original plus short phrases | 8/16 | 8/12 | 10/20 | 11/16 | 30/30 |
| Original plus directory titles | 9/16 | 8/12 | 17/20 | 15/16 | 30/30 |
| Original plus directory titles with a confirmed product filter | 9/16 | 8/12 | 18/20 | 16/16 | 30/30 |
| Original plus titles and short phrases when a title fits | 10/16 | 8/12 | 17/20 | 15/16 | 30/30 |

Claude prepared the short phrases from the question text alone. In the directory test, it selected a product section and then up to two titles from that section. It could see published titles, paths and platform labels. The prompts contained no expected answers or prior search results. The test sent the original alone when no title fit. The selector supplied zero titles for all 30 unrelated questions. This client decision contributes to the negative-control score. In the product-filter run, Claude selected a facet from the tool's published values only if the question and page location supported it. The filter applied only to that title variation. The scores measure hosted retrieval with those inputs. Client adoption of the instructions is a separate measurement.

We saved the directory instruction as the test index description and confirmed it in the hosted tool catalog. A separate Claude Code run used the same four answerable questions and two unrelated questions before and after this change. Both runs produced the four accepted citations and two empty answers. The client included the original wording in zero of six sessions before and five of six after. None of the six sessions opened the directory in either run. For a third run we placed the same workflow in the test project's `CLAUDE.md`. Claude sent the original in all six sessions, read the product directory for all four answerable questions, returned the four accepted citations and rejected both unrelated questions. These six sessions show whether the client followed the instructions. They establish no improvement in final answer accuracy. A repeat of all 94 single-query calls after the description change returned the original baseline.

For example, the speech recognition question asks how to recognize product names and domain-specific terms. The directory supplied “Improve ASR accuracy with keywords”. With that title as a second query, the accepted guide ranked second. In contrast, a question about RTC snapshots selected a similarly titled Cloud Recording guide and missed the requested destination. Product selection still matters when titles overlap.

A separate test added temporary records for 415 English pages. Each record contained text surrounding links to the page in other published guides. The unchanged questions produced the same first five distinct destinations for every request. The temporary records were removed. The tests used strict matching and the existing plan. The original-question replay remains available for relevance monitoring. See the [test tool description](../../search-algolia.md#english-document-tool-description) and the [published directory](https://docs.agora.io/llms.txt).

## December 9 follow-up on original questions

The isolated Algolia Public MCP searched 47,719 English records. Each request sent one unchanged question. An accepted destination had to appear in the first three distinct pages. Each unrelated question had to return zero hits.

| Algolia Public MCP setting | Earlier tasks | Held-out tasks | Unrelated questions returning zero hits |
| --- | ---: | ---: | ---: |
| Existing configuration | 2/48 | 0/16 | 30/30 |
| Set `removeWordsIfNoResults` to `allOptional` in the MCP's AI search settings | 25/48 | 7/16 | 2/30 |
| Remove trailing words on zero hits (`lastWords`) | 6/48 | 0/16 | 23/30 |
| Relax matching only when the query contains a published product name | 14/48 | 6/16 | 29/30 |

All four replays completed 94 requests. The index records were identical between runs. Algolia accepted the setting on the existing test MCP. Relaxing all remaining words recovers relevant pages and also returns documentation for most unrelated tasks. This setting fails the release checks.

The product rule used the native `{facet:declared_product_names}` condition and the published navigation names. One unrelated question about Zoom cloud recording matched the shared name and returned an Agora Classroom REST operation. Product names alone cannot establish which vendor owns the requested feature. A separate direct Search API control made common corpus words optional while retaining distinctive terms. It reached 23/64 correct destinations and rejected 26/30 unrelated questions. This direct control did not qualify for a release.

The temporary MCP settings and product rule were removed after testing. The prototype-only searchable URL attribute was also removed from the isolated index. A final replay through the managed MCP completed all 94 calls at the original baseline, with 62 relevance failures and zero transport errors. Reproduce this comparison with the [original-question replay](../../search-algolia.md#replaying-original-questions-on-a-test-mcp).

Keep strict matching for the current release. A managed semantic candidate would need to retrieve an answer passage when the query and documentation use different words. It would also need to reject questions about other providers that use the same terminology. Verify both properties on a test index with an active model before changing a production MCP setting. The keyword experiments did not test an active semantic model.

The hosted monitor retains the 16 held-out tasks and eight additional unrelated queries in its original-question fixture. The production publisher and English site use their existing retrieval paths. Algolia documents the separate [Public MCP configuration](https://changelog.algolia.com/date/2026/7) and [word-removal behavior](https://www.algolia.com/doc/api-reference/api-parameters/removeWordsIfNoResults).

## Public MCP, separate SDK tools and independent questions

The public English MCP completed 521 unchanged requests across its document, general SDK reference and Swift reference tools. All requests returned complete responses. The isolated managed document index completed the same 470 document checks. The public service exposes its production document index and cannot select the candidate through a query parameter.

| Measurement | Public MCP, original query | Managed document candidate |
| --- | ---: | ---: |
| Earlier scored questions | 33/104 | 50/104 |
| Reported incident requirements | 0/9 | 9/9 |
| Original full questions, accepted destination in the first three | 0/16 | 0/16 |
| Independent full questions, same criterion | 1/12 | 1/12 |
| Unrelated questions returning no hits | 9/10 | 10/10 |
| Exact REST definitions at the required rank | 234/260 | 238/260 |
| REST title first under the site’s product and API tab | 0/86 | 83/86 |
| General SDK sample, first URL in the published declaration catalog | 4/33 | — |
| RTC iOS/macOS 4.x sample, first URL and filters match DocC | 18/18 | — |

The earlier incident and original full-question sets overlap the 104 scored questions. The independent author selected 12 tasks and four unrelated questions before the first replay. Ranking reads the query, publication and requested filters. The acceptance URLs stay in the scorer. The rows measure sample coverage, not traffic impact.

### Why a known operation disappears when a product is selected

The site identifies Cloud Recording as `cloud-recording`. The current public MCP returns the REST definition for “Acquire a resource ID” with `product=cloud-recording-rest` and `tab=api-reference`. The product-only query returns Cloud Recording guides. The API tab alone returns the expected operation. Applying both the site product and the API tab returns zero hits.

The same product-and-tab test returned zero hits for all 86 published operation titles on the public MCP. The managed candidate returned every definition within four distinct results. Eighty-three ranked first. The other three ranked second, second and fourth. The publisher assigns references the site’s navigation product. The monitor now takes its expected product directly from navigation and its expected tab from the published route. It checks every operation before promotion and through the public endpoint.

### Which SDK tool owns the result

The general crawler exposes type and language filters. The Swift tool exposes platform, version and symbol kind. For `qualityAdaptIndication`, an unscoped crawler request returns a Cocos 2d-x field. The iOS 4.x Swift request returns the [published property](https://api-ref.agora.io/en/video-sdk/ios/4.x/documentation/agorartckit/agorartclocalvideostats/qualityadaptindication) first. The macOS check also opens the property. The English MCP guide now explains how to choose the tool based on the requested scope.

For `CLIENT_ROLE_TYPE`, the crawler's first hit is the Server Gateway field `clientRoleType`. For `AUDIO_SCENARIO_CHATROOM` and `AES_128_GCM2`, the first hits are enum containers. A mention or container cannot establish that the requested declaration is available at that URL. The general crawler's 4/33 measures exact destinations in the DITA and AppleDoc snapshot. Other SDK templates contain valid declarations outside that snapshot.

The scheduled monitor generates reference cases from the declaration catalog and the two published DocC navigators. It preserves anchor and text-fragment identity, distinguishes percent-encoding of the same DocC path segment, verifies returned scope, and fails on an unavailable tool, incomplete response or missing required definition. PR checks use local fixtures. The full public replay runs after publication and daily from the published revision.

### Why the implementations differ

Publishing the correct destination resolves omissions. It cannot guarantee exact-definition precedence or answer an entire question whose wording differs from a published guide. The website can consult the source declaration catalog directly. The managed MCP ranks records on its configured indexes. Publishing website lookup code alone cannot change that result order.

The Web Chat group page lacked the group extension parameter. The Web SDK declares `modifyGroup({ groupId, ext })` and serializes the string into the request. The English example now shows how to send it. [Published Agora Chat 1.4.0 declaration](https://unpkg.com/agora-chat@1.4.0/group/group.d.ts).

### Release decision

Keep the draft blocked. A release needs exact identities to resolve to published definitions, with scope applied before ranking. Full questions need passages that answer the requested task and should return no answer for unrelated products. An improvement must preserve previously correct titles and incident queries at the same time. The current managed candidate loses 16 previously correct titles and misses the required rank on 22 REST checks.

The affected scope is English. The website passed 341/341 on the isolated managed index. A direct field-by-field read of the candidate matched 47,707 of 47,719 release records. Twelve still carry the earlier guide text for Agora MCP and Web Chat groups. The earlier publication comparison below predates those two documentation edits. The tests and public probes made no change to production routing, subscriptions or shared indexes.

## Release candidate after the publication coverage fix

The English website passes all 341 checks on the managed candidate. The public MCP still reads the production index. Its 368 requests completed without transport errors. The public tool list has no document-search tool for the candidate index. We replayed identical original queries directly on that managed index to measure the candidate separately.

| Check | Public English MCP | Managed candidate index |
| --- | ---: | ---: |
| Exact REST definition at the required rank | 234/260 | 238/260 |
| Earlier scored questions | 33/104 | 50/104 |
| Previously reported incident requirements | 0/9 | 9/9 |
| New natural-language questions with an accepted answer in the top three | 0/16 | 0/16 |
| Unrelated questions returning no results | 5/6 | 6/6 |

The incident, natural-language and unrelated sets are subsets of the 104 scored questions. Four additional questions are observations. The website checks contain 81 regressions and 260 catalog-generated exact lookups. The native MCP and the website run different retrieval code.

### What changed in the publication

The previous export admitted a guide only when it had breadcrumbs or a published FAQ entry. This left some current Console guides without a searchable destination. The static global site has 1,111 canonical English pages. Publication metadata explicitly excludes 49 from navigation search. Another 22 belong to unlisted preview content. Three URLs redirect browsers to a selected edition. The current release therefore expects 1,037 destination pages. “Members & Roles” and “Usage Analytics” now each have their own summary. All 1,037 have a summary and the export has no unexpected page. The previous export had 933 summaries. The release now records the exclusions and fails on missing or unexpected pages before any remote write.

On the isolated managed index, all 47,719 release objects matched every exported field. The index also had 3,286 previously used test IDs containing only an ID and a tag. Each was verified individually. All candidate queries in this section ran without a tag filter. The formal release workflow builds a fresh temporary index and requires an exact total count.

The standalone audit and release publisher rebuild in an isolated directory. The website REST lookup and the index use the same publication filter. The offline English workflow also compares exported summaries with the built site.

Only the page summary gains the operation ID and the complete HTTP method and path from OpenAPI. These use the existing searchable labels alongside guide titles. All 22 remaining exact misses returned the expected definition within the first 20 hits, below its required rank. An edition selector formerly displaced the quickstart for “voice agent”. Excluding selectors from the eligible population restored the quickstart to the first three website results.

### Remaining release blockers

The two native indexes were compared on the same 745 distinct published guide and FAQ titles. Production returned an accepted first destination for 619. The candidate returned one for 712. The candidate gained 109 and lost 16 previously correct titles. The title gate checks each loss individually. The 16 queries are listed in the earlier paired comparison below.

On the candidate, 14 of the 16 natural-language questions returned no hits and two returned other destinations. On the public MCP all 16 returned no hits. Passing the unaltered question plus additional high-information search terms through the real MCP improved this to 1/16, with 5/6 unrelated queries correctly rejected. Making selected words optional on the candidate improved natural-language retrieval to 2/16, but reduced incident acceptance to 8/9 and unrelated rejection to 5/6. Neither experiment meets the release contract.

The remaining checks require exact-definition precedence and retrieval of relevant passages for full questions, while retaining an empty result for unrelated requests. The public document tool searches its configured production index. Website-side exact lookup cannot change that tool’s ordering. Validate a supported server-side retrieval change on an English candidate before routing public traffic to it. The draft remains blocked on these measurements.

## Earlier candidate with navigation-based coverage

The English website resolves a complete current OpenAPI title, operation ID, or HTTP method and path from its published catalog. Only a complete match qualifies. Product and platform filters apply before results appear. For a shared identity, all applicable definitions precede other results.

| Measurement | Production | Candidate |
| --- | ---: | ---: |
| Public MCP vs. native index, exact OpenAPI checks | 234/260 | 227/260 |
| Public MCP vs. native index, earlier scored questions | 33/104 | 51/104 |
| Reported incident checks | 0/9 | 9/9 |
| Natural-language questions answered in the first three destinations | 0/16 | 0/16 |
| Unrelated questions with no result | 5/6 | 6/6 |
| Native index, exported guide/FAQ titles with an accepted first destination | 620/661 | 630/661 |
| Candidate website client, existing regressions and generated exact lookups | — | 81/81 and 260/260 |

The 260 generated cases cover 86 current operations, 256 distinct unscoped queries and four product-filtered queries. The public MCP completed all 368 original and generated requests without a transport error. On the candidate native index all 33 exact misses had a valid definition among the first 20 hits, below the required rank. Of the 16 natural-language misses, 14 returned no hits and two returned other pages. The website and MCP use different search paths. The candidate website result does not establish hosted MCP acceptance.

The managed test index also contains 138 tagged outline records from an earlier experiment. The candidate column excludes that tag. All 45,119 release records matched their expected ID and fields. The unfiltered test index returned 227/260 exact checks and 53/104 earlier questions. Production MCP still serves the production index. The static candidate contained the correct canonical link for every operation. Chromium verified the first visible definitions and the clicked destination in nine searches, including both shared paths and all four product filters.

### Source coverage

The English page source contains 1,122 distinct URLs. The search export contains 933 page summaries. All 189 omitted source pages are authored documents. Of these, 180 appear in both the built global sitemap and the production English sitemap. The Console pages “Members & Roles” and “Usage Analytics” both returned HTTP 200 at their published URLs. A mention in another record can still return a hit. It does not give the page its own searchable destination.

The publisher reads off-navigation pages for link labels, then discards a page that has no breadcrumb or declared FAQ entry. The guide-title replay starts with the exported population. Starting that check alone would hide missing pages. The release artifact now also inventories source URLs independently and lists omissions. The inventory includes historical content; search eligibility for that population remains open.

### Rejected ranking changes

An isolated experiment promoted operation identifiers above other searchable attributes. Six more HTTP method/path queries reached the first result. In a separate paired replay of all 661 distinct guide and FAQ titles in the release export, the existing FAQ with the exact title “How can I stop cloud recording?” lost first place to a REST endpoint. We restored the previous index settings and all 86 original summary records. The PR contains no operation-identifier ranking boost.

The release candidate gains 26 first-place guide titles and loses 16 compared with production. Matching accepts any published page with the same normalized title and its platform sections. On the same candidate, retaining English stop words for the original queries restored 15 of those 16 titles. Removing navigation labels from the search request restored none. The one remaining miss was “Go”. The earlier controlled replay also showed that retaining stop words for all queries reduces the incident result from 9/9 to 1/9.

The candidate gate compares each title to production and retains the full paired report, including gains and losses. It also runs the native MCP checks and website checks. Promotion requires every gate to pass.

| Published title that lost its first result | Production first result | Candidate first result |
| --- | --- | --- |
| Acquire a builder token | `/en/api-reference/api-ref/cloud-transcoding/acquire` | `/en/realtime-media/transcoding/build/integration` |
| Classroom and Proctor SDK | `/en/realtime-media/flexible-classroom/build/customize-the-ui-and-plugins/customize-classroom` | `/en/api-reference/api-ref/flexible-classroom/proctor-sdk` |
| Compile and run the sample project | `/en/realtime-media/rtc-server-sdk/build/set-up-your-project/compile-run-sample-project` | `/en/realtime-media/rtc/build/join-and-manage-channels/compile-run-sample-project` |
| Go | `/en/api-reference/api-ref/server-sdk/go` | `/en/api-reference/api-ref/server-sdk/platform/go` |
| Import a number | `/en/ai/studio/deploy/import` | `/en/ai/studio/deploy/sip-trunk` |
| Integrate the SDK | `/en/realtime-media/rtc-server-sdk/quickstart` | `/en/realtime-media/rtc/build/join-and-manage-channels/compile-run-sample-project/windows` |
| Log in from multiple devices | `/en/realtime-media/im/build/moderate-and-manage-client-behavior/multiple-device-login` | `/en/realtime-media/im/build/build-core-messaging/messages/message-receipts/android` |
| Publish your agent | `/en/ai/studio/deploy/deploy-agent` | `/en/ai/studio/deploy/import` |
| Query the task status | `/en/api-reference/api-ref/speech-to-text/query` | `/en/realtime-media/transcoding/rest-quickstart` |
| Route inbound calls to an agent | `/en/ai/platform/build/phone-calls/route-inbound-calls` | `/en/ai/studio` |
| Set the video profile | `/en/realtime-media/cloud-recording/build/customize-the-recording/recording-video-profile` | `/en/api-reference/faq/integration/return_404` |
| Set up a campaign | `/en/ai/studio/deploy/campaign` | `/en/ai/studio/deploy/deploy-agent` |
| Use a string user ID | `/en/realtime-media/rtc-server-sdk/build/build-core-media-features/stringuid` | `/en/api-reference/faq/integration/string_uid` |
| What should I do if a class recording fails? | `/en/api-reference/faq/integration/class_recording_fails` | `/en/api-reference/faq/integration/recording_fails` |
| Why are there no recorded files in the cloud storage? | `/en/api-reference/faq/integration/fail_to_upload` | `/en/api-reference/api-ref/speech-to-text/join` |
| Why can't I get the device ID on Chrome 81? | `/en/api-reference/faq/integration/empty_deviceId` | `/en/api-reference/faq/product/browser_support` |

## Follow-up on the frozen questions

The public English MCP still passes 33 of 104 scored questions. All 108 requests completed, including the four observation-only questions. The nine incident requirements and 16 natural-language questions still fail on production. All 16 reviewed English destination URLs returned HTTP 200.

| Measurement | Scored questions | Incident requirements | Natural-language top three | Off-topic queries rejected | English website |
| --- | ---: | ---: | ---: | ---: | ---: |
| Published English MCP, original queries | 33/104 | 0/9 | 0/16 | 5/6 | — |
| Isolated index, canonical navigation labels | 47/104 | 9/9 | 0/16 | 6/6 | 81/81 |
| Isolated index, final PR export | 51/104 | 9/9 | 0/16 | 6/6 | 81/81 |

The navigation-label candidate used 42,197 records from 933 pages on the PR branch. The hosted index returned each expected object with identical field values. The page title, immediate navigation label and leaf route moved both “start and stop an agent” and “signaling quickstart” to first place. Three earlier exact-URL checks still fail in this snapshot. The Web screen sharing question returns the published Web variant. Two unscoped questions return a platform variant of the expected document.

### Why natural-language requests fail

Important words in user questions can be absent from every passage of the expected page. For example, the transcript guide does not use “captions”. The screenshot upload guide does not use “snapshots” or “moderation”. Making all words optional brought eight of the 16 expected pages into the first three results on the earlier hosted candidate. It also returned documents for four of six unrelated questions. A second hosted experiment using combined page vocabulary passed only 79 of the 81 website checks. Both experiments were excluded from the release changes.

Two controls used the same questions without changing their reviewed destination. A separate assistant received the question text alone and supplied up to two shorter phrases per question. The published Agora MCP returned the expected destination in the first three for 3/16.

### Current draft and release conditions

The exporter qualifies a title with a product name only when the product overview declares the name and an authored link uses it to point to that exact page. When the same heading and passage appear verbatim on several platforms of the same page, it also emits a parent-page result. All 933 page summaries received navigation and route labels in the verified snapshot. The subsequent export changes 28 of those summaries. The RTC Quickstart gains “video calling” from an explicit link to that page. The English stemmer makes the base form “video call” searchable. The original platform records retain their links and facets. English website requests exclude the additional parent records so that snippets and section links keep their platform context. The hosted index contains all 45,119 records from the final export at `4df1c9152`, including 2,922 shared passages. Each record matched the exported fields by object ID. The hosted index settings matched the candidate configuration.

The final replay ran all 108 questions against both the isolated index and the public MCP. Both runs completed without request errors. “Video call quickstart” and “mute remote audio” now return the expected platform-neutral guide first on the candidate. “Start and stop an agent” and “signaling quickstart” also rank first. H18 is the only regression against a previously passing exact-URL check. It asks about Web screen sharing. The candidate ranks the published Web guide first, while the fixture requires its parent URL. All 16 frozen natural-language questions still miss the top three. The separate English website replay passed 81/81 on this export. The publishing check against this same index returned exactly 17 failures, H18 and B01 through B16.

The publisher and the production monitor now require every previously blind natural-language question to pass. Transport errors and relevance failures have separate report fields. The original questions, filters, expected URLs and rank limits are unchanged. Keep the PR in draft until its exact export passes the candidate checks and website replay. The public MCP reads the published index. After a reviewed release, replay the same 108 questions there to verify the deployment.

The 185 focused English search checks and type checking pass. The full suite passed 7,437 tests, skipped 48 and retained seven failures observed on the unchanged base.

### Managed retrieval trial

Evaluate hybrid keyword and semantic retrieval on the isolated English documents index. Keep the original question, the strict product and platform filters, and the SDK lookup path. Use the same grade for every implementation. The trial requires all nine incident checks, all 16 natural-language questions, the historical regression checks, and the 81 English website checks. The managed engine needs its own replay before any promotion. A direct index request cannot establish how a newly published version behaves through the public MCP.

## Earlier integrated candidate

For all 108 original questions, the public English MCP and its production Algolia index returned the same first five distinct destinations and acceptance result. We then sent the unchanged questions and filters to an isolated Algolia index containing 42,203 records from 934 English pages. The verification checkout combined #1585 with main through `f28e542e0`. Production received no changes.

### Results of the earlier integrated candidate

| Check | Published MCP | Hosted candidate index |
| --- | ---: | ---: |
| holdout-clear | 6/20 | 5/20 |
| incident-or-vendor | 0/2 | 2/2 |
| vendor-short | 1/1 | 1/1 |
| old12 | 0/12 | 0/12 |
| old36 | 20/36 | 21/36 |
| negative | 5/6 | 6/6 |
| paraphrase | 1/5 | 3/5 |
| vendor | 0/2 | 2/2 |
| product-filter | 0/1 | 1/1 |
| fresh-blind | 0/16 | 0/16 |
| vendor-role | 0/3 | 3/3 |

Of 104 scored questions, production passed 33 and the candidate passed 44. Four ambiguous questions were recorded separately. Neither path returned transport errors. All nine incident requirements passed on the candidate. English website search passed its separate 81 checks against the same candidate. These numbers measure the test set.

Quickstart ranked first both with and without the AI filter. The named Dify question returned Dify first. Deepgram and Google each returned the correct transcription or synthesis guide first. Separate probes substituted Microsoft and Sarvam into both roles and returned the corresponding guides first.

### Mechanism

- The published product scope from #1585 makes the Quickstart eligible under the AI filter. Its visible description identifies the app integration covered by the starter.
- The export adds the immediate collection’s authored purpose to its English page summaries. The original page description and section text remain available. A separate searchable title on the canonical record distinguishes a page from sections that repeat its title.
- The index removes English stop words, groups hits by page and disables typo expansion on long body text. The English website explicitly requests its previous stop-word and typo behavior.
- The production publishing job checks the candidate before promotion. The independent production monitor calls the public MCP after publication and daily thereafter.

### Release checks on the earlier integrated candidate

The gate keeps the reviewed URL expectations and raw ranks. Four queries returned a platform-specific URL for the expected document. One explicitly asks for Web. Three generic queries open a particular platform. A separate agent lifecycle question put the expected guide fourth.

| Query | Accepted destination | Candidate outcome |
| --- | --- | --- |
| share browser screen in web video call | `/en/realtime-media/rtc/build/capture-and-render-video/screen-sharing` | `/en/realtime-media/rtc/build/capture-and-render-video/screen-sharing/web` |
| start and stop an agent | `/en/ai/build/start-stop-agent` | Rank 4 |
| signaling quickstart | `/en/realtime-media/rtm/quickstart` | `/en/realtime-media/rtm/quickstart/android` |
| video call quickstart | `/en/realtime-media/rtc/get-started-sdk` | `/en/realtime-media/rtc/get-started-sdk/blueprint` |
| mute remote audio | `/en/realtime-media/rtc/build/control-audio-and-devices/volume-control-and-mute` | `/en/realtime-media/rtc/build/control-audio-and-devices/volume-control-and-mute/windows` |

All 16 previously unseen long questions still miss their expected page. The reviewed questions were frozen before replay. The gate blocks on regressions and incident checks.

## Reproduction

Follow [English MCP relevance replay](../../search-algolia.md#english-mcp-relevance-replay). Both paths request 20 hits using the same question, filters and attributes. The full JSON includes per-query raw ranks and distinct destinations. Only replay through the public MCP after publication verifies the user-facing release.

## Final hosted replay by question

The candidate column uses the final 45,119-record export. The published column uses the public English MCP replay from the same run. A dash means no accepted destination appeared in the first 20 hits. Ranks count distinct destinations. Negative controls and ambiguous questions have separate scoring.

| Case | Published status | Published rank | Candidate status | Candidate rank |
| --- | --- | ---: | --- | ---: |
| H01 | pass | 1 | pass | 1 |
| H02 | miss | – | miss | – |
| H03 | pass | 2 | pass | 1 |
| H04 | miss | – | miss | – |
| H05 | miss | – | miss | – |
| H06 | miss | – | miss | – |
| H07 | miss | – | miss | – |
| H08 | miss | – | miss | – |
| H09 | pass | 1 | pass | 1 |
| H10 | miss | – | miss | – |
| H11 | pass | 1 | pass | 1 |
| H12 | miss | – | miss | – |
| H13 | pass | 1 | pass | 1 |
| H14 | miss | – | miss | – |
| H15 | miss | – | miss | – |
| H16 | miss | – | miss | – |
| H17 | miss | – | miss | – |
| H18 | pass | 3 | miss | – |
| H19 | miss | – | miss | – |
| H20 | miss | – | miss | – |
| H21 | observe | 1 | observe | 2 |
| H22 | observe | – | observe | – |
| H23 | observe | 1 | observe | – |
| H24 | observe | – | observe | – |
| O01 | miss | – | pass | 1 |
| O02 | miss | – | pass | 1 |
| O03 | pass | 1 | pass | 1 |
| O04 | miss | – | miss | – |
| O05 | miss | – | miss | – |
| O06 | miss | – | miss | – |
| O07 | miss | – | miss | – |
| O08 | miss | – | miss | – |
| O09 | miss | – | miss | – |
| O10 | miss | – | miss | – |
| O11 | miss | – | miss | – |
| O12 | miss | – | miss | – |
| O13 | miss | – | miss | – |
| O14 | miss | – | miss | – |
| O15 | miss | – | miss | – |
| O16 | pass | 1 | pass | 1 |
| O17 | pass | 1 | pass | 3 |
| O18 | pass | 1 | pass | 1 |
| O19 | pass | 1 | pass | 1 |
| O20 | miss | – | miss | – |
| O21 | pass | 3 | pass | 3 |
| O22 | pass | 1 | pass | 1 |
| O23 | miss | – | miss | – |
| O24 | miss | – | miss | – |
| O25 | pass | 1 | pass | 1 |
| O26 | miss | – | pass | 2 |
| O27 | pass | 1 | pass | 1 |
| O28 | pass | 1 | pass | 1 |
| O29 | pass | 1 | pass | 1 |
| O30 | pass | 1 | pass | 1 |
| O31 | miss | – | miss | 5 |
| O32 | pass | 1 | pass | 1 |
| O33 | pass | 1 | pass | 1 |
| O34 | pass | 1 | pass | 1 |
| O35 | miss | – | pass | 3 |
| O36 | pass | 1 | pass | 2 |
| O37 | pass | 1 | pass | 1 |
| O38 | miss | – | miss | 18 |
| O39 | miss | – | pass | 1 |
| O40 | miss | – | pass | 1 |
| O41 | pass | 1 | pass | 2 |
| O42 | miss | – | pass | 2 |
| O43 | miss | – | pass | 3 |
| O44 | miss | – | pass | 1 |
| O45 | pass | 2 | pass | 2 |
| O46 | pass | 1 | pass | 1 |
| O47 | pass | 1 | pass | 1 |
| O48 | miss | 9 | miss | 9 |
| O49 | miss | 10 | miss | 10 |
| O50 | miss | – | miss | 14 |
| O51 | miss | – | pass | 3 |
| N1 | pass | – | pass | – |
| N2 | pass | – | pass | – |
| N3 | pass | – | pass | – |
| N4 | pass | – | pass | – |
| N5 | pass | – | pass | – |
| P1 | miss | – | miss | 5 |
| P2 | miss | – | miss | – |
| P3 | miss | – | pass | 2 |
| P4 | miss | – | pass | 1 |
| P5 | pass | 1 | pass | 1 |
| groq | miss | – | pass | 1 |
| deepgram | miss | – | pass | 1 |
| flight | miss | – | pass | – |
| product-ai | miss | – | pass | 1 |
| B01 | miss | – | miss | – |
| B02 | miss | – | miss | – |
| B03 | miss | – | miss | – |
| B04 | miss | – | miss | – |
| B05 | miss | – | miss | – |
| B06 | miss | – | miss | – |
| B07 | miss | – | miss | – |
| B08 | miss | – | miss | – |
| B09 | miss | – | miss | – |
| B10 | miss | – | miss | – |
| B11 | miss | – | miss | – |
| B12 | miss | – | miss | – |
| B13 | miss | – | miss | – |
| B14 | miss | – | miss | – |
| B15 | miss | – | miss | – |
| B16 | miss | – | miss | – |
| deepgram-synthesis | miss | – | pass | 1 |
| google-transcription | miss | – | pass | 1 |
| google-synthesis | miss | – | pass | 1 |
