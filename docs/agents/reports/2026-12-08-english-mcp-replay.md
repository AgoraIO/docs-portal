# English MCP search verification, December 8, 2026

For all 108 original questions, the public English MCP and its production Algolia index returned the same first five distinct destinations and acceptance result. We then sent the unchanged questions and filters to an isolated Algolia index containing 42,203 records from 934 English pages. The verification checkout combined #1585 with main through `f28e542e0`. Production received no changes.

## Results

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

## Mechanism

- The published product scope from #1585 makes the Quickstart eligible under the AI filter. Its visible description identifies the app integration covered by the starter.
- The export adds the immediate collection’s authored purpose to its English page summaries. The original page description and section text remain available. A separate searchable title on the canonical record distinguishes a page from sections that repeat its title.
- The index removes English stop words, groups hits by page and disables typo expansion on long body text. The English website explicitly requests its previous stop-word and typo behavior.
- The production publishing job checks the candidate before promotion. The independent production monitor calls the public MCP after publication and daily thereafter.

## Open release checks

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

## Per-query results

A dash means no accepted destination appeared in the first 20 hits. Ranks count distinct destinations. Negative controls and ambiguous questions have separate scoring.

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
| O18 | pass | 1 | miss | 4 |
| O19 | pass | 1 | pass | 1 |
| O20 | miss | – | miss | – |
| O21 | pass | 3 | pass | 3 |
| O22 | pass | 1 | pass | 1 |
| O23 | miss | – | miss | – |
| O24 | miss | – | miss | – |
| O25 | pass | 1 | pass | 1 |
| O26 | miss | – | miss | – |
| O27 | pass | 1 | pass | 1 |
| O28 | pass | 1 | pass | 1 |
| O29 | pass | 1 | pass | 1 |
| O30 | pass | 1 | miss | – |
| O31 | miss | – | miss | – |
| O32 | pass | 1 | miss | – |
| O33 | pass | 1 | pass | 1 |
| O34 | pass | 1 | miss | – |
| O35 | miss | – | miss | – |
| O36 | pass | 1 | pass | 2 |
| O37 | pass | 1 | pass | 1 |
| O38 | miss | – | miss | 5 |
| O39 | miss | – | miss | 4 |
| O40 | miss | – | pass | 1 |
| O41 | pass | 1 | pass | 2 |
| O42 | miss | – | pass | 1 |
| O43 | miss | – | pass | 3 |
| O44 | miss | – | pass | 1 |
| O45 | pass | 2 | pass | 2 |
| O46 | pass | 1 | pass | 1 |
| O47 | pass | 1 | pass | 1 |
| O48 | miss | 9 | miss | 9 |
| O49 | miss | 10 | miss | 10 |
| O50 | miss | – | miss | 13 |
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
