import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectPlatformMarkdown } from '../test/platform-markdown';

const quickstart = readFileSync(
  'content/docs/en/realtime-media/rtm/quickstart.mdx',
  'utf8',
);

const variants = [
  ['macos', 'ChatViewModel', '### Declare the variables you need'],
  ['windows', 'class RtmDemo', '### Include the header file'],
  ['react-native', 'SignalingApp', '### Import Agora modules'],
] as const;

describe('English Signaling quickstart', () => {
  it.each(variants)(
    'exports the %s setup and messaging sample',
    (platform, sample, firstStep) => {
      const markdown = selectPlatformMarkdown(quickstart, platform);
      const implementation = markdown.split('## Implement Signaling')[1];
      const [steps, testAndReference] =
        implementation.split('## Test Signaling');
      expect(steps).toContain(sample);
      expect(steps.match(/^### .+$/gm)).toEqual([
        firstStep,
        '### Initialize the Signaling engine',
        platform === 'react-native'
          ? '### Add event listeners'
          : '### Add an event listener',
        '### Log in to Signaling',
        platform === 'react-native'
          ? '### Publish a message'
          : '### Send a message',
        '### Subscribe and unsubscribe',
        '### Log out of Signaling',
      ]);
      expect(testAndReference).toContain('### Token authentication');
      expect(testAndReference).toContain('### API reference');
      expect(markdown).not.toContain('android.permission.INTERNET');
    },
  );
});
