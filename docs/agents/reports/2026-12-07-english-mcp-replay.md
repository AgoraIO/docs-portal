# English MCP retrieval experiment, December 7, 2026

The public English MCP ranked Dify first for the general voice-agent question. It returned zero hits for the explicit Dify question. A read-only Algolia candidate returned the official Quickstart and Dify first, respectively.

## Methods

We sent 105 questions to each path. Both used the original query and its explicit filters. The comparator was the real public MCP at `https://mcp.agora.io/`. The candidate used the existing published English Algolia index through its search-only API. The hosted MCP did not run the candidate. Both paths requested up to 20 hits per variation. The candidate made three searches in one Algolia request. Latency, production cost and user impact were not measured.

Each question has its own expected URLs or empty-result requirement. Ordinary positives must reach the first three distinct pages. Incident and provider blockers must rank first. Ambiguous questions are observational. The report records both distinct-page rank and original hit position. The original question set was reused during development. For the fresh set, 16 published pages were sampled across eight sections and Claude wrote one question per page using only its title and summary. The expected paths were frozen before replay. These are authored test questions, not a traffic-weighted sample.

| Group | Hosted MCP | Algolia candidate |
| --- | ---: | ---: |
| Reported incident questions | 0/2 | 2/2 |
| Short queries | 20/36 | 23/36 |
| Previously labeled questions | 6/20 | 14/20 |
| Previously difficult questions | 0/12 | 4/12 |
| Fresh blind questions | 0/16 | 8/16 |
| Off-topic queries returning zero pages | 5/6 | 6/6 |
| Additional named-provider questions | 0/2 | 1/2 |
| Single provider name | 1/1 | 1/1 |
| Paraphrases | 1/5 | 3/5 |
| Required product facet | 0/1 | 0/1 |
| Ambiguous questions (observation only) | 4 observed | 4 observed |

Both runs completed without tool errors. Every previously passing labeled check remained passing. This measures the fixture's acceptance rules. A lower position within an accepted range can still pass; the individual ranks below show those changes.

## Remaining blockers

