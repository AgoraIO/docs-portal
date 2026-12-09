import type { GoldenSearchCase } from './golden-search-queries';

export type DestinationCase = GoldenSearchCase & {
  memberText?: string;
  platformPanel?: string;
};

const reference = 'https://api-ref.agora.io/en/video-sdk/';
const rtc = '/en/realtime-media/rtc';
const methods = ['removeHandler', 'remove Handler', 'removehandler'];
const versions = ['4.7.0', 'v4.7.0'];
const errors = ['109', '-5'];

const cases: DestinationCase[] = [
  {
    query: 'signaling',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'Signaling overview',
    expectedUrl: '/en/realtime-media/rtm',
  },
  {
    query: '-10003',
    product: 'rtm',
    platform: 'web',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'Web',
    expectedUrl: '/en/api-reference/api-ref/signaling/web#error-codes-table',
  },
  {
    query: 'RTM',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'Signaling overview',
    expectedUrl: '/en/realtime-media/rtm',
  },
  {
    query: 'video calling',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'RTC overview',
    expectedUrl: rtc,
  },
  ...methods.map((query) => ({
    query,
    product: 'rtc',
    platform: 'android',
    expectedKind: 'sdk-symbol' as const,
    expectedTitle: 'removeHandler',
    memberText: 'removeHandler',
    expectedUrl:
      reference +
      'android/4.x/API/class_irtcengine.html#api_irtcengine_removehandler',
  })),
  {
    query: 'addVideoWatermark',
    product: 'rtc',
    platform: 'windows',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'addVideoWatermark [1/3]',
    memberText: 'addVideoWatermark [1/3]',
    expectedUrl:
      reference +
      'cpp/4.x/API/class_irtcengine.html#api_irtcengine_addvideowatermark',
  },
  {
    query: 'AUDIO_SCENARIO_CHATROOM',
    product: 'rtc',
    platform: 'cpp',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'AUDIO_SCENARIO_CHATROOM',
    memberText: 'AUDIO_SCENARIO_CHATROOM',
    expectedUrl:
      reference +
      'cpp/4.x/API/enum_audioscenariotype.html#:~:text=AUDIO_SCENARIO_CHATROOM',
  },
  {
    query: 'adaptUpBandwidth',
    product: 'rtc',
    platform: 'flutter',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'adaptUpBandwidth',
    memberText: 'adaptUpBandwidth',
    expectedUrl:
      reference +
      'flutter/6.x/API/enum_qualityadaptindication.html#:~:text=adaptUpBandwidth',
  },
  {
    query: 'AUDIO_SCENARIO_CHATROOM',
    product: 'rtc',
    platform: 'windows',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'AUDIO_SCENARIO_CHATROOM',
    expectedUrl:
      reference +
      'cpp/4.x/API/enum_audioscenariotype.html#:~:text=AUDIO_SCENARIO_CHATROOM',
  },
  {
    query: '109',
    product: 'rtc',
    platform: 'cpp',
    expectedKind: 'guide',
    expectedTitle: 'SDK error codes',
    expectedUrl: rtc + '/reference/error-codes#common-error-codes',
    previewBlocking: false,
  },
  ...versions.map((query) => ({
    previewBlocking: false,
    query,
    product: 'rtc',
    platform: 'web',
    expectedKind: 'guide' as const,
    expectedTitle: 'Release notes',
    expectedUrl: rtc + '/reference/release-notes/web#v470',
    platformPanel: 'web',
  })),
  ...errors.map((query) => ({
    previewBlocking: false,
    query,
    product: 'rtc',
    expectedKind: 'guide' as const,
    expectedTitle: 'SDK error codes',
    expectedUrl: rtc + '/reference/error-codes#common-error-codes',
  })),
];
export const ENGLISH_DESTINATION_CASES = cases.map((test) => ({
  ...test,
  firstResult: true,
  previewBlocking: test.previewBlocking ?? true,
}));

// Bounds on interpretation for ordinary documentation queries. Publishing new prose may change the best
// guide; the contract is that the top result remains a guide and the query survives its product context.
export const ENGLISH_QUERY_PRESERVATION_CASES: GoldenSearchCase[] = [
  { query: '48000', product: 'rtc' },
  { query: '44100', product: 'rtc' },
  { query: '443', product: 'rtm' },
  { query: '8443', product: 'rtm' },
  { query: 'network quality' },
  { query: 'encryption mode' },
].map((entry) => ({
  ...entry,
  ...(entry.product
    ? {
        expectedPathPrefix: `/en/realtime-media/${entry.product}/`,
        excludeErrorReference: true,
        expectedNumericText: entry.query,
      }
    : {}),
  expectedKind: 'guide',
  firstResult: true,
  previewBlocking: true,
}));
