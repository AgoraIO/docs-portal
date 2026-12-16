import { describe, expect, it } from 'vitest';
import { sdkDownloadPlatforms } from '../components/docs-overview/sdk-downloads-data';
import { expandRtcInstallVersions } from './mdx/remark-rtc-install';
import { getLLMText, getPlatformLLMText, source } from './source.server';

describe('RTC SDK Quickstart', () => {
  const page = source.getPage(
    ['realtime-media', 'rtc', 'get-started-sdk'],
    'en',
  );
  if (!page) throw new Error('Missing English RTC SDK quickstart');

  it('publishes the product name at the existing URL', () => {
    expect(page.url).toBe('/en/realtime-media/rtc/get-started-sdk');
    expect(page.data.title).toBe('RTC SDK Quickstart');
  });

  it('pins Full and Lite in both Gradle syntaxes and CocoaPods', async () => {
    const android = await getPlatformLLMText(page, 'android');
    const ios = await getPlatformLLMText(page, 'ios');
    if (!android || !ios) throw new Error('Missing mobile quickstart export');
    for (const platform of ['android', 'ios']) {
      const sdk = sdkDownloadPlatforms
        .find((p) => p.id === platform)
        ?.core.find((p) => p.id === `video-sdk-${platform}`);
      for (const edition of ['full', 'lite']) {
        const version = sdk?.versions
          .find(
            (v) =>
              v.label.includes('(Latest)') &&
              v.id.endsWith('-lite') === (edition === 'lite'),
          )
          ?.id.split('-')[0];
        expect(version).toMatch(/^\d+\.\d+\.\d+$/);
        if (platform === 'android') {
          const coordinate = `io.agora.rtc:${edition}-sdk:${version}`;
          expect(android).toContain(`implementation '${coordinate}'`);
          expect(android).toContain(`implementation("${coordinate}")`);
          expect(await getLLMText(page)).toContain(coordinate);
        } else {
          const pod =
            edition === 'lite' ? 'AgoraLite_iOS' : 'AgoraRtcEngine_iOS';
          expect(ios.split('\n').map((line) => line.trim())).toContain(
            `pod '${pod}', '${version}'`,
          );
        }
      }
    }
    for (const text of [android, ios])
      expect(text).not.toMatch(/x\.y\.z|4\.5\.0|4\.4\.0|\{\{rtc\./);
  }, 30000);
});

it('rebuilds from the same snippet when individual stable packages change', () => {
  const snippet =
    '{{rtc.android.full}} {{rtc.android.lite}} {{rtc.ios.full}} {{rtc.ios.lite}}';
  const catalog = sdkDownloadPlatforms.map((platform) => ({
    ...platform,
    core: platform.core.map((product) => ({
      ...product,
      versions: [...product.versions],
    })),
  }));
  function add(platform: string, release: string, suffix = '') {
    const product = catalog
      .find((p) => p.id === platform)
      ?.core.find((p) => p.id === `video-sdk-${platform}`);
    product?.versions.push({
      id: `${release}-video-sdk-${platform}${suffix}`,
      label: `Version ${release}`,
    });
  }
  add('android', '9.9.0');
  add('android', '9.10.0');
  add('android', '10.0.0-beta');
  add('android', '9.8.0', '-lite');
  add('ios', '9.7.0');
  add('ios', '9.6.0', '-lite');
  expect(expandRtcInstallVersions(snippet, catalog)).toBe(
    '9.10.0 9.8.0 9.7.0 9.6.0',
  );
  add('ios', '9.12.1', '-lite');
  expect(expandRtcInstallVersions(snippet, catalog)).toBe(
    '9.10.0 9.8.0 9.7.0 9.12.1',
  );
  expect(() => expandRtcInstallVersions(snippet, [])).toThrow(
    'No stable RTC SDK',
  );
});
