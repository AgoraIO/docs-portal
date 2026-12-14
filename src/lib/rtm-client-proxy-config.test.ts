import { readFileSync } from 'node:fs';
import { compile } from '@mdx-js/mdx';
import { describe, expect, it } from 'vitest';
import {
  processPlatformMarkdown,
  selectPlatformMarkdown,
} from '../test/platform-markdown';
import { createDocsMdxOptions } from './mdx/docs-preset';
import { extractStructuredPlatformKeys } from './platforms/processed-text';
import type { PlatformKey } from './platforms/registry';

const english = readFileSync(
  'content/docs/en/realtime-media/rtm/build/connect-and-authenticate/client-configuration.mdx',
  'utf8',
);
const platforms: PlatformKey[] = [
  'web',
  'android',
  'ios',
  'macos',
  'flutter',
  'react-native',
  'windows',
  'linux-cpp',
  'linux-java',
  'unity',
];

describe('English RTM client configuration page', () => {
  it('compiles with unique heading IDs', async () => {
    const configure = createDocsMdxOptions('global');
    if (typeof configure !== 'function') {
      throw new Error('Expected the documentation MDX compiler configuration.');
    }
    const result = await compile(english, {
      ...(await configure('bundler')),
      development: false,
    });
    const { headings } = result.data.structuredData as {
      headings: Array<{ id: string }>;
    };
    const ids = headings.map((heading) => heading.id);
    expect(new Set(ids).size).toBe(ids.length);
  }, 60_000);

  it('keeps the ten platform variants', () => {
    expect(
      extractStructuredPlatformKeys(processPlatformMarkdown(english)).sort(),
    ).toEqual([...platforms].sort());
  });

  it.each(platforms)('shows the supported proxy sections for %s', (sdk) => {
    const markdown = selectPlatformMarkdown(english, sdk);
    // Unity does not support Cloud Proxy; Web does not support a custom proxy server.
    expect(markdown.includes('### Cloud Proxy configuration')).toBe(
      sdk !== 'unity',
    );
    expect(markdown.includes('### Custom proxy configuration')).toBe(
      sdk !== 'web',
    );
    if (sdk === 'unity') expect(markdown).not.toMatch(/cloud\s*proxy/i);
  });
});
