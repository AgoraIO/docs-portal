import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const examples = [
  'content/docs/en/realtime-media/rtc/get-started-sdk.mdx',
  'content/docs/en/realtime-media/rtc/voice-quickstart.mdx',
  'content/docs/zh-CN/realtime-media/rtc/get-started/quick-start.mdx',
  'content/docs/zh-CN/realtime-media/rtc/get-started/quick-start-expo.mdx',
  'content/docs/zh-CN/realtime-media/rtc/build/audio/audio-quick-start.mdx',
];

describe.each(examples)('%s React Native offline examples', (path) => {
  const document = readFileSync(path, 'utf8');
  const callbacks = [
    ...document.matchAll(
      /onUserOffline: \(_connection: RtcConnection, uid: number\) => \{([\s\S]*?)\n\s*\},/g,
    ),
  ];

  it('provides a callback in both the complete and step-by-step examples', () => {
    expect(callbacks).toHaveLength(2);
  });

  it.each(callbacks.map((match, index) => [index, match[1]] as const))(
    'callback %s preserves another displayed user and clears the departing one',
    (_index, source) => {
      let currentUid = 42;
      const callback = new Function(
        'uid',
        'setMessage',
        'showMessage',
        'setRemoteUid',
        source,
      );
      const leave = (uid: number) =>
        callback(
          uid,
          () => {},
          () => {},
          (next: number | ((current: number) => number)) => {
            currentUid = typeof next === 'function' ? next(currentUid) : next;
          },
        );
      leave(7);
      expect(currentUid).toBe(42);
      leave(42);
      expect(currentUid).toBe(0);
      leave(42);
      expect(currentUid).toBe(0);
      leave(7);
      expect(currentUid).toBe(0);
    },
  );
});
