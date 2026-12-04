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
const chinese = readFileSync(
  'content/docs/zh-CN/realtime-media/rtm/build/network-and-private-deployment/network-configuration.mdx',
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
const sourcePlatforms: Partial<Record<PlatformKey, PlatformKey[]>> = {
  web: ['web'],
  android: ['android'],
  ios: ['swift', 'ios'],
  macos: ['swift', 'ios'],
  flutter: ['flutter'],
  windows: ['cpp'],
  'linux-cpp': ['cpp'],
  'linux-java': ['android'],
};

function section(markdown: string, heading: string) {
  return markdown.split(heading)[1]?.split(/\n#{1,3} /)[0] ?? '';
}

function examples(markdown: string) {
  return [...markdown.matchAll(/^```(\w+)[^\n]*\n([\s\S]*?)^```/gm)].map(
    (match) => ({ language: match[1], code: match[2].trim() }),
  );
}

describe('English RTM proxy guidance: CN PR #1590 parity', () => {
  it('keeps unique heading IDs and published Proxy anchors after adding Cloud Proxy', async () => {
    const configure = createDocsMdxOptions('global');
    if (typeof configure !== 'function') {
      throw new Error('Expected the documentation MDX compiler configuration.');
    }
    const result = await compile(english, {
      ...(await configure('bundler')),
      development: false,
    });
    const { headings } = result.data.structuredData as {
      headings: Array<{ id: string; content: string }>;
    };
    const ids = headings.map((heading) => heading.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(headings).toContainEqual({
      id: 'proxy-configuration',
      content: 'Cloud Proxy configuration',
    });
    for (let index = 1; index <= 8; index++) {
      expect(headings).toContainEqual({
        id: `proxy-configuration-${index}`,
        content: 'Proxy configuration',
      });
    }
  }, 60_000);

  it('preserves the ten existing English platform variants', () => {
    expect(
      extractStructuredPlatformKeys(processPlatformMarkdown(english)).sort(),
    ).toEqual([...platforms].sort());
  });

  it.each(platforms)('shows the right proxy guidance for %s', (sdk) => {
    const markdown = selectPlatformMarkdown(english, sdk);
    const cloud = section(markdown, '### Cloud Proxy configuration');
    const proxy = section(markdown, '### Proxy configuration');
    const hasCloudExample =
      Boolean(sourcePlatforms[sdk]) || sdk === 'react-native';
    expect(Boolean(cloud)).toBe(hasCloudExample);
    expect(markdown.includes('cloudProxy: true')).toBe(sdk === 'web');
    expect(markdown.includes('Since v2.3.0')).toBe(sdk === 'web');
    expect(Boolean(proxy)).toBe(sdk !== 'web');
    if (hasCloudExample) expect(cloud).toContain('provided by Agora');
    if (sdk !== 'web') {
      expect(proxy).toContain('you provide');
      expect(proxy).toContain('Web SDK does not support');
    }
    if (sdk === 'unity') {
      expect(markdown).toContain(
        'Unity SDK does not currently support Cloud Proxy',
      );
    }
    if (sdk === 'flutter') expect(cloud).toContain('`agora_rtm` 2.2.6');
  });

  it('uses the supplied React Native SDK 2.3.1 configuration and login example', () => {
    const cloud = section(
      selectPlatformMarkdown(english, 'react-native'),
      '### Cloud Proxy configuration',
    );
    expect(examples(cloud).map((example) => example.language)).toEqual([
      'typescript',
    ]);
    expect(cloud).toContain("from 'agora-react-native-rtm'");
    expect(cloud).toContain(
      'new RtmProxyConfig({ proxyType: RtmProxyType.cloudTcp })',
    );
    expect(cloud).toContain('await client.login({ token });');
    expect(cloud).toContain('`agora-react-native-rtm` 2.3.1');
  });

  it.each(Object.keys(sourcePlatforms) as PlatformKey[])(
    'keeps the product-confirmed CN examples unchanged for %s',
    (sdk) => {
      const cloud = section(
        selectPlatformMarkdown(english, sdk),
        '### Cloud Proxy configuration',
      );
      const actual = examples(cloud);
      const expected = (sourcePlatforms[sdk] ?? []).flatMap((sourceSdk) =>
        examples(
          section(
            selectPlatformMarkdown(chinese, sourceSdk),
            '## Cloud Proxy 设置',
          ),
        ),
      );
      // Linux Java shares the Java API; the Android-only Kotlin variant stays out.
      expect(actual).toEqual(
        sdk === 'linux-java'
          ? expected.filter((example) => example.language === 'java')
          : expected,
      );
    },
  );
});
