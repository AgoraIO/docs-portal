import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  processPlatformMarkdown,
  selectPlatformMarkdown,
} from '../test/platform-markdown';
import { extractStructuredPlatformKeys } from './platforms/processed-text';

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
  it('matches the tab order in the Signaling supported platforms guide', () => {
    const supported = readFileSync(
      'content/docs/en/realtime-media/rtm/reference/supported-platforms.mdx',
      'utf8',
    );
    expect(
      extractStructuredPlatformKeys(processPlatformMarkdown(quickstart)),
    ).toEqual(
      extractStructuredPlatformKeys(processPlatformMarkdown(supported)),
    );
  });

  it.each(variants)(
    'exports the %s setup and messaging sample',
    (platform, sample, firstStep) => {
      const markdown = selectPlatformMarkdown(quickstart, platform);
      const implementation = markdown.split('## Implement Signaling')[1];
      const [steps, testAndReference] =
        implementation.split('## Test Signaling');
      expect(steps).toContain(sample);
      // The test Markdown serializer escapes explicit heading IDs as \[#id].
      const titles = steps.replace(/ \\\[#[\w-]+\]$/gm, '');
      expect(titles.match(/^### .+$/gm)).toEqual([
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
