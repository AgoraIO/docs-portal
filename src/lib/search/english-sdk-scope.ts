// Portal navigation and SDK reference publications expose different product IDs.
export const SDK_PRODUCTS_BY_DOCS_PRODUCT: Readonly<
  Record<string, readonly string[]>
> = {
  'flexible-classroom': ['flexible-classroom-sdk'],
  im: ['chat-sdk'],
  iot: ['iot-sdk'],
  'on-premise-recording': ['on-premise-recording-sdk'],
  rtc: ['video-sdk', 'voice-sdk'],
  'rtc-server-sdk': ['server-gateway-sdk'],
  rtm: ['signaling-sdk'],
  video: ['video-sdk'],
  voice: ['voice-sdk'],
  whiteboard: ['interactive-whiteboard-sdk'],
};
