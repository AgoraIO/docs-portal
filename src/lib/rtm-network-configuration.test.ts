import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  processPlatformMarkdown,
  selectPlatformMarkdown,
} from '../test/platform-markdown';
import { extractStructuredPlatformKeys } from './platforms/processed-text';
import type { PlatformKey } from './platforms/registry';

const source = readFileSync(
  'content/docs/zh-CN/realtime-media/rtm/build/network-and-private-deployment/network-configuration.mdx',
  'utf8',
);
const platforms: PlatformKey[] = [
  'android',
  'ios',
  'web',
  'harmonyos',
  'unity',
  'flutter',
  'cpp',
  'swift',
];

describe('RTM network configuration platform fidelity', () => {
  it('exposes all eight SDK variants through the platform pipeline', () => {
    expect(
      extractStructuredPlatformKeys(processPlatformMarkdown(source)).sort(),
    ).toEqual([...platforms].sort());
  });

  it.each(platforms)(
    'keeps %s network settings in their legacy scope',
    (sdk) => {
      const markdown = selectPlatformMarkdown(source, sdk);
      const isWeb = sdk === 'web';
      expect(markdown.includes('## Cloud Proxy 设置')).toBe(isWeb);
      expect(markdown.includes('不再自动回退到 Cloud Proxy')).toBe(isWeb);
      expect(markdown.includes('## Proxy 设置')).toBe(!isWeb);
      expect(markdown.includes('## 连接协议配置')).toBe(
        !isWeb && sdk !== 'unity',
      );
      expect(markdown).not.toContain('config.rtm');

      // Web and native SDKs require different firewall rules for both services.
      expect(markdown.includes('443; 9591; 9593; 27387')).toBe(isWeb);
      expect(markdown.includes('web-1.ap.sd-rtn.com')).toBe(isWeb);
      expect(markdown.includes('3478; 4700 - 5000')).toBe(isWeb);
      expect(markdown.includes('443; 7384; 8443')).toBe(!isWeb);
      expect(markdown.includes('1080; 3000; 8000')).toBe(!isWeb);
      expect(markdown.includes('4001 - 4150')).toBe(!isWeb);

      const languages = [...markdown.matchAll(/^```(\w+)/gm)].map(
        (match) => match[1],
      );
      const languageBySdk: Record<string, string> = {
        android: 'java',
        ios: 'objc',
        web: 'javascript',
        harmonyos: 'typescript',
        unity: 'csharp',
        flutter: 'dart',
        cpp: 'cpp',
        swift: 'swift',
      };
      expect([
        ...new Set(languages.filter((language) => language !== 'shell')),
      ]).toEqual([languageBySdk[sdk]]);
      if (!isWeb && sdk !== 'unity') {
        expect(markdown).toContain(
          `只需在 \`${sdk === 'ios' || sdk === 'swift' ? 'AgoraRtmClientConfig' : 'RtmConfig'}\` 中设置`,
        );
      }
    },
  );
});
