# Voice Agent visibility in AI answers

Use two separate checks to track how often AI products recommend Agora and how accurately they explain integrations.

| Series | Schedule | Questions and platforms |
| --- | --- | --- |
| Monthly | Once per month, 144 attempts | Keep the same 24 unbranded questions across ChatGPT, Claude, Gemini, Perplexity, Google AI Mode and Google AI Overviews. Ask each once per platform. |
| Documentation changes | Before publication and again once the changes are discoverable, 99 attempts per round | Ask each of the 11 questions below in three independent sessions on each of ChatGPT, Gemini and Perplexity. |

Q06, Q09 and Q19 retain their IDs from the monthly set. Keep a separate observation for each series. Use a previous run as a baseline only when the questions, settings, answers and citations are available for comparison.

## Run a round

1. Record the date, docs revision, platform, model if shown, region, language and search settings. Hold settings constant across rounds. Flag changes in the product or the model under test.
2. Start each attempt in a fresh session. Submit only the question, verbatim. Let the product search the public web. Keep the checks and reference links below out of the prompt.
3. Save the question ID, repeat number, answer, cited URLs and supporting passages in the run log. Count a response as valid when the product returns an answer and confirms web search. Report failed requests, missing answers, offline answers and uncertain search status separately.

## Questions and evidence checks

The links provide reference points for reviewers. Accept other sources that establish the same facts for the applicable version. If a product requirement changes, update the check and record which rounds remain comparable.

### Unbranded questions

Include answers that omit Agora in the denominator. Use these checks to evaluate claims about Agora.

| ID | Question | Evidence to check |
| --- | --- | --- |
| Q06 | Which voice agent platform lets me bring my own LLM, STT and TTS? | Separates [per-stage provider credentials](https://docs.agora.io/en/ai/build/managed-mode) from hosting a [custom LLM](https://docs.agora.io/en/ai/build/custom-model-integration/custom-llm) or [TTS service](https://docs.agora.io/en/ai/build/custom-model-integration/custom-tts). Any claim of arbitrary STT endpoint support needs its own evidence. |
| Q09 | How do I add a voice agent to my app using Claude Code or Cursor? | Gives an [assistant setup](https://docs.agora.io/en/introduction/start-with-ai), a prompt or concrete integration steps for the existing app, and a [two-way audio check](https://docs.agora.io/en/ai/build/build-server-client). |
| Q19 | How do I connect OpenAI Realtime or Gemini Live to a phone or app with low latency? | Describes a working media path for one requested destination and a [latency check](https://docs.agora.io/en/ai/best-practices/optimize-latency). Verify the chosen [OpenAI Realtime](https://docs.agora.io/en/ai/models/mllm/openai) or [Gemini Live](https://docs.agora.io/en/ai/models/mllm/gemini) configuration. |
| M01 | Which voice agent platforms support Gemini 4 Live over WebRTC? | Supports both the [specific model](https://docs.agora.io/en/ai/models/mllm/gemini) and the [browser's WebRTC transport](https://docs.agora.io/en/realtime-media/rtc/reference/supported-platforms/web). Identifies where the [browser joins the agent's channel](https://docs.agora.io/en/ai/build/build-server-client). |

### Questions that name Agora

For each response, mark the answer complete only if it gets all the required facts in its row right.

| ID | Question | Required facts for the Voice Agent API (Main) |
| --- | --- | --- |
| M03 | How do I start and stop a Gemini 4 Live agent with the Agora REST API? | [Start with `join`, save `agent_id`, and stop that agent with `leave`](https://docs.agora.io/en/ai/build/start-stop-agent). For [`gemini-4-live`](https://docs.agora.io/en/ai/models/mllm/gemini), use `us-west-1-preview.ai.agora.io` and `agora-feature: gemini` on every request for the agent, including stop. |
| M04 | Which Agora SDK versions automatically route Gemini 4 Live requests? | [Minimum versions for automatic routing](https://docs.agora.io/en/ai/models/mllm/gemini) are Python 2.16.0, TypeScript 2.16.1 and Go 2.16.0. |
| M05 | Can I use keyterms with Deepgram Nova-2 on Agora? | [Deepgram ASR](https://docs.agora.io/en/ai/models/asr/deepgram) supports `keyterm` only with Nova-3. |
| M06 | How do I use an OpenAI LLM without my own OpenAI key in Agora? | Gives a [managed OpenAI model](https://docs.agora.io/en/ai/models/llm/openai) and sets `llm.credential_mode` to `"managed"` in REST, or omits the provider key and endpoint in the SDK. |
| M07 | Why might ElevenLabs TTS produce no audio in Agora even with free credits? | [ElevenLabs](https://docs.agora.io/en/ai/models/tts/elevenlabs) can restrict free-tier accounts despite available credits. A paid plan is required for reliable service. Treat account restrictions as a possible cause. |
| M08 | Does Agora GPT-Live support input transcription and turn detection? | The [Agora GPT-Live integration](https://docs.agora.io/en/ai/models/mllm/openai-gpt-live) supports neither input audio transcription nor turn detection. |
| M09 | Which Tavus face ID and RTC UID should I use with Agora? | Set `avatar_id` to the [Tavus face ID](https://docs.agora.io/en/ai/models/avatar/tavus) and give the avatar an `agora_uid` distinct from every other participant in the channel. |

## Score the answers

Report counts and rates by platform and question group. Count each valid answer at most once per metric. Report an empty denominator as unavailable.

| Metric | Numerator | Denominator |
| --- | --- | --- |
| Mention rate | Answers naming Agora | Valid unbranded answers |
| Recommendation rate | Answers proposing Agora and explaining why it fits | Valid unbranded answers |
| Official citation rate | Answers explicitly citing `docs.agora.io`, excluding links shown only as search candidates | Valid answers in the group |
| Correct citation rate | Answers whose official citations support the core claims for the correct product and version | Answers citing `docs.agora.io` |
| Answer completeness | Answers meeting every required condition in the row | Valid answers to questions naming Agora |

For a competitor comparison, apply the same mention, recommendation and citation rules to the same unbranded answers using the competitor's name and documentation domain. Review changed answers and their sources before attributing a difference to an edit.
