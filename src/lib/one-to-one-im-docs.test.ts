import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadDocsPagePayload } from './docs-page.server';
import { getContentDocsPrerenderPaths } from './prerender-content-routes';
import { isPublicCnSearchUrl } from './search/cn-search-urls.mjs';
import { getLLMText, getPlatformLLMText, source } from './source.server';

const root = '/zh-CN/solutions/one-to-one-live';

const guidePlatforms = [
  ['get-started/quick-start', ['android', 'ios', 'web']],
  ['build/implement-private-chat', ['android', 'ios', 'web']],
  ['build/integrate-callkit', ['android', 'ios', 'web']],
  ['build/setup-and-access', ['android', 'ios', 'web', 'harmonyos']],
  ['build/implement-im-signaling', ['android', 'ios', 'web', 'harmonyos']],
  ['build/offline-calls', ['android', 'ios', 'web', 'harmonyos']],
  ['build/call-records', ['android', 'ios', 'web', 'harmonyos']],
] as const;

const platformLabels = {
  android: 'Android',
  ios: 'iOS',
  web: 'Web',
  harmonyos: 'HarmonyOS',
};

describe('IM one-to-one solution publication', () => {
  it.each(
    guidePlatforms.flatMap(([guide, platforms]) =>
      platforms.map((platform) => ({ guide, platform })),
    ),
  )(
    'exports only $platform instructions for $guide',
    async ({ guide, platform }) => {
      const page = source.getPage(
        ['solutions', 'one-to-one-live', ...guide.split('/')],
        'zh-CN',
      );
      if (!page) throw new Error(`Missing guide: ${guide}`);
      const text = await getPlatformLLMText(page, platform);
      expect(text).not.toBeNull();
      for (const [key, label] of Object.entries(platformLabels)) {
        if (key !== platform)
          expect(text).not.toMatch(new RegExp(`\\b${label}\\b`));
      }
      expect(text).not.toMatch(/^### (Android|iOS|Web|HarmonyOS)$/m);
    },
  );

  it('keeps the iOS result callbacks while excluding the other SDKs', async () => {
    const page = source.getPage(
      ['solutions', 'one-to-one-live', 'build', 'integrate-callkit'],
      'zh-CN',
    );
    if (!page) throw new Error('Missing CallKit guide');
    const text = await getPlatformLLMText(page, 'ios');
    expect(text).toContain('CallKitManager.shared.addListener(listener)');
    expect(text).toContain('didUpdateCallEndReason(reason:info:)');
    expect(text).not.toMatch(
      /CallKitClient|RTCConfigProvider|CallKitRTCProvider|onEndCallWithReason/,
    );
  });
  it.each([
    '',
    '/get-started/quick-start',
    '/build/implement-private-chat',
    '/build/setup-and-access',
    '/build/integrate-callkit',
    '/build/implement-im-signaling',
    '/build/call-protocol',
    '/build/offline-calls',
    '/build/call-records',
    '/reference/supported-platforms',
    '/reference/downloads',
  ])(
    'publishes the new guide %s in the collection and prerender inventory',
    (path) => {
      expect(
        source.getPage(
          ['solutions', 'one-to-one-live', ...path.split('/').filter(Boolean)],
          'zh-CN',
        ),
      ).toBeDefined();
      expect(getContentDocsPrerenderPaths()).toContain(`${root}${path}`);
      expect(isPublicCnSearchUrl(`${root}${path}`)).toBe(true);
    },
  );

  it.each(['rtm', 'custom-signaling'])(
    'withdraws the %s recommendation without deleting its sources or SDK reference',
    async (lane) => {
      expect(
        await loadDocsPagePayload('zh-CN', 'solutions', [
          'one-to-one-live',
          lane,
        ]),
      ).toBeNull();
      expect(
        source.getPage(['solutions', 'one-to-one-live', lane], 'zh-CN'),
      ).toBeUndefined();
      expect(
        getContentDocsPrerenderPaths().some((path) =>
          path.startsWith(`${root}/${lane}`),
        ),
      ).toBe(false);
      expect(isPublicCnSearchUrl(`/solutions/one-to-one-live/${lane}`)).toBe(
        false,
      );
      expect(
        existsSync(
          `content/docs/zh-CN/solutions/one-to-one-live/${lane}/build/implement-core-features/showroom-to-one-to-one.mdx`,
        ),
      ).toBe(true);
      expect(
        source.getPage(
          ['api-reference', 'private-room', 'android', lane, 'api', 'call-api'],
          'zh-CN',
        ),
      ).toBeDefined();
    },
  );

  it('exports the IM selection and scoped offline behavior in public Markdown', async () => {
    const overview = source.getPage(['solutions', 'one-to-one-live'], 'zh-CN');
    const offline = source.getPage(
      ['solutions', 'one-to-one-live', 'build', 'offline-calls'],
      'zh-CN',
    );
    if (!overview || !offline) throw new Error('Missing IM documentation');
    const text = await getLLMText(overview);
    expect(text).toContain('默认推荐');
    expect(text).toContain('HarmonyOS');
    expect(text).not.toMatch(/one-to-one-live\/(rtm|custom-signaling)/);
    const webOffline = await getPlatformLLMText(offline, 'web');
    expect(webOffline).toMatch(/IM Web SDK[^。\n]*不提供[^。\n]*离线推送/);
    expect(webOffline).toContain('业务通知');
  });
});
