import { describe, expect, it } from 'vitest';
import {
  getCnSearchProductGroups,
  resolveCnSearchProduct,
} from './cn-product-labels';
import {
  getCnSearchHitLabels,
  getCnSearchPlatformLabel,
  getCnSearchPlatforms,
} from './cn-search-context';

describe('legacy-compatible Chinese search options', () => {
  it('offers one server platform for both indexed REST spellings', () => {
    expect(
      getCnSearchPlatforms({ restful: 2, 'restful-api': 3 }).filter((id) =>
        id.startsWith('restful'),
      ),
    ).toEqual(['restful']);
    expect(getCnSearchPlatformLabel('restful')).toBe('服务端');
    expect(getCnSearchPlatformLabel('restful-api')).toBe('服务端');
  });

  it('offers one plain product choice across guide and API namespaces', () => {
    const groups = getCnSearchProductGroups();
    const options = groups.flatMap((group) => group.options);
    expect(groups.map((group) => group.label)).toEqual(['产品', '解决方案']);
    expect(new Set(options.map((option) => option.value)).size).toBe(
      options.length,
    );
    expect(new Set(options.map((option) => option.label)).size).toBe(
      options.length,
    );
    for (const label of ['介绍', '参考文档', 'API 参考', '产品概览']) {
      expect(options.some((option) => option.label === label)).toBe(false);
    }
    expect(options.some((option) => 'description' in option)).toBe(false);
    expect(options.filter((option) => option.label === '水晶球')).toHaveLength(
      1,
    );
    expect(resolveCnSearchProduct('product:agora-analytics')).toBe('analytics');
    expect(resolveCnSearchProduct('private-room')).toBe('one-to-one-live');
    expect(resolveCnSearchProduct('introduction')).toBeUndefined();
    expect(options).toContainEqual({
      value: 'rtmp-gateway',
      label: 'RTMP 网关',
    });
    expect(resolveCnSearchProduct('rtmp-gateway')).toBe('rtmp-gateway');
  });
});

// These facets come from different guide/API publications of the same platform.
it('offers each platform once even before the publication catalog loads', () => {
  const options = getCnSearchPlatforms();
  const labels = options.map(getCnSearchPlatformLabel);
  expect(new Set(labels).size).toBe(labels.length);
  for (const alias of [
    'unreal-cpp',
    'unreal-blueprint',
    'mini-program-beta',
    'javascript',
  ]) {
    expect(options).not.toContain(alias);
  }
});

it('keeps the legacy catalog stable across loading, facets and selected aliases', () => {
  expect(
    getCnSearchPlatforms({ 'unreal-cpp': 3, 'mini-program-beta': 2 }),
  ).toEqual(getCnSearchPlatforms());
  expect(getCnSearchPlatforms({ android: 1 }, 'unreal-blueprint')).toEqual(
    getCnSearchPlatforms(),
  );
});

it('keeps the platform catalog ordered and gives RTC client C++ its own option', () => {
  expect(getCnSearchPlatforms().map(getCnSearchPlatformLabel)).toEqual([
    '控制台',
    'Android',
    'iOS',
    'macOS',
    'JavaScript',
    'Windows',
    'HarmonyOS',
    'C++（全平台）',
    '客户端 C++',
    '服务端 C++',
    'C',
    '服务端 Java',
    'React',
    '设备端',
    'Electron',
    'Unity',
    'Flutter',
    'React Native',
    'Unreal (C++)',
    'Unreal (Blueprint)',
    'C#',
    '小程序',
    '智能硬件',
    '服务端',
  ]);
});

