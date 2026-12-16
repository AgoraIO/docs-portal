import { describe, expect, it } from 'vitest';
import {
  getStaticLLMText,
  getStaticPagePlatformKeys,
  getStaticPlatformLLMText,
} from './generate-static-docs-payload.worker.mjs';

describe('English static Markdown fallback', () => {
  it('discovers and exports source platforms when processed MDX is unavailable', async () => {
    const page = {
      path: 'en/realtime-media/rtc/voice-quickstart.mdx',
      url: '/en/realtime-media/rtc/voice-quickstart',
      data: {
        title: 'Voice-only quickstart',
        getText: async () => {
          throw new Error('Unavailable');
        },
      },
    };
    const platforms = await getStaticPagePlatformKeys(page);
    expect(platforms).toHaveLength(13);
    expect(platforms).toContain('javascript');
    expect(await getStaticLLMText(page)).toContain(
      '(/en/realtime-media/rtc/build/authenticate-users/deploy-token-server.md)',
    );
    const markdown = await getStaticPlatformLLMText(page, 'web');
    expect(markdown).toContain(
      '(/en/realtime-media/rtc/build/optimize-and-operate/app-size-optimization/web.md)',
    );
    expect(markdown).not.toContain('Android Studio');
  }, 30_000);
});

it('keeps the iOS prerequisites and setup interleaved with shared sections on MDX failure', async () => {
  const page = {
    path: 'en/realtime-media/im/get-started-sdk.mdx',
    url: '/en/realtime-media/im/get-started-sdk',
    data: {
      title: 'SDK quickstart',
      getText: async () => {
        throw new Error('Simulated MDX failure');
      },
    },
  };
  expect(await getStaticPagePlatformKeys(page)).toContain('ios');
  const markdown = await getStaticPlatformLLMText(page, 'ios');
  const sections = [
    '## Prerequisites',
    'Xcode 13.0',
    '## Project setup',
    'Enable automatic signing',
    '## Implement peer-to-peer messaging',
    '### Create the UI',
    '### Next steps',
  ];
  let last = -1;
  for (const text of sections) {
    const next = markdown?.indexOf(text) ?? -1;
    expect(next, text).toBeGreaterThan(last);
    last = next;
  }
  expect(markdown).not.toContain('Android Studio');
  expect(markdown).not.toContain('PlatformStructured');
}, 30_000);
