import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectPlatformMarkdown } from '../test/platform-markdown';

const quickstart = readFileSync(
  'content/docs/en/realtime-media/rtm/quickstart.mdx',
  'utf8',
);

const variants = [
  ['macos', 'AgoraRtmClientKit'],
  ['windows', 'agora_rtm_sdk.dll.lib'],
  ['react-native', 'agora-react-native-rtm'],
] as const;

describe('English Signaling quickstart', () => {
  it.each(variants)(
    'exports the %s setup and messaging sample',
    (platform, sdk) => {
      const markdown = selectPlatformMarkdown(quickstart, platform);
      expect(markdown).toContain(sdk);
      expect(markdown).toContain('## Test Signaling');
      expect(markdown).toContain('### Initialize the Signaling engine');
      expect(markdown).toMatch(/### Add (?:an event listener|event listeners)/);
      expect(markdown).toContain('### Publish a message');
      expect(markdown).toContain('### Unsubscribe and log out');
      expect(markdown).not.toContain('android.permission.INTERNET');
    },
  );
});
