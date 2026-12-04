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
    query: 'RTM',
    expectedIntent: 'unknown',
    expectedKind: 'guide',
    expectedTitle: 'Signaling overview',
    expectedUrl: '/en/realtime-media/rtm',
  },
  {
    query: 'video calling',
    expectedIntent: 'product',
    expectedKind: 'guide',
    expectedTitle: 'RTC overview',
    expectedUrl: rtc,
  },
  ...methods.map((query) => ({
    query,
    product: 'rtc',
    platform: 'android',
    expectedIntent:
      query === 'removeHandler'
        ? ('api-symbol' as const)
        : ('unknown' as const),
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
    expectedIntent: 'api-symbol',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'addVideoWatermark',
    memberText: 'addVideoWatermark [1/3]',
    expectedUrl:
      reference +
      'cpp/4.x/API/class_irtcengine.html#api_irtcengine_addvideowatermark',
  },
  {
    query: 'AUDIO_SCENARIO_CHATROOM',
    product: 'rtc',
    platform: 'cpp',
    expectedIntent: 'api-symbol',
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
    expectedIntent: 'api-symbol',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'adaptUpBandwidth',
    memberText: 'adaptUpBandwidth',
    expectedUrl:
      reference +
      'flutter/6.x/API/enum_qualityadaptindication.html#:~:text=adaptUpBandwidth',
  },
  ...versions.map((query) => ({
    query,
    product: 'rtc',
    platform: 'web',
    expectedIntent: 'unknown' as const,
    expectedKind: 'guide' as const,
    expectedTitle: 'Release notes',
    expectedUrl: rtc + '/reference/release-notes/web#v470',
    platformPanel: 'web',
  })),
  ...errors.map((query) => ({
    query,
    product: 'rtc',
    expectedIntent: 'unknown' as const,
    expectedKind: 'guide' as const,
    expectedTitle: 'SDK error codes',
    expectedUrl: rtc + '/reference/error-codes#common-error-codes',
  })),
];
export const ENGLISH_DESTINATION_CASES = cases.map((test) => ({
  ...test,
  firstResult: true,
  previewBlocking:
    !versions.includes(test.query) && !errors.includes(test.query),
}));
