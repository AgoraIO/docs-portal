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
const setupSource = readFileSync(
  'content/docs/zh-CN/realtime-media/rtm/build/rtm-initialization/application-setup.mdx',
  'utf8',
);
const cloudProxySettings: Partial<Record<PlatformKey, string>> = {
  android: 'proxy.setProxyType(RtmProxyType.CLOUD_TCP)',
  ios: 'AgoraRtmProxyTypeCloudTcp',
  web: 'cloudProxy: true',
  harmonyos: 'RtmProxyType.CLOUD_PROXY',
  flutter: 'RtmProxyType.cloudTcp',
  cpp: 'RTM_PROXY_TYPE_CLOUD_TCP',
  swift: 'proxy.proxyType = .cloudTcp',
};

describe('RTM network configuration platform fidelity', () => {
  it('exposes all eight SDK variants through the platform pipeline', () => {
    expect(
      extractStructuredPlatformKeys(processPlatformMarkdown(source)).sort(),
    ).toEqual([...platforms].sort());
  });

  it.each(platforms)(
    'keeps %s proxy services distinct and preserves its firewall rules',
    (sdk) => {
      const markdown = selectPlatformMarkdown(source, sdk);
      const isWeb = sdk === 'web';
      expect(markdown).toContain('声网提供');
      expect(markdown).toContain('客户自行提供');
      expect(markdown).toContain('Unity 暂不支持 Cloud Proxy');
      expect(markdown.includes('## Cloud Proxy 设置')).toBe(sdk !== 'unity');
      expect(markdown.includes('cloudProxy: true')).toBe(isWeb);
      if (cloudProxySettings[sdk]) {
        expect(markdown).toContain('## Cloud Proxy 设置');
        expect(markdown).toContain(cloudProxySettings[sdk]);
      }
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
      expect(
        [
          ...new Set(languages.filter((language) => language !== 'shell')),
        ].sort(),
      ).toEqual(
        (sdk === 'android' ? ['java', 'kotlin'] : [languageBySdk[sdk]]).sort(),
      );
      if (!isWeb && sdk !== 'unity') {
        expect(markdown).toContain(
          `只需在 \`${sdk === 'ios' || sdk === 'swift' ? 'AgoraRtmClientConfig' : 'RtmConfig'}\` 中设置`,
        );
      }
    },
  );
});

describe('RTM application setup network referrals', () => {
  it.each(platforms)(
    'preserves %s applicability and SDK when linking to network settings',
    (sdk) => {
      const markdown = selectPlatformMarkdown(setupSource, sdk);
      const isWeb = sdk === 'web';
      expect(markdown.includes('## Cloud Proxy 设置')).toBe(sdk !== 'unity');
      if (cloudProxySettings[sdk]) {
        expect(markdown).toContain('## Cloud Proxy 设置');
        expect(markdown).toContain(
          `/network-configuration/${sdk}#cloud-proxy-设置`,
        );
      }
      expect(markdown.includes('## Proxy 设置')).toBe(!isWeb);
      const networkPath = `/zh-CN/realtime-media/rtm/build/network-and-private-deployment/network-configuration/${sdk}`;
      expect(markdown).toContain(
        `${networkPath}#${isWeb ? 'cloud-proxy-设置' : 'proxy-设置'}`,
      );
      expect(markdown).toContain(`${networkPath}#防火墙白名单设置`);
      expect(markdown).not.toContain('network-configuration#');
    },
  );
});
