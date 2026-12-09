// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { extractPublishedCnSections } from './cn-records.server';
import { queryCnSearch } from './cn-search.server';
import {
  createSearchIndexClient,
  prepareSearchIndex,
} from './meilisearch-index.server';
import { parseSearchApiQuery } from './search-api.server';

const host = process.env.MEILI_INTEGRATION_URL;
const key = process.env.MEILI_INTEGRATION_KEY ?? 'local-integration-key';
describe.skipIf(!host)(
  'published code and applicability through the real search pipeline',
  () => {
    let indexUid: string;
    beforeAll(async () => {
      const url = '/realtime-media/meeting/get-started/example/ios';
      const records = extractPublishedCnSections(
        {
          url,
          canonicalPath: url,
          platform: 'ios',
          defaultPlatform: 'ios',
          markdownPath: `${url}.md`,
        },
        { url, title: '集成指南' },
        '# 集成指南\n\n## 启动 [#launch]\n\n```objc\nsuccess:^(id<FcrUISceneItem> scene) {}\n```\n\n```cpp\nstd::vector<HeldOutWidget> items;\n```\n\n<HiddenConfig value="PrivateSetting" />',
      );
      const consoleUrl = '/introduction/arbitrary-guide';
      records.push(
        ...extractPublishedCnSections(
          {
            url: consoleUrl,
            canonicalPath: consoleUrl,
            markdownPath: `${consoleUrl}.md`,
          },
          { url: consoleUrl, title: '管理成员', searchProducts: ['console'] },
          '# 管理成员\n\n邀请和移除成员。',
        ),
      );
      const apiUrl = '/api-reference/rtc-server-sdk/java/arbitrary-entry';
      records.push(
        ...extractPublishedCnSections(
          { url: apiUrl, canonicalPath: apiUrl, markdownPath: `${apiUrl}.md` },
          {
            url: apiUrl,
            title: '完整的 SDK 参考标题',
            navigationTitle: '导航中的入口名称',
          },
          '# 完整的 SDK 参考标题\n\n服务端接口参考。',
        ),
      );
      const receipt = await prepareSearchIndex({
        client: createSearchIndexClient({ host: host!, writeKey: key }),
        indexUid: 'coverage_test',
        records,
        revision: 'coverage-regression',
      });
      indexUid = receipt.stagedUid;
    }, 30000);
    afterAll(async () => {
      if (indexUid)
        await fetch(`${host}/indexes/${indexUid}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${key}` },
        });
    });
    const query = (params: Record<string, string>) =>
      queryCnSearch(
        { host: host!, indexUid, searchOnlyKey: key },
        parseSearchApiQuery(
          new URLSearchParams({ page: '1', type: 'docs', ...params }),
        ),
      );
    it.each(['FcrUISceneItem', 'HeldOutWidget'])(
      'recalls literal angle-bracket code identifier %s at its actual section',
      async (q) => {
        const result = await query({ q, product: 'meeting', platform: 'ios' });
        expect(
          result.groups.flatMap((g) => g.sections).map((s) => s.url),
        ).toContain('/realtime-media/meeting/get-started/example/ios#launch');
      },
    );
    it('does not index removed JSX configuration as code', async () => {
      expect((await query({ q: 'PrivateSetting' })).totalHits).toBe(0);
    });
    it.each([
      { product: 'console' },
      { platform: 'general' },
      { product: 'introduction' },
    ] as Record<string, string>[])(
      'uses authored applicability without changing route ownership: %j',
      async (filter) => {
        const result = await query({ q: '管理成员', ...filter });
        expect(
          result.groups.some(
            (g) => g.pageUrl === '/introduction/arbitrary-guide',
          ),
        ).toBe(true);
      },
    );
    it('recalls an API by the actual navigation label, independent of its path or title', async () => {
      const result = await query({
        q: '导航中的入口名称',
        product: 'rtc-server-sdk',
        platform: 'java',
        type: 'api',
      });
      expect(
        result.groups.some(
          (g) =>
            g.pageUrl === '/api-reference/rtc-server-sdk/java/arbitrary-entry',
        ),
      ).toBe(true);
    });
  },
);
