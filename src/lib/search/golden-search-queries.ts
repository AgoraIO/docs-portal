export type GoldenSearchCase = {
  query: string;
  expectedKind: 'guide' | 'faq' | 'rest-api' | 'sdk-symbol' | 'empty';
  expectedTitle?: string;
  expectedCanonicalKey?: string;
  publishedSdkSymbol?: {
    kind: 'method' | 'class' | 'field';
    names: string[];
    owners?: string[];
  };
  publishedDestinationKeys?: Record<string, string[]>;
  expectedPathPrefix?: string;
  excludeErrorReference?: boolean;
  expectedNumericText?: string;
  expectedUrl?: string;
  expectedLeadingUrls?: string[];
  product?: string;
  platform?: string;
  firstResult?: boolean;
  previewBlocking?: boolean;
};

const engineOwners = ['RtcEngine', 'IRtcEngine', 'AgoraRtcEngineKit'];

export const GLOBAL_GOLDEN_SEARCH_CASES: readonly GoldenSearchCase[] = [
  {
    query: 'voice agent quickstart',
    expectedKind: 'guide',
    expectedTitle: 'Create an agent and start a session',
    expectedUrl: '/en/ai/get-started/start-stop-agent',
  },
  {
    query: 'build a voice agent',
    expectedKind: 'guide',
    expectedTitle: 'Create an agent and start a session',
    expectedUrl: '/en/ai/get-started/start-stop-agent',
  },
  {
    query: 'start and stop an agent',
    expectedKind: 'guide',
    expectedTitle: 'Create an agent and start a session',
    expectedUrl: '/en/ai/get-started/start-stop-agent',
  },
  {
    query: 'connect your own TTS service',
    expectedKind: 'guide',
    expectedTitle: 'Connect your own TTS service',
    expectedUrl: '/en/ai/v2/build/custom-model-integration/custom-tts',
  },
  ...['cloud recording start', 'start cloud recording'].map((query) => ({
    query,
    previewBlocking: false,
    expectedKind: 'guide' as const,
    expectedTitle: 'Cloud Recording',
    expectedUrl: '/en/realtime-media/cloud-recording',
  })),
  {
    query: 'cloud recording REST API',
    expectedKind: 'guide',
    expectedTitle: 'Cloud Recording Overview',
    expectedUrl: '/en/api-reference/api-ref/cloud-recording',
  },
  {
    query: 'record captions',
    expectedKind: 'guide',
    expectedTitle: 'Record captions',
    expectedUrl:
      '/en/realtime-media/speech-to-text/build/process-transcription-data/record-captions',
  },
  {
    query: 'transcribe audio',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'Speech-to-Text',
    expectedUrl: '/en/realtime-media/speech-to-text',
  },
  {
    query: 'join a channel',
    expectedKind: 'guide',
    expectedTitle: 'Quickstart',
    expectedUrl: '/en/realtime-media/rtc/get-started-sdk',
  },
  {
    query: 'useJoin',
    product: 'rtc',
    platform: 'react-js',
    expectedKind: 'guide',
    expectedTitle: 'Quickstart',
    expectedPathPrefix: '/en/realtime-media/rtc/',
    previewBlocking: false,
  },
  {
    query: 'join multiple channels',
    expectedKind: 'guide',
    expectedTitle: 'Join multiple channels',
    expectedUrl:
      '/en/realtime-media/rtc/build/join-and-manage-channels/join-multiple-channels',
  },
  {
    query: 'network quality',
    expectedKind: 'guide',
    expectedTitle: 'In-call quality monitoring',
    expectedUrl:
      '/en/realtime-media/rtc/build/manage-connection-and-quality/in-call-quality-monitoring',
  },
  {
    query: 'in-call quality monitoring',
    expectedKind: 'guide',
    expectedTitle: 'In-call quality monitoring',
    expectedUrl:
      '/en/realtime-media/rtc/build/manage-connection-and-quality/in-call-quality-monitoring',
  },
  {
    query: 'enable adaptive bitrate',
    expectedKind: 'guide',
    expectedTitle: 'Adaptive bitrate',
    expectedUrl:
      '/en/realtime-media/rtmp-gateway/build/process-media/enable-adaptive-bitrate',
  },
  {
    query: 'stream channels',
    expectedKind: 'guide',
    expectedTitle: 'Stream channels',
    expectedUrl:
      '/en/realtime-media/rtm/build/work-with-channels/stream-channel',
  },
  {
    query: 'signaling quickstart',
    expectedKind: 'guide',
    expectedTitle: 'Quickstart',
    expectedUrl: '/en/realtime-media/rtm/quickstart',
  },
  {
    query: 'send a message',
    expectedKind: 'guide',
    expectedTitle: 'Send and receive messages',
    expectedUrl:
      '/en/realtime-media/im/build/build-core-messaging/messages/send-receive-messages',
  },
  {
    query: 'video call quickstart',
    expectedKind: 'guide',
    expectedTitle: 'Quickstart',
    expectedUrl: '/en/realtime-media/rtc/get-started-sdk',
  },
  {
    query: 'screen sharing',
    expectedKind: 'guide',
    expectedTitle: 'Screen sharing',
    expectedUrl:
      '/en/realtime-media/rtc/build/capture-and-render-video/screen-sharing',
  },
  {
    query: 'mute remote audio',
    expectedKind: 'guide',
    expectedTitle: 'Manage media and devices',
    expectedUrl:
      '/en/realtime-media/rtc/build/control-audio-and-devices/volume-control-and-mute',
  },
  {
    query: 'token authentication',
    expectedKind: 'guide',
    expectedTitle: 'Secure authentication with tokens',
    expectedUrl:
      '/en/realtime-media/im/build/secure-access-and-authentication/authentication',
  },
  {
    query: 'voice agent',
    expectedKind: 'guide',
    expectedTitle: 'Create an agent and start a session',
    expectedUrl: '/en/ai/get-started/start-stop-agent',
  },
  {
    query: 'voice activity detection',
    expectedKind: 'guide',
    expectedTitle: 'Voice Activity Detection',
    expectedUrl:
      '/en/realtime-media/rtc/build/enhance-the-audio-experience/voice-activity-detection',
  },
  {
    query: 'conversational AI',
    previewBlocking: false,
    firstResult: true,
    expectedKind: 'guide',
    expectedTitle: 'Conversational AI Platform REST API overview',
    expectedUrl: '/en/api-reference/api-ref/conversational-ai',
  },
  {
    query: 'cloud recording',
    expectedKind: 'guide',
    expectedTitle: 'Cloud Recording',
    expectedUrl: '/en/realtime-media/cloud-recording',
  },
  {
    query: 'real-time transcription',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'Speech-to-Text',
    expectedUrl: '/en/realtime-media/speech-to-text',
  },
  {
    query: 'speech to text',
    expectedKind: 'guide',
    expectedTitle: 'Speech-to-Text overview',
    expectedUrl: '/en/realtime-media/speech-to-text',
  },
  {
    query: 'video calling',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'RTC overview',
    expectedUrl: '/en/realtime-media/rtc',
  },
  {
    query: 'interactive live streaming',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'RTC overview',
    expectedUrl: '/en/realtime-media/rtc',
  },
  {
    query: 'broadcast streaming',
    previewBlocking: false,
    expectedKind: 'guide',
    expectedTitle: 'RTC overview',
    expectedUrl: '/en/realtime-media/rtc',
  },
  {
    query: 'flexible classroom',
    expectedKind: 'guide',
    expectedTitle: 'Flexible classroom',
    expectedUrl: '/en/realtime-media/flexible-classroom/product-overview',
  },
  {
    query: 'IoT SDK',
    expectedKind: 'guide',
    expectedTitle: 'IoT SDK overview',
    expectedUrl: '/en/realtime-media/iot/product-overview',
  },
  {
    query: 'Agora CLI',
    expectedKind: 'guide',
    expectedTitle: 'Agora CLI',
    expectedUrl: '/en/introduction/agora-cli',
  },
  {
    query: 'CLIENT_ROLE_TYPE',
    product: 'rtc',
    platform: 'windows',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'CLIENT_ROLE_TYPE',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/cpp/4.x/API/enum_clientroletype.html',
    firstResult: true,
    previewBlocking: true,
  },
  {
    query: 'CHANNEL_PROFILE_TYPE',
    product: 'rtc',
    platform: 'windows',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'CHANNEL_PROFILE_TYPE',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/cpp/4.x/API/enum_channelprofiletype.html',
    firstResult: true,
    previewBlocking: true,
  },
  {
    query: 'qualityAdaptIndication',
    product: 'rtc',
    platform: 'ios',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'qualityAdaptIndication',
    expectedCanonicalKey:
      'video-sdk|agorartclocalvideostats|qualityadaptindication|member',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/ios/3.x/Classes/AgoraRtcLocalVideoStats.html#//api/name/qualityAdaptIndication',
    firstResult: true,
    previewBlocking: true,
  },
  {
    query: 'qualityAdaptIndication',
    publishedSdkSymbol: { kind: 'field', names: ['qualityAdaptIndication'] },
    expectedTitle: 'qualityAdaptIndication',
    expectedKind: 'sdk-symbol',
    firstResult: true,
    previewBlocking: true,
  },
  {
    query: 'AgoraRtcEngineKit',
    platform: 'ios',
    expectedTitle: 'AgoraRtcEngineKit',
    expectedKind: 'sdk-symbol',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/ios/4.x/documentation/agorartckit/agorartcenginekit?language=objc#app-main',
    previewBlocking: true,
  },
  {
    query: 'joinChannel',
    publishedSdkSymbol: {
      kind: 'method',
      names: ['joinChannel'],
      owners: engineOwners,
    },
    expectedKind: 'sdk-symbol',
    expectedTitle: 'joinChannel',
    expectedCanonicalKey: 'video-sdk|rtcengine|joinchannel|member',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/blueprint/4.x/API/class_irtcengine.html#ariaid-title78',
  },
  {
    query: 'joinChannel method',
    publishedSdkSymbol: {
      kind: 'method',
      names: ['joinChannel'],
      owners: engineOwners,
    },
    expectedKind: 'sdk-symbol',
    expectedTitle: 'JoinChannel',
    expectedCanonicalKey: 'video-sdk|rtcengine|joinchannel|member',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/blueprint/4.x/API/class_irtcengine.html#ariaid-title78',
    previewBlocking: true,
  },
  {
    query: 'setAudioProfile',
    publishedSdkSymbol: {
      kind: 'method',
      names: ['setAudioProfile'],
      owners: engineOwners,
    },
    expectedKind: 'sdk-symbol',
    expectedTitle: 'setAudioProfile',
    expectedCanonicalKey: 'video-sdk|rtcengine|setaudioprofile|member',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/ios/4.x/documentation/agorartckit/agorartcenginekit/setaudioprofile(_:)?language=objc#app-main',
  },
  {
    query: 'setAudioProfile method',
    publishedSdkSymbol: {
      kind: 'method',
      names: ['setAudioProfile'],
      owners: engineOwners,
    },
    expectedKind: 'sdk-symbol',
    expectedTitle: 'setAudioProfile',
    expectedCanonicalKey: 'video-sdk|rtcengine|setaudioprofile|member',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/ios/4.x/documentation/agorartckit/agorartcenginekit/setaudioprofile(_:)?language=objc#app-main',
    previewBlocking: true,
  },
  {
    query: 'NetworkQuality',
    expectedKind: 'sdk-symbol',
    expectedTitle: 'NetworkQuality',
    expectedCanonicalKey: 'video-sdk|networkquality|interface',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/web/4.x/interfaces/networkquality.html',
  },
  {
    query: 'AudioVolumeInfo',
    publishedSdkSymbol: { kind: 'class', names: ['AudioVolumeInfo'] },
    expectedKind: 'sdk-symbol',
    expectedTitle: 'AudioVolumeInfo',
    expectedCanonicalKey: 'video-sdk|rtcapidatatype|audiovolumeinfo|member',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/flutter/5.x/API/rtc_api_data_type.html#ariaid-title89',
  },
  {
    query: 'RtcEngine',
    publishedSdkSymbol: {
      kind: 'class',
      names: engineOwners,
    },
    expectedKind: 'sdk-symbol',
    expectedCanonicalKey: 'video-sdk|rtcengine|type',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/ios/4.x/documentation/agorartckit/agorartcenginekit?language=objc#app-main',
  },
  {
    query: 'RtcEngine class',
    publishedSdkSymbol: {
      kind: 'class',
      names: engineOwners,
    },
    expectedKind: 'sdk-symbol',
    expectedCanonicalKey: 'video-sdk|rtcengine|type',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/ios/4.x/documentation/agorartckit/agorartcenginekit?language=objc#app-main',
    previewBlocking: true,
  },
  {
    query: 'acquire resource ID',
    expectedKind: 'rest-api',
    expectedTitle: 'Acquire a resource ID',
    expectedUrl: '/en/api-reference/api-ref/cloud-recording/acquire',
  },
  {
    query: 'start cloud recording task',
    expectedKind: 'rest-api',
    expectedTitle: 'Start a cloud recording task',
    expectedUrl: '/en/api-reference/api-ref/cloud-recording/start',
  },
  {
    query: 'query recording status',
    expectedKind: 'rest-api',
    expectedTitle: 'Query status',
    expectedUrl: '/en/api-reference/api-ref/cloud-recording/query',
  },
  {
    query: 'renew token',
    publishedSdkSymbol: {
      kind: 'method',
      names: ['renewToken'],
      owners: engineOwners,
    },
    expectedKind: 'sdk-symbol',
    expectedTitle: 'renewToken',
    expectedCanonicalKey: 'video-sdk|rtcengine|renewtoken|member',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/android/4.x/API/class_irtcengine.html#ariaid-title128',
  },
  {
    query: 'renewToken api',
    publishedSdkSymbol: {
      kind: 'method',
      names: ['renewToken'],
      owners: engineOwners,
    },
    expectedKind: 'sdk-symbol',
    expectedTitle: 'renewToken',
    expectedCanonicalKey: 'video-sdk|rtcengine|renewtoken|member',
    expectedUrl:
      'https://api-ref.agora.io/en/video-sdk/android/4.x/API/class_irtcengine.html#ariaid-title128',
    previewBlocking: true,
  },
  {
    query: 'send streaming message',
    expectedKind: 'empty',
  },
  {
    query: 'error code 110',
    expectedKind: 'guide',
    expectedTitle: 'Error codes',
    expectedUrl: '/en/realtime-media/rtc/reference/error-codes',
  },
  {
    query: 'black screen',
    expectedKind: 'faq',
    expectedTitle: 'black screen',
    expectedUrl: '/en/api-reference/faq/quality/video_blank',
  },
  {
    query: 'Bluetooth iOS',
    expectedKind: 'faq',
    expectedTitle: 'Bluetooth',
    expectedUrl: '/en/api-reference/faq/quality/ios_bluetooth',
  },
  {
    query: 'HTTP basic authentication',
    expectedKind: 'guide',
    expectedTitle: 'RESTful authentication',
    expectedUrl: '/en/api-reference/api-ref/cloud-recording/authentication',
  },
  {
    query: 'billing policy',
    expectedKind: 'guide',
    expectedTitle: 'Billing',
    expectedUrl: '/en/introduction/billing/billing-policies',
  },
  {
    query: 'firewall requirements',
    expectedKind: 'guide',
    expectedTitle: 'Firewall requirements',
    expectedUrl: '/en/introduction/firewall',
  },
  {
    query: 'foo bar baz',
    expectedKind: 'empty',
  },
  {
    query: 'xyznonexistent',
    expectedKind: 'empty',
  },
] as const;