- The candidate sent the Deepgram transcription question to an RTC app-size FAQ. The published ASR and TTS guides share the title `Deepgram` and use different descriptions. A provider name alone does not resolve the user's requested operation.
- The strict `product=ai` request missed the Quickstart in both paths. An independent lookup on the same hosted index returned the Quickstart with `product=get-started` and `tab=ai`. With the requested product filter, its record is excluded before ranking. The staged metadata change is tracked independently in [PR #1585](https://github.com/AgoraIO/docs-portal/pull/1585).
- The public tool description currently describes the documentation index as speech-to-text API documentation. Changing the description in an isolated Claude client improved some queries, but small wording changes reintroduced either the general integration mistake or a provider role mismatch. This PR does not promote a prompt override.
- Testing a headings-only query made both incident URLs first but reduced the previously labeled cohort from 6/20 to 1/20. Preserving full text matters for questions about specific operations.
- The passing six empty-result checks do not measure the relevance of every lower-ranked result for valid questions. The managed MCP schema cannot express three parameter sets and a merge policy on its existing docs tool. Before rollout, validate the implementation in an actual English MCP request path and repeat the two outstanding blocking checks.

## Per-question results

The stable ID maps to the [query and accepted URLs](../../../scripts/search/fixtures/english-mcp-questions.json). Pairs show original hit position / distinct-page rank. A dash means that the expected page was absent from the returned results. The empty-result and ambiguous cases use status instead.

| ID | Original question | Hosted | Candidate |
| --- | --- | ---: | ---: |
| H01 | run iot sample project audio video streaming | 1 / 1 | 2 / 2 |
| H02 | How do I start a cloud recording, check whether it is still running, and then stop it with plain HTTP requests? | – / – | 11 / 11 |
| H03 | community middleware for cloud recording backend | 2 / 2 | 1 / 1 |
| H04 | I'm writing my backend in Go. How can I kick off a cloud transcoding task without building the REST calls myself? | – / – | 2 / 2 |
| H05 | Where in Agora Console do I turn on Interactive Whiteboard and its server-side features for my project? | – / – | 1 / 1 |
| H06 | What's the fastest way to launch a flexible classroom so my team can try out the features? | – / – | 2 / 2 |
| H07 | cartesia tts config conversational ai | – / – | 2 / 2 |
| H08 | Can I use Speechmatics to transcribe what callers say to my Conversational AI agent, and how do I set it up? | – / – | 10 / 10 |
| H09 | groq as llm for agora agent | 1 / 1 | 1 / 1 |
| H10 | We already have an AWS account. How do we make our Conversational AI agent speak with Polly voices? | – / – | 4 / 4 |
| H11 | cloud recording 401 invalid authentication credentials | 1 / 1 | 2 / 2 |
| H12 | My server gets a 400 Bad Request when it calls the Agora Chat REST API. How do I work out what is wrong? | – / – | 2 / 2 |
| H13 | media gateway 429 too many requests create query delete | 1 / 1 | 2 / 2 |
| H14 | The IoT SDK returns an error code on my device at runtime. Where can I find what it means and how to fix it? | – / – | 5 / 5 |
| H15 | conversational ai rest request failed error reason lookup | – / – | 3 / 3 |
| H16 | on-prem recording java linux setup | – / – | 2 / 2 |
| H17 | How do I install the Server Gateway SDK for Python and run its sample project? | – / – | 2 / 2 |
| H18 | share browser screen in web video call | 3 / 3 | 1 / 1 |
| H19 | I'm building an iOS app and want to use the Whiteboard SDK directly instead of Fastboard. How do I get a basic board working? | – / – | 15 / 15 |
| H20 | linux c++ on-premise recorder separate files per user command line | – / – | 7 / 7 |
| H21 | add agora chat to react native app | observe | observe |
| H22 | How can I record every participant in a channel individually instead of mixing them together? | observe | observe |
| H23 | basic interactive whiteboard app android | observe | observe |
| H24 | What do I need to do to launch a Conversational AI agent session and shut it down when the conversation ends? | observe | observe |
| O01 | Integrate AI with Agora voice agent app | – / – | 1 / 1 |
| O02 | How do I integrate Dify with my voice agent? | – / – | 1 / 1 |
| O03 | Dify | 1 / 1 | 1 / 1 |
| O04 | How do I get my first Agora Signaling app up and running? | – / – | 7 / 7 |
| O05 | How do I get started with real-time speech to text using the REST API? | – / – | 4 / 4 |
| O06 | How do I set up Media Gateway to send my first RTMP stream into an Agora channel? | – / – | 3 / 3 |
| O07 | How do I use Azure OpenAI as the language model for my Agora voice agent? | – / – | – / – |
| O08 | Can I use Deepgram for speech recognition in my Agora voice agent? | – / – | – / – |
| O09 | How do I add FaceUnity face filters to an Agora video call? | – / – | 24 / 24 |
| O10 | How can I save a separate recording for each participant with Cloud Recording? | – / – | 3 / 3 |
| O11 | How can I fetch old messages from an Agora Signaling channel? | – / – | – / – |
| O12 | How can my server receive a webhook when someone sends a message in Agora Chat? | – / – | 1 / 1 |
| O13 | How much does it cost to use Agora Interactive Whiteboard? | – / – | 4 / 4 |
| O14 | Where can I look up error codes returned by the Agora Chat SDK? | – / – | 3 / 3 |
| O15 | What do the HTTP response codes from the Media Gateway REST API mean? | – / – | 15 / 15 |
| O16 | voice agent quickstart | 1 / 1 | 1 / 1 |
| O17 | build a voice agent | 1 / 1 | 1 / 1 |
| O18 | start and stop an agent | 1 / 1 | 1 / 1 |
| O19 | connect your own TTS service | 1 / 1 | 1 / 1 |
| O20 | cloud recording start | – / – | – / – |
| O21 | cloud recording REST API | 3 / 3 | 1 / 1 |
| O22 | record captions | 1 / 1 | 1 / 1 |
| O23 | transcribe audio | – / – | – / – |
| O24 | join a channel | – / – | 15 / 15 |
| O25 | join multiple channels | 1 / 1 | 1 / 1 |
| O26 | network quality | – / – | 2 / 2 |
| O27 | in-call quality monitoring | 1 / 1 | 1 / 1 |
| O28 | enable adaptive bitrate | 1 / 1 | 1 / 1 |
| O29 | stream channels | 1 / 1 | 1 / 1 |
| O30 | signaling quickstart | 1 / 1 | 1 / 1 |
| O31 | send a message | – / – | 24 / 24 |
| O32 | video call quickstart | 1 / 1 | 1 / 1 |
| O33 | screen sharing | 1 / 1 | 1 / 1 |
| O34 | mute remote audio | 1 / 1 | 2 / 2 |
| O35 | token authentication | – / – | 7 / 7 |
| O36 | voice agent | 1 / 1 | 1 / 1 |
| O37 | voice activity detection | 1 / 1 | 1 / 1 |
| O38 | conversational AI | – / – | 4 / 4 |
| O39 | cloud recording | – / – | 4 / 4 |
| O40 | real-time transcription | – / – | – / – |
| O41 | speech to text | 1 / 1 | 1 / 1 |
| O42 | video calling | – / – | – / – |
| O43 | interactive live streaming | – / – | – / – |
| O44 | broadcast streaming | – / – | – / – |
| O45 | flexible classroom | 10 / 2 | 2 / 2 |
| O46 | IoT SDK | 1 / 1 | 1 / 1 |
| O47 | Agora CLI | 1 / 1 | 1 / 1 |
| O48 | error code 110 | 20 / 9 | 5 / 5 |
| O49 | HTTP basic authentication | 16 / 10 | 10 / 10 |
| O50 | billing policy | – / – | 1 / 1 |
| O51 | firewall requirements | – / – | 3 / 3 |
| N1 | How do I renew my Canadian passport? | pass | pass |
| N2 | How do I bake a sourdough loaf in a Dutch oven? | pass | pass |
| N3 | How can I reset the tire pressure warning in a Volkswagen? | pass | pass |
| N4 | Which Saturn moon has methane lakes? | pass | pass |
| N5 | zzqwv9841zx | pass | pass |
| P1 | Add Agora voice agents to my app | – / – | – / – |
| P2 | How do I integrate Cloud Recording into my app? | – / – | – / – |
| P3 | How do I create my first Agora Agent Studio agent? | – / – | 1 / 1 |
| P4 | Where do I configure my Dify API key? | – / – | 1 / 1 |
| P5 | Agora Voice Agent setup guide | 1 / 1 | 1 / 1 |
| groq | How about Groq? | – / – | 1 / 1 |
| deepgram | How do I use Deepgram to transcribe agent audio? | – / – | – / – |
| flight | Can I check in for my flight online? | miss | pass |
| product-ai | Integrate AI with Agora voice agent app | – / – | – / – |
| B01 | How do I make the Agora Conversational AI agent recognize product names and domain-specific terms more accurately in speech recognition? | – / – | 3 / 3 |
| B02 | How can I show real-time captions of what the user and the Agora voice AI agent are saying in my app UI? | – / – | – / – |
| B03 | Can I use my own OpenAI and ElevenLabs API keys with an Agora AI agent instead of the built-in providers? | – / – | 1 / 1 |
| B04 | How do I bring my existing Twilio phone number and SIP trunk into Agora so my AI agent can make and receive phone calls? | – / – | 2 / 2 |
| B05 | What layout options are available for Agora composite cloud recording, like grid or picture-in-picture? | – / – | 6 / 6 |
| B06 | What should I do on my web page to make Agora web page recording capture it reliably without blank or cut-off output? | – / – | 9 / 9 |
| B07 | How was Agora Video Calling billed monthly before the switch to prepaid RTC packages? | – / – | 3 / 3 |
| B08 | How do I capture snapshots from an Agora RTC video stream and automatically upload them to my own S3 bucket for content moderation? | – / – | 3 / 3 |
| B09 | How do I add one-to-one voice and video calls to my web chat app using Agora Chat CallKit? | – / – | – / – |
| B10 | How do I update a chat group's name, description, and custom attributes with the Agora Chat Web SDK? | – / – | – / – |
| B11 | How can I show a multi-page PDF or PPT on the Agora Interactive Whiteboard with one page per scene? | – / – | 3 / 3 |
| B12 | How do I move my old Agora whiteboard projects and tokens over to the new Interactive Whiteboard setup? | – / – | 20 / 20 |
| B13 | How do connection states and reconnection work in the Agora Signaling SDK on macOS? | – / – | – / – |
| B14 | What API changes do I need to make when upgrading my Android app from Agora RTM 1.x to Signaling 2.x? | – / – | – / – |
| B15 | Can Agora Real-Time STT transcribe only certain hosts in a channel instead of everyone? | – / – | 3 / 3 |
| B16 | How do I start Agora real-time speech-to-text transcription directly from the client app? | – / – | 2 / 2 |
