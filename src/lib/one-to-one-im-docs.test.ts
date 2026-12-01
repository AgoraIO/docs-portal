import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadDocsPagePayload } from './docs-page.server';
import { getContentDocsPrerenderPaths } from './prerender-content-routes';
import { isPublicCnSearchUrl } from './search/cn-search-urls.mjs';
import { getLLMText, source } from './source.server';

const root = '/zh-CN/solutions/one-to-one-live';

describe('IM one-to-one solution publication', () => {
  it.each([
    '',
    '/get-started/quick-start',
    '/build/setup-and-access',
    '/build/integrate-callkit',
    '/build/implement-im-signaling',
    '/build/offline-calls',
    '/build/call-records',
    '/reference/supported-platforms',
    '/reference/resources',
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
    expect(await getLLMText(offline)).toContain(
      'IM Web SDK 不提供移动端式离线推送',
    );
  });
});