describe('Chinese search hit labels', () => {
  it('names the SDK and its published version for an API reference hit', () => {
    expect(
      getCnSearchHitLabels(
        '/api-reference/rtc/android/channel#joinchannel-12',
        ['android'],
        '4.7.0',
      ),
    ).toEqual(['Android SDK 4.7.0']);
    // A record without a reliable published version shows no version.
    expect(
      getCnSearchHitLabels('/api-reference/rtc/android/channel', ['android']),
    ).toEqual(['Android SDK']);
  });

  it('keeps the version of a nested SDK publication apart from its parent and from the standalone SDK', () => {
    const page = 'interfaces/iagorartcclient';
    expect(
      getCnSearchHitLabels(
        `/api-reference/rtc/react-sdk/web-sdk/${page}`,
        ['web'],
        '4.22.0',
      ),
    ).toEqual(['React SDK 配套 Web SDK API 4.22.0']);
    expect(
      getCnSearchHitLabels('/api-reference/rtc/react-sdk/hooks', [], '2.5.0'),
    ).toEqual(['React SDK 2.5.0']);
    expect(
      getCnSearchHitLabels(`/api-reference/rtc/web/${page}`, ['web'], '4.24.9'),
    ).toEqual(['Web SDK 4.24.9']);
  });

  it('distinguishes the SDK families of one product in guides and API references', () => {
    const labels = (path: string) =>
      getCnSearchHitLabels(`/realtime-media/whiteboard/${path}`, ['web'])[0];
    expect(labels('fastboard-sdk/get-started/token')).toBe('Fastboard SDK');
    expect(labels('whiteboard-sdk/get-started/token')).toBe('Whiteboard SDK');
    expect(
      getCnSearchHitLabels(
        '/api-reference/whiteboard/whiteboard-sdk/android/overview',
        ['android'],
        '2.16.100',
      ),
    ).toEqual(['Whiteboard SDK · Android 2.16.100']);
  });

  it('names a published SDK that the API catalog does not list', () => {
    // Holdouts: published versions with no catalog entry.
    expect(
      getCnSearchHitLabels(
        '/api-reference/conversational-ai/restclient-go/logger.go#logger',
        ['go'],
        '0.12.0',
      ),
    ).toEqual(['Go SDK 0.12.0']);
    expect(
      getCnSearchHitLabels(
        '/api-reference/rtm/swift/toc-presence/presence#agorartmuseronlinestatus',
        ['swift'],
        '2.3.1',
      ),
    ).toEqual(['Swift SDK 2.3.1']);
    // The same rule for a product, platforms and a family that do not exist.
    expect(
      getCnSearchHitLabels(
        '/api-reference/holo-call/kotlin-multiplatform/session',
        ['android', 'ios'],
        '0.3.0',
      ),
    ).toEqual(['Android · iOS SDK 0.3.0']);
    expect(
      getCnSearchHitLabels(
        '/api-reference/whiteboard/whiteboard-sdk/unlisted/room',
        ['ios'],
        '2.16.147',
      ),
    ).toEqual(['Whiteboard SDK · iOS 2.16.147']);
    // No published version: the article keeps its platform and gains no SDK
    // name or version. No platform either: nothing is invented.
    expect(
      getCnSearchHitLabels('/api-reference/rtm/react-native/channel', [
        'react-native',
      ]),
    ).toEqual(['React Native']);
    expect(
      getCnSearchHitLabels('/api-reference/rtc-server-sdk/error-code'),
    ).toEqual([]);
    expect(
      getCnSearchHitLabels('/api-reference/holo-call/notes', [], '0.3.0'),
    ).toEqual([]);
  });

  it('shows only the matched platforms, without a version, outside SDK references', () => {
    // A guide of a product without SDK families, and a product page.
    expect(
      getCnSearchHitLabels(
        '/realtime-media/rtc/build/token-authentication/android#token',
        ['android'],
        '4.7.0',
      ),
    ).toEqual(['Android']);
    expect(getCnSearchHitLabels('/realtime-media/whiteboard/concepts')).toEqual(
      [],
    );
    expect(
      getCnSearchHitLabels('/solutions/online-ktv/online-ktv-sdk/get-started', [
        'ios',
      ]),
    ).toEqual(['iOS']);
    // REST references are not SDK releases.
    expect(
      getCnSearchHitLabels(
        '/api-reference/api-ref/cloud-recording/start',
        ['restful'],
        '1.0.0',
      ),
    ).toEqual(['服务端']);
  });
});
