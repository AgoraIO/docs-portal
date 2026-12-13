// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { queryCnSearch } from './cn-search.server';
import type * as Intent from './cn-search-intent';
import { resolveCnSearchQuery } from './cn-search-intent';
import { buildCnSearchDocument } from './cn-search-strategy';
import type { SearchSection } from './kb-record';
import {
  createSearchIndexClient,
  prepareSearchIndex,
} from './meilisearch-index.server';
import { buildPublishedCnSearchSettings } from './meilisearch-settings';
import { parseSearchPageState } from './search-page-state';

// Transfer test: two terms that production code and the maintained vocabulary
// do not contain. Only the vocabulary data changes; no code names either term.
vi.mock('./cn-search-intent', async (importOriginal) => {
  const intent = await importOriginal<typeof Intent>();
  intent.cnVocabulary.push(
    {
      // 镜像 also means a container image or a package mirror.
      term: '视频镜像',
      aliases: ['镜像'],
      evidence: [/(?:视频|画面|视图|摄像头|预览)[^\n。]{0,12}镜像|镜像模式/],
      source: 'Test only.',
    },
    { term: '屏幕共享', aliases: ['投屏'], source: 'Test only.' },
  );
  return intent;
});

const host = process.env.MEILI_INTEGRATION_URL;
const key = process.env.MEILI_INTEGRATION_KEY ?? 'local-integration-key';
const base = '/realtime-media/rtc/guide';
const section: SearchSection = {
  id: 'section',
  url: `${base}/android#shared`,
  canonicalUrl: base,
  pageTitle: 'Guide',
  sectionTitle: 'Shared',
  headingPath: ['Guide', 'Shared'],
  content: 'content',
  locale: 'zh-CN',
  product: 'rtc',
  products: ['rtc'],
  platform: ['android'],
  defaultPlatform: 'android',
  isDefaultPlatform: true,
  docType: 'docs',
  audience: ['developer'],
  status: 'published',
  hidden: false,
};
const records: SearchSection[] = [
  [
    'mirror',
    '设置镜像模式',
    '调用 setLocalRenderMode 设置本地视图的镜像效果。',
  ],
  ['camera', '更新摄像头配置', '前置摄像头默认开启镜像，后置摄像头默认关闭。'],
  ['docker', '部署容器', '拉取 Docker 镜像并创建容器实例。'],
  ['npm', '安装依赖', '下载较慢时，可以切换到 npm 镜像源。'],
  ['screen', '屏幕共享', '调用 startScreenCapture 开始共享。'],
].map(([id, sectionTitle, content]) => ({
  ...section,
  id,
  url: `${base}/android#${id}`,
  sectionTitle,
  headingPath: ['Guide', sectionTitle],
  content,
}));

describe('a vocabulary entry that no code names', () => {
  it('resolves a complete query to the term and keeps qualified queries', () => {
    expect(resolveCnSearchQuery('镜像').query).toBe('视频镜像');
    expect(resolveCnSearchQuery('镜像 Android')).toEqual({
      query: '视频镜像',
      platform: 'android',
    });
    expect(resolveCnSearchQuery('Docker 镜像').query).toBe('Docker 镜像');
    expect(resolveCnSearchQuery('投屏').query).toBe('屏幕共享');
  });

  it('labels only the sections that contain the evidence', () => {
    const labels = records.map(
      (record) => buildCnSearchDocument(record).aliases ?? [],
    );
    expect(labels).toEqual([['视频镜像'], ['视频镜像'], [], [], []]);
  });

  it('gives the engine the unambiguous synonym and the ambiguous whole word', () => {
    const settings = buildPublishedCnSearchSettings();
    expect(settings.synonyms).toMatchObject({
      投屏: ['屏幕共享'],
      云录制: ['云端录制'],
    });
    expect(settings.synonyms).not.toHaveProperty('镜像');
    expect(settings.synonyms).not.toHaveProperty('混淆');
    expect(settings.dictionary).toEqual(
      expect.arrayContaining(['镜像', '混淆']),
    );
  });
});

describe.skipIf(!host)('vocabulary transfer against Meilisearch', () => {
  let stagedUid: string | undefined;
  const titles = async (q: string) =>
    (
      await queryCnSearch(
        {
          host: host as string,
          indexUid: stagedUid as string,
          searchOnlyKey: key,
        },
        parseSearchPageState({ q }),
      )
    ).groups
      .flatMap((group) => group.sections)
      .map((hit) => hit.sectionTitle)
      .sort();

  beforeAll(async () => {
    if (
      !host ||
      !['localhost', '127.0.0.1', '[::1]'].includes(new URL(host).hostname)
    )
      throw new Error('Integration tests require a local Meilisearch instance');
    stagedUid = (
      await prepareSearchIndex({
        client: createSearchIndexClient({ host, writeKey: key }),
        indexUid: 'docs_search_integration_vocabulary',
        revision: 'integration',
        records,
      })
    ).stagedUid;
  }, 30_000);

  afterAll(async () => {
    if (!host || !stagedUid) return;
    const response = await fetch(`${host}/indexes/${stagedUid}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!response.ok) throw new Error('Failed to remove integration index');
    await createSearchIndexClient({ host, writeKey: key }).wait(
      (await response.json()).taskUid,
    );
  });

  it('restricts the ambiguous complete query to sections with evidence', async () => {
    expect(await titles('镜像')).toEqual(['更新摄像头配置', '设置镜像模式']);
    expect(await titles('视频镜像')).toEqual([
      '更新摄像头配置',
      '设置镜像模式',
    ]);
  });

  it('keeps the other meanings for qualified queries', async () => {
    expect(await titles('Docker 镜像')).toEqual(['部署容器']);
    expect(await titles('npm 镜像')).toEqual(['安装依赖']);
  });

  it('finds the term for the unambiguous alias, alone and qualified', async () => {
    expect(await titles('投屏')).toEqual(['屏幕共享']);
    expect(await titles('投屏 startScreenCapture')).toEqual(['屏幕共享']);
  });
});
