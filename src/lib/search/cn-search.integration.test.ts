// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { selectPlatformMarkdown } from '../../test/platform-markdown';
import { addAccordionHeadingsToTocText } from '../mdx/accordion-toc';
import { exportPublishedCnRecords } from './cn-records.server';
import { queryCnSearch } from './cn-search.server';
import type { SearchSection } from './kb-record';
import {
  createSearchIndexClient,
  prepareSearchIndex,
} from './meilisearch-index.server';
import { parseSearchApiQuery } from './search-api.server';
import { parseSearchPageState } from './search-page-state';

// Opt-in integration tests use a disposable index on a local engine only.
const host = process.env.MEILI_INTEGRATION_URL;
const key = process.env.MEILI_INTEGRATION_KEY ?? 'local-integration-key';
const cppWatermark =
  '/api-reference/rtc/cpp-all-platforms/video/video-prenpro/watermark';
const cppOther = '/api-reference/rtc/cpp-all-platforms/audio/audio-basic';
const rtcCppChannel = '/api-reference/rtc/cpp-all-platforms/channel';
const serverCpp = '/api-reference/rtc-server-sdk/cpp/overview';
const rtmAndroid = '/api-reference/rtm/android/configuration';
const rtmCpp = '/api-reference/rtm/cpp/configuration';
const rtcCsharp = '/api-reference/rtc/csharp-windows/audio/audio-basic';
const rtcReact = '/api-reference/rtc/react-sdk/hooks';
const rtmFaq = '/reference/faq/product/rtm2_user_online_status';
const rtmGuides = [
  '/realtime-media/rtm/get-started/quick-start',
  '/realtime-media/rtm/reference/migration-guide',
  '/realtime-media/rtm/reference/release-notes',
];

const sdkSearchSources = [
  {
    url: rtcCppChannel,
    source: '/api-reference/rtc/cpp-all-platforms/(current)/channel',
    title: '频道相关',
  },
  { url: rtmAndroid, source: rtmAndroid, title: '配置类' },
  { url: rtmCpp, source: rtmCpp, title: '配置类' },
  {
    url: rtcCsharp,
    source: '/api-reference/rtc/csharp-windows/(current)/audio/audio-basic',
    title: '基础音频',
  },
  { url: rtcReact, source: rtcReact, title: 'Hooks' },
  { url: rtmFaq, source: rtmFaq, title: '如何查询用户在线状态？' },
];

describe.skipIf(!host)('CN search against Meilisearch', () => {
  let stagedUid: string | undefined;
  let config: { host: string; indexUid: string; searchOnlyKey: string };
  const base = '/realtime-media/rtc/guide';
  const section: SearchSection = {
    id: 'section',
    url: `${base}/android#shared`,
    canonicalUrl: base,
    pageTitle: 'Guide',
    sectionTitle: 'Shared',
    headingPath: ['Guide', 'Shared'],
    content: 'sharedMarker content',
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

  beforeAll(async () => {
    if (
      !host ||
      !['localhost', '127.0.0.1', '[::1]'].includes(new URL(host).hostname)
    ) {
      throw new Error('Integration tests require a local Meilisearch instance');
    }
    const records: SearchSection[] = Array.from({ length: 25 }, (_, index) =>
      ['android', 'ios', 'web'].map((platform) => ({
        ...section,
        id: `${platform}-${index}`,
        url: `${base}/${platform}#shared-${index}`,
        sectionTitle: `Shared ${index}`,
        headingPath: ['Guide', `Shared ${index}`],
        content: `sharedMarker content ${index}`,
        platform: [platform],
        isDefaultPlatform: platform === 'android',
      })),
    ).flat();
    const codeTable = '/realtime-media/rtc/reference/diagnostics';
    const uploadFaq = '/reference/faq/integration/upload-status';
    records.push(
      {
        ...section,
        id: 'diagnostic-table',
        url: codeTable,
        canonicalUrl: codeTable,
        pageTitle: '错误码对照表',
        sectionTitle: '错误码对照表',
        headingPath: ['错误码对照表'],
        content: '| 含义 | 返回值 |\n| --- | --- |\n| 资源忙 | -78432 |',
      },
      {
        ...section,
        id: 'signed-prose',
        url: `${base}/status#example`,
        canonicalUrl: base + '/status',
        content:
          'matchState received -78431 together with -78432 during playback.',
      },
      {
        ...section,
        id: 'unsigned-prose',
        url: `${base}/unsigned#example`,
        canonicalUrl: base + '/unsigned',
        content: 'matchState received 78431 and -784310 during playback.',
      },
      {
        ...section,
        id: 'diagnostic-faq',
        url: uploadFaq,
        canonicalUrl: uploadFaq,
        pageTitle: '为什么上传时 upload 会返回 451？',
        sectionTitle: '为什么上传时 upload 会返回 451？',
        headingPath: ['为什么上传时 upload 会返回 451？'],
        content: '请求被拒绝。',
      },
    );
    for (const name of [
      'joinChannel',
      'renewToken',
      'setClientRole',
      'audioScenario',
      'join',
      'create_client',
    ]) {
      records.push({
        ...section,
        id: `api-${name}`,
        url: `/api-reference/rtc/android/channel#${name}`,
        canonicalUrl: '/api-reference/rtc/android/channel',
        pageTitle: '频道相关',
        sectionTitle: `${name}[1/2]`,
        headingPath: ['频道相关', name],
        content: `${name} 参数说明`,
      });
      for (const role of ['reference', 'usage', 'example']) {
        const heading =
          role === 'reference'
            ? 'API 参考'
            : role === 'example'
              ? '示例代码'
              : '实现步骤';
        records.push({
          ...section,
          id: `${role}-${name}`,
          url: `${base}/${name}-${role}/android#steps`,
          canonicalUrl: `${base}/${name}-${role}`,
          pageTitle: `${name} ${role}`,
          sectionTitle: heading,
          headingPath: ['功能指南', heading],
          content:
            role === 'reference'
              ? `${name} ${name} ${name}`
              : role === 'example'
                ? `engine.${name}();`
                : `调用 ${name} 方法完成操作。`,
        });
      }
    }
    records.push(
      ...['content', 'summary'].map((field) => ({
        ...section,
        id: `highlighted-directive-${field}`,
        url: `${base}/${field}/android#example`,
        canonicalUrl: `${base}/${field}`,
        pageTitle: `Directive ${field}`,
        content:
          '// highlight-start\nrenewToken(); // [!code highlight:2]\n// highlight-end\n正常 code highlight 说明。',
        ...(field === 'summary'
          ? {
              summary:
                '// highlight-start\nrenewToken(); // [!code highlight:2]\n// highlight-end\n正常 code highlight 说明。',
            }
          : {}),
      })),
      ...[
        [
          'rtm-entry',
          '/realtime-media/rtm',
          '实时消息 RTM 概览',
          'RTM 实时消息。',
        ],
        [
          'rtmp-entry',
          '/realtime-media/rtmp-gateway',
          'RTMP 网关概览',
          'RTMP 推流。',
        ],
        [
          'rtc-connection',
          `${base}/android#rtc-connection`,
          'RtcConnection',
          '管理频道连接。',
        ],
        [
          'obfuscation',
          `${base}/android#obfuscation`,
          '防止代码混淆',
          '配置 ProGuard 混淆规则。',
        ],
        [
          'proguard',
          '/realtime-media/rtc/reference/release-notes/android#proguard',
          'R8/ProGuard 混淆规则配置优化',
          '如果开启 R8/ProGuard 缩减和混淆，需要配置保留规则。',
        ],
        [
          'field-obfuscation',
          `${base}/harmonyos#fields`,
          '关闭与状态记录',
          '启用字段混淆时，保留 autoShape 和 strokeType 这两个名称。',
        ],
        [
          'uglify',
          '/realtime-media/whiteboard/reference/release-notes/web#uglify',
          '问题修复',
          'SDK 代码经过 uglify-js 混淆后的语义可能和之前不一样。',
        ],
        [
          'sdk-obfuscation',
          `${base}/android#project`,
          '创建项目',
          `${'在 Android Studio 创建项目并导入最新 SDK。'.repeat(25)}在 proguard-rules.pro 添加规则，防止 SDK 的代码被混淆。`,
        ],
        [
          'unit-confusion',
          `${base}/c#bitrate`,
          '开发注意事项',
          'bps 不要和 kbps 及 Bps 混淆。',
        ],
        [
          'token-confusion',
          `${base}/ios#token`,
          '登录即时通讯',
          '以下代码生成 Chat Token，不要和 RTC Token 混淆。',
        ],
        [
          'cloud-recording',
          '/realtime-media/cloud-recording',
          '云端录制概览',
          '云端录制产品介绍。',
        ],
        [
          'cloud-recording-start',
          '/realtime-media/cloud-recording/get-started/start',
          '快速开始云端录制',
          '开通云端录制并启动服务。',
        ],
        [
          'container-recording',
          '/realtime-media/local-server-recording/build/container',
          '使用云容器部署录制 SDK',
          '在云容器部署本地录制 SDK。',
        ],
        [
          'classroom-recording',
          '/solutions/chatroom/reference/integration#recording',
          '云录制常见问题',
          '课堂配置问题请参考云端录制文档。',
        ],
        ['mixing', `${base}/android#mixing`, '混音', '调节混音音量。'],
        [
          'simulator',
          `${base}/ios#simulator`,
          'Simulator 排查',
          '在 Simulator 中检查 CocoaPods 配置。',
        ],
        [
          'dualstream',
          `${base}/web#dualstream`,
          '双流模式',
          '双流模式同时发送大流和小流。',
        ],
        [
          'simulcast-list',
          '/realtime-media/rtc/reference/release-notes/electron#added',
          '新增',
          '4.6.0 新增 SimulcastStreamMode，扩展 AUTO_SIMULCAST_STREAM 双流支持。',
        ],
      ].map(([id, url, title, content]) => ({
        ...section,
        ...(id === 'rtmp-entry'
          ? { product: 'rtmp-gateway', products: ['rtmp-gateway'] }
          : {}),
        id,
        url,
        canonicalUrl: url.split('#')[0],
        pageTitle: title,
        sectionTitle: title,
        headingPath: [title],
        content,
      })),
      ...['android', 'web'].map((platform) => ({
        ...section,
        id: `${platform}-setup`,
        url: `${base}/${platform}#setup`,
        sectionTitle: 'Setup',
        headingPath: ['Guide', 'Setup'],
        content: `setupMarker ${platform === 'web' ? 'npm' : 'Gradle'}`,
        platform: [platform],
        isDefaultPlatform: platform === 'android',
      })),
    );
    const releaseUrl = '/zh-CN/realtime-media/rtc/releases';
    records.push(
      ...(await exportPublishedCnRecords({
        pages: [{ url: releaseUrl, title: '发版说明', objectType: 'docs' }],
        routes: [
          {
            url: `${releaseUrl}/web`,
            canonicalPath: releaseUrl,
            markdownPath: `${releaseUrl}/web.md`,
            platform: 'web',
            defaultPlatform: 'android',
          },
          {
            url: `${releaseUrl}/android`,
            canonicalPath: releaseUrl,
            markdownPath: `${releaseUrl}/android.md`,
            platform: 'android',
            defaultPlatform: 'android',
          },
        ],
        readMarkdown: async (path) =>
          path.endsWith('/android.md')
            ? '# 发版说明\n\n## Android [#android]\n\n其他更新。'
            : addAccordionHeadingsToTocText(`# 发版说明

<Accordions>
<Accordion title="v3.2" id="v32" headingLevel={2}>

新版本。

### 新增特性 [#feature]

#### 自动接收 [#receive]

enableBrowserAudio 支持自动接收音频。

</Accordion>
<Accordion title="v3.1" id="v31" headingLevel={2}>

历史版本。

### 问题修复 [#fixes]

enableLegacyAudio 修复。

</Accordion>
</Accordions>`),
        readRenderedHtml: async () =>
          '<h2 id="android">Android</h2><h2 id="v32">v3.2</h2><h3 id="feature">新增特性</h3><h4 id="receive">自动接收</h4><h2 id="v31">v3.1</h2><h3 id="fixes">问题修复</h3>',
      })),
    );

    records.push(
      ...['android', 'ios', 'web', 'unity', 'windows', 'flutter'].map(
        (platform) => ({
          ...section,
          id: `start-${platform}`,
          url: `/realtime-media/rtc/get-started/quick-start/${platform}`,
          canonicalUrl: '/realtime-media/rtc/get-started/quick-start',
          platform: [platform],
          pageTitle: '实现音视频互动',
          sectionTitle: '实现音视频互动',
          headingPath: ['实现音视频互动'],
          content: `使用 ${platform} 首次通话。`,
        }),
      ),
      ...[
        [
          'ai-start',
          '/ai/get-started/quick-start',
          'conversational-ai',
          '使用 RESTful API 实现对话式 AI 引擎',
        ],
        [
          'local-start',
          '/realtime-media/local-server-recording/get-started/start-recording',
          'local-server-recording',
          '开始录制音视频',
        ],
        ['rtm-login', '/realtime-media/rtm/build/login', 'rtm', '登录服务'],
        [
          'rtm-send',
          '/realtime-media/rtm/build/send-message',
          'rtm',
          '发送消息',
        ],
        [
          'faq-silent',
          '/reference/faq/audio/no-audio',
          'rtc',
          '如何处理无声问题？',
        ],
      ].map(([id, url, product, title]) => ({
        ...section,
        id,
        url,
        canonicalUrl: url,
        product,
        products: [product],
        pageTitle: title,
        sectionTitle: title,
        headingPath: [title],
        content: title,
      })),
    );
    records.push(
      ...Array.from({ length: 11 }, (_, index) =>
        ['web', 'ios'].flatMap((platform) =>
          ['one', 'two', 'three'].map((anchor) => ({
            ...section,
            id: `group-${index}-${platform}-${anchor}`,
            url: `/realtime-media/rtc/group-${index}/${platform}#${anchor}`,
            canonicalUrl: `/realtime-media/rtc/group-${index}`,
            pageTitle: `Group ${index}`,
            sectionTitle: `Group pagination ${anchor}`,
            content: `groupPaginationMarker ${anchor} ${index}`,
            platform: [platform],
            isDefaultPlatform: platform === 'web',
          })),
        ),
      ).flat(),
    );
    records.push(
      ...(await exportPublishedCnRecords({
        pages: [cppWatermark, cppOther, serverCpp].map((path) => ({
          url: `/zh-CN${path}`,
          title: 'C++ API',
          objectType: 'docs',
        })),
        routes: [cppWatermark, cppOther, serverCpp].map((path) => ({
          url: `/zh-CN${path}`,
          canonicalPath: `/zh-CN${path}`,
          markdownPath: `/zh-CN${path}.md`,
        })),
        readMarkdown: async () =>
          '# C++ API\n\n## addVideoWatermark\n\nWatermark overload description.',
      })),
    );
    records.push(
      ...(await exportPublishedCnRecords({
        pages: sdkSearchSources.map(({ url, title }) => ({
          url: `/zh-CN${url}`,
          title,
          objectType: 'docs',
        })),
        routes: sdkSearchSources.map(({ url, source }) => ({
          url: `/zh-CN${url}`,
          canonicalPath: `/zh-CN${url}`,
          markdownPath: `content/docs/zh-CN${source}.mdx`,
        })),
        readMarkdown: async (path) => {
          const markdown = (await readFile(path, 'utf8')).replace(
            /^---\n[\s\S]*?\n---\n/,
            '',
          );
          // Keep the real overloads without changing unrelated symbol-ranking fixtures.
          return path.includes('/cpp-all-platforms/(current)/channel.mdx')
            ? markdown.slice(
                markdown.indexOf('## joinChannel [1/2]'),
                markdown.indexOf('## joinChannelEx'),
              )
            : markdown;
        },
      })),
    );
    records.push(
      ...(await exportPublishedCnRecords({
        pages: rtmGuides.map((path) => ({
          url: `/zh-CN${path}`,
          title: 'RTM 技术文档',
        })),
        routes: rtmGuides.map((path) => ({
          url: `/zh-CN${path}/cpp`,
          canonicalPath: `/zh-CN${path}`,
          markdownPath: `content/docs/zh-CN${path}.mdx`,
          platform: 'cpp',
          defaultPlatform: 'cpp',
        })),
        readMarkdown: async (path) =>
          selectPlatformMarkdown(await readFile(path, 'utf8'), 'cpp'),
      })),
    );
    // A complete member must survive a first page filled with related declarations.
    for (const title of [
      ...Array.from({ length: 24 }, (_, i) => `DETAIL_MOTION_RANGE_${i}`),
      'motionRange',
      'MOTION_RANGE',
      'webSignalWindow',
      'webSignalWindowOptions',
      'poll',
      'webPoll',
      'AUDIO_MODE_NATIVE_WEB',
    ]) {
      const platform = title === 'poll' ? 'web' : 'java';
      const url = `/api-reference/rtc/${platform}/${title.toLowerCase()}`;
      records.push({
        ...section,
        id: title,
        canonicalUrl: url,
        url,
        sectionTitle: title,
        pageTitle: title,
        headingPath: [title],
        content: title,
        platform: [platform],
      });
    }
    // Folded spellings fill more than a website page. The shared document
    // also forces the engine to choose between two headings before grouping.
    for (const [i, title] of [
      ...Array<string>(22).fill('PulseWindow'),
      'pulseWindow',
      'pulseWindow',
    ].entries()) {
      const page = i === 23 ? 0 : i;
      const url = `/api-reference/rtc/android/pulse-${page}`;
      records.push({
        ...section,
        id: `pulse-${i}`,
        url: `${url}#member-${i}`,
        canonicalUrl: url,
        pageTitle: `Sample ${page}`,
        sectionTitle: title,
        headingPath: [`Sample ${page}`, title],
        content: `${title} declaration ${i}`,
      });
    }
    for (const [id, url, title] of [
      ['topic', '/realtime-media/rtc/guide/orbit', 'Orbit'],
      ['orbit-member', '/api-reference/rtc/android/orbit#Orbit', 'Orbit'],
    ]) {
      records.push({
        ...section,
        id,
        url,
        canonicalUrl: url.split('#')[0],
        pageTitle: id === 'topic' ? title : 'Sample',
        sectionTitle: title,
        headingPath: [title],
        content: title,
      });
    }
    const restPage = '/api-reference/api-ref/console/tasks';
    records.push({
      ...section,
      id: 'rest-queue',
      url: restPage,
      canonicalUrl: restPage,
      product: 'console',
      products: ['console'],
      platform: ['restful'],
      docType: 'openapi',
      sectionTitle: '读取队列',
      pageTitle: '读取队列',
      headingPath: ['读取队列'],
      content: 'Details for the task queue.',
      openApiOperations: [
        {
          method: 'GET',
          path: '/v8/tasks/{taskId}',
          operationId: 'read-task-queue',
        },
      ],
      openApiFields: [
        {
          path: 'options.beacon',
          anchor: 'request-beacon',
          description: 'Choose a delivery beacon.',
        },
        { path: 'source.shardId', anchor: 'source-shard' },
        { path: 'target.shardId', anchor: 'target-shard' },
      ],
    });
    const restGuide = '/realtime-media/console/sample';
    records.push({
      ...section,
      id: 'rest-guide',
      url: restGuide,
      canonicalUrl: restGuide,
      product: 'console',
      products: ['console'],
      platform: ['restful'],
      sectionTitle: 'read-task-queue',
      pageTitle: 'read-task-queue',
      headingPath: ['read-task-queue'],
      content:
        'GET /v8/tasks/{taskId} calls read-task-queue. Example options.beacon.',
    });
    const receipt = await prepareSearchIndex({
      client: createSearchIndexClient({ host, writeKey: key }),
      indexUid: 'docs_search_integration',
      revision: 'integration',
      records,
    });
    stagedUid = receipt.stagedUid;
    config = { host, indexUid: stagedUid, searchOnlyKey: key };
  }, 30_000);

  afterAll(async () => {
    if (host && stagedUid) {
      const response = await fetch(`${host}/indexes/${stagedUid}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!response.ok) throw new Error('Failed to remove integration index');
      await createSearchIndexClient({ host, writeKey: key }).wait(
        (await response.json()).taskUid,
      );
    }
  });

  const search = (q: string, page = 1, platform?: string) =>
    queryCnSearch(
      config,
      parseSearchPageState({ q, type: 'docs', page, platform }),
    );

  it.each(['GET /v8/tasks/{taskId}', '/v8/tasks/{taskId}', 'read-task-queue'])(
    'ranks the published REST operation before a guide that uses %s',
    async (q) => {
      const state = parseSearchPageState({ q, product: 'console' });
      for (const pageSize of [undefined, 1, 5]) {
        const { groups } = await queryCnSearch(config, { ...state, pageSize });
        expect(groups[0]?.sections[0].url).toBe(
          '/api-reference/api-ref/console/tasks',
        );
      }
      const second = await queryCnSearch(config, {
        ...state,
        pageSize: 1,
        page: 2,
      });
      expect(second.groups[0]?.pageUrl).toBe('/realtime-media/console/sample');
    },
  );

  it('returns actual field destinations and does not promote bare fields in general discovery', async () => {
    for (const q of ['beacon', 'options.beacon']) {
      const { groups } = await queryCnSearch(
        config,
        parseSearchPageState({ q, type: 'api', product: 'console' }),
      );
      expect(groups[0]?.sections[0]).toMatchObject({
        url: '/api-reference/api-ref/console/tasks#request-beacon',
        snippet: 'options.beacon · Choose a delivery beacon.',
      });
    }
    for (const platform of [undefined, 'restful']) {
      const general = await queryCnSearch(
        config,
        parseSearchPageState({ q: 'beacon', type: 'all', platform }),
      );
      expect(
        general.groups
          .flatMap((g) => g.sections)
          .some((s) => s.exactRestMatch || s.url.endsWith('#request-beacon')),
      ).toBe(false);
    }
    const ambiguous = await queryCnSearch(
      config,
      parseSearchPageState({ q: 'shardId', type: 'api' }),
    );
    const primary = ambiguous.groups[0]?.sections[0];
    expect(primary?.url).toBe(
      '/api-reference/api-ref/console/tasks#source-shard',
    );
    expect(primary?.otherRestFields).toEqual([
      {
        path: 'target.shardId',
        anchor: 'target-shard',
      },
    ]);
  });

  it.each(['api', 'all'] as const)(
    'uses the typed declaration before document grouping and pagination (%s)',
    async (type) => {
      for (const q of ['pulseWindow', 'PulseWindow']) {
        const state = parseSearchPageState({ q, type, product: 'rtc' });
        for (const pageSize of [undefined, 1, 5, 20]) {
          const result = await queryCnSearch(config, { ...state, pageSize });
          expect(result.groups[0]?.sections[0].sectionTitle).toBe(q);
        }
        const collect = async (pageSize: number) => {
          const first = await queryCnSearch(config, { ...state, pageSize });
          const hits = [...first.groups];
          for (let page = 2; page <= first.totalPages; page++) {
            const next = await queryCnSearch(config, {
              ...state,
              page,
              pageSize,
            });
            expect(next.totalHits).toBe(first.totalHits);
            expect(next.facets).toEqual(first.facets);
            hits.push(...next.groups);
          }
          expect(first.totalHits).toBe(23);
          expect(new Set(hits.map((g) => g.pageUrl)).size).toBe(hits.length);
          return hits.map((g) => g.sections[0]);
        };
        const groups = await collect(5);
        expect((await collect(1)).map((s) => s.url)).toEqual(
          groups.map((s) => s.url),
        );
        expect(groups.map((s) => s.sectionTitle)).toEqual([
          ...Array(q === 'pulseWindow' ? 2 : 22).fill(q),
          ...Array(q === 'pulseWindow' ? 21 : 1).fill(
            q === 'pulseWindow' ? 'PulseWindow' : 'pulseWindow',
          ),
        ]);
      }
    },
  );

  it('keeps a plain-word topic in mixed search and finds its declaration in API Reference', async () => {
    for (const pageSize of [undefined, 1, 5]) {
      const mixed = await queryCnSearch(config, {
        ...parseSearchPageState({ q: 'Orbit' }),
        pageSize,
      });
      const api = await queryCnSearch(config, {
        ...parseSearchPageState({ q: 'Orbit', type: 'api' }),
        pageSize,
      });
      // The ordinary grouped engine prioritizes the exact guide page title.
      if (pageSize)
        expect(mixed.groups[0]?.pageUrl).toBe(
          '/realtime-media/rtc/guide/orbit',
        );
      expect(api.groups[0]?.sections[0].sectionTitle).toBe('Orbit');
    }
  });

  it('keeps a declared SDK constant first across both overview pagination modes', async () => {
    const state = parseSearchPageState({
      q: 'AUDIO_MODE_NATIVE_WEB',
      type: 'all',
    });
    for (const pageSize of [undefined, 1, 5]) {
      const result = await queryCnSearch(config, { ...state, pageSize });
      expect(result.groups[0]?.sections[0].sectionTitle).toBe(state.q);
    }
  });

  it('ranks a split member before pagination only for explicitly selected API Reference', async () => {
    const state = parseSearchPageState({ q: 'motion range', type: 'api' });
    const result = await queryCnSearch(config, state);
    expect(result.groups[0].sections[0].sectionTitle).toBe('motionRange');
    const first = await queryCnSearch(config, { ...state, pageSize: 1 });
    const next = await queryCnSearch(config, {
      ...state,
      pageSize: 1,
      page: 2,
    });
    expect(first.groups[0].sections[0].sectionTitle).toBe('motionRange');
    expect(next.groups[0].sections[0].sectionTitle).toBe('MOTION_RANGE');
    expect(next.totalHits).toBe(first.totalHits);
    const groups = [];
    for (let page = 1; page <= Math.ceil(first.totalHits / 4); page++) {
      const slice = await queryCnSearch(config, {
        ...state,
        pageSize: 4,
        page,
      });
      expect(slice.totalHits).toBe(first.totalHits);
      expect(slice.facets).toEqual(first.facets);
      groups.push(...slice.groups.map((group) => group.pageUrl));
    }
    expect(groups).toHaveLength(first.totalHits);
    expect(new Set(groups).size).toBe(first.totalHits);
    const overview = await queryCnSearch(config, { ...state, type: 'all' });
    expect(
      overview.groups.flatMap((g) => g.sections).map((hit) => hit.sectionTitle),
    ).not.toContain('motionRange');
  });

  it('recognizes an inferred platform word only inside the complete API name', async () => {
    const state = parseSearchPageState({ q: 'web signal window', type: 'api' });
    const result = await queryCnSearch(config, state);
    expect(
      result.groups.flatMap((g) => g.sections).map((hit) => hit.sectionTitle),
    ).toEqual(['webSignalWindow']);
    for (const change of [
      { platform: 'web' },
      { product: 'rtm' },
      { type: 'all' as const },
    ]) {
      expect(
        (await queryCnSearch(config, { ...state, ...change })).totalHits,
      ).toBe(0);
    }
  });

  it('ranks the full name ahead of one remaining word even across pages', async () => {
    const state = parseSearchPageState({ q: 'web poll', type: 'api' });
    for (const opts of [{}, { pageSize: 1 }]) {
      const result = await queryCnSearch(config, { ...state, ...opts });
      expect(result.groups[0].sections[0].sectionTitle).toBe('webPoll');
    }
    const constant = await queryCnSearch(config, {
      ...state,
      q: 'audio mode native web',
      pageSize: 1,
    });
    expect(constant.groups[0].sections[0].sectionTitle).toBe(
      'AUDIO_MODE_NATIVE_WEB',
    );
    const filtered = await queryCnSearch(config, { ...state, platform: 'web' });
    expect(filtered.groups[0].sections[0].sectionTitle).toBe('poll');
  });

  it('retrieves a documented table value and highlights its source without matching internal metadata words', async () => {
    const sections = (await search('错误码 -78432')).groups.flatMap(
      (g) => g.sections,
    );
    expect(sections.map((s) => s.url)).toEqual([
      '/realtime-media/rtc/reference/diagnostics',
    ]);
    expect(sections[0].highlights.content).toContainEqual({
      text: '-78432',
      highlighted: true,
    });
    const ordinary = (await search('signed')).groups.flatMap((g) => g.sections);
    expect(ordinary.some((s) => s.id === sections[0].id)).toBe(false);
  });

  it('falls back to exact signed mentions within the selected scope when no definition matches', async () => {
    for (const type of ['docs', 'all']) {
      const result = await queryCnSearch(
        config,
        parseSearchPageState({ q: 'matchState -78431', type }),
      );
      const hits = result.groups.flatMap((g) => g.sections);
      expect(hits.map((hit) => hit.url)).toEqual([`${base}/status#example`]);
      expect(hits[0].highlights.content).toContainEqual({
        text: '-78431',
        highlighted: true,
      });
    }
    expect((await search('-78431', 1, 'ios')).totalHits).toBe(0);
  });

  it.each(['451', '错误码 451', 'upload 返回 451'])(
    'surfaces a published diagnostic FAQ for %s',
    async (q) => {
      const result = await queryCnSearch(
        config,
        parseSearchPageState({ q, type: 'all' }),
      );
      expect(result.groups[0].sections[0].url).toBe(
        '/reference/faq/integration/upload-status',
      );
    },
  );

  it.each([
    ['windows', [cppWatermark, cppOther]],
    ['cpp-all-platforms', [cppWatermark, cppOther]],
    ['client-cpp', [cppWatermark, cppOther]],
    ['cpp', [serverCpp]],
    ['server-cpp', [serverCpp]],
  ] as const)(
    'finds the correct C++ publications for %s',
    async (platform, urls) => {
      const query = parseSearchApiQuery(
        new URLSearchParams({ q: 'addVideoWatermark', platform, type: 'api' }),
      );
      const result = await queryCnSearch(config, query);
      const hits = result.groups.filter((group) =>
        group.sections.some(
          (section) => section.sectionTitle === 'addVideoWatermark',
        ),
      );
      expect(hits.map((group) => group.pageUrl).sort()).toEqual(
        [...urls].sort(),
      );
      if (platform === 'windows') {
        expect(
          hits.find((hit) => hit.pageUrl === cppWatermark)?.sections[0].url,
        ).toBe(`${cppWatermark}#addvideowatermark`);
      }
    },
  );

  it.each(['all', 'api'])(
    'finds both RTC joinChannel overloads in client C++ %s searches',
    async (type) => {
      const result = await queryCnSearch(
        config,
        parseSearchApiQuery(
          new URLSearchParams({
            q: 'joinChannel',
            platform: 'client-cpp',
            product: 'rtc',
            type,
          }),
        ),
      );
      const hits = result.groups.flatMap((group) => group.sections);
      for (const overload of ['1/2', '2/2']) {
        expect(hits).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              sectionTitle: `joinChannel [${overload}]`,
              url: expect.stringMatching(
                /^\/api-reference\/rtc\/cpp-all-platforms\/channel#.+$/,
              ),
              platform: ['cpp-all-platforms', 'windows'],
            }),
          ]),
        );
      }
    },
  );

  it.each([
    ['RtmConfig', 'android', rtmAndroid, true],
    ['RtmConfig', 'server-java', rtmAndroid, false],
    ['RtmConfig', 'client-cpp', rtmCpp, true],
    ['RtmConfig', 'cpp-all-platforms', rtmCpp, false],
    ['RtmConfig', 'server-cpp', rtmCpp, false],
    ['RtmConfig', 'cpp', rtmCpp, false],
    ['AdjustUserPlaybackSignalVolume', 'windows', rtcCsharp, true],
    ['AdjustUserPlaybackSignalVolume', 'csharp', rtcCsharp, true],
    ['AdjustUserPlaybackSignalVolume', 'android', rtcCsharp, false],
    ['useLocalMicrophoneTrack', 'react', rtcReact, true],
    ['useLocalMicrophoneTrack', 'web', rtcReact, false],
  ] as const)(
    '%s with %s filters %s (included: %s)',
    async (q, platform, url, included) => {
      const result = await queryCnSearch(
        config,
        parseSearchApiQuery(new URLSearchParams({ q, platform, type: 'api' })),
      );
      expect(
        result.groups.some(
          (group) =>
            group.pageUrl === url &&
            group.sections.some((section) => section.sectionTitle === q),
        ),
      ).toBe(included);
    },
  );

  it.each([
    ['RtmConfig', 'all', rtmCpp],
    ['RtmConfig', 'api', rtmCpp],
    ['RtmConfig', 'all', `${rtmGuides[0]}/cpp`],
    ...rtmGuides.map((path) => ['RtmConfig', 'docs', `${path}/cpp`] as const),
    ['C++', 'docs', `${rtmGuides[1]}/cpp`],
    ['getUserOnlineStatus', 'faq', rtmFaq],
    ['getUserOnlineStatus', 'all', rtmFaq],
  ] as const)(
    'finds %s in %s at %s only for client C++',
    async (q, type, url) => {
      for (const platform of ['client-cpp', 'cpp', 'server-cpp']) {
        const result = await queryCnSearch(
          config,
          parseSearchApiQuery(
            new URLSearchParams({ q, type, platform, product: 'rtm' }),
          ),
        );
        expect(
          result.groups.some((group) => group.pageUrl === url),
          platform,
        ).toBe(platform === 'client-cpp');
      }
    },
  );

  it('keeps C++ language navigation within the selected SDK', async () => {
    const result = await queryCnSearch(
      config,
      parseSearchApiQuery(
        new URLSearchParams({ q: 'C++', platform: 'cpp', type: 'api' }),
      ),
    );
    expect(result.groups.some((group) => group.pageUrl === serverCpp)).toBe(
      true,
    );
    expect(result.groups.some((group) => group.pageUrl === cppWatermark)).toBe(
      false,
    );
  });

  it.each([
    'joinChannel',
    'renewToken',
    'setClientRole',
    'audioScenario',
    'join',
    'create_client',
  ])(
    'uses actual symbol evidence and guide structure for every casing of %s',
    async (name) => {
      for (const q of [name, name.toLowerCase(), name.toUpperCase()]) {
        const all = await queryCnSearch(config, parseSearchPageState({ q }));
        expect(all.groups[0]?.pageUrl).toBe(
          '/api-reference/rtc/android/channel',
        );
        const docs = await search(q, 1, 'android');
        const urls = docs.groups.map((group) => group.pageUrl);
        const positions = ['usage', 'example', 'reference'].map((role) =>
          urls.indexOf(`${base}/${name}-${role}/android`),
        );
        // Other fixtures can legitimately explain the same API. Compare the
        // three roles without requiring unrelated real usage to disappear.
        expect(positions.every((position) => position >= 0)).toBe(true);
        expect(positions[0]).toBeLessThan(positions[1]);
        expect(positions[1]).toBeLessThan(positions[2]);
      }
    },
  );

  it.each(['code', 'highlight'])(
    'cleans engine-highlighted directives from legacy summaries and content fallbacks (%s)',
    async (q) => {
      const response = await fetch(
        `${config.host}/indexes/${config.indexUid}/search`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            q,
            limit: 100,
            attributesToHighlight: ['content', 'summary'],
            highlightPreTag: '<mark>',
            highlightPostTag: '</mark>',
          }),
        },
      );
      expect(response.ok).toBe(true);
      const raw = await response.json();
      const result = await search(q);
      for (const field of ['content', 'summary']) {
        const id = `highlighted-directive-${field}`;
        const engineHit = raw.hits.find(
          (hit: { sourceId: string }) => hit.sourceId === id,
        );
        expect(engineHit?._formatted[field]).toContain('[!');
        expect(engineHit?._formatted[field]).toContain(`<mark>${q}</mark>`);
        const actual = result.groups
          .flatMap((group) => group.sections)
          .find((hit) => hit.sourceId === id);
        expect(
          actual?.highlights?.content.map((part) => part.text).join(''),
        ).toBe('renewToken(); 正常 code highlight 说明。');
        expect(
          actual?.highlights?.content.filter((part) => part.highlighted),
        ).toEqual([{ text: q, highlighted: true }]);
      }
    },
  );

  it('finds product actions phrased as questions without ignoring conflicting filters or unknown conditions', async () => {
    for (const q of ['RTM 怎么登录', '怎么登录 RTM', '实时消息如何登录？']) {
      const result = await queryCnSearch(config, parseSearchPageState({ q }));
      expect(result.groups[0]?.pageUrl).toBe('/realtime-media/rtm/build/login');
    }
    const conflict = await queryCnSearch(
      config,
      parseSearchPageState({ q: 'RTM 怎么登录', product: 'rtc' }),
    );
    expect(conflict.groups.some((group) => group.product === 'rtm')).toBe(
      false,
    );
    expect((await search('RTM 怎么登录不存在的服务器987')).groups).toHaveLength(
      0,
    );
  });

  it('keeps a silent-call question aligned with its troubleshooting FAQ', async () => {
    const result = await queryCnSearch(
      config,
      parseSearchPageState({ q: '加入频道后没有声音该怎么办' }),
    );
    expect(result.groups[0]?.pageUrl).toBe('/reference/faq/audio/no-audio');
    expect(
      (await search('加入频道后无声但只在未知设备987上发生怎么办')).groups,
    ).toHaveLength(0);
  });

  it('finds maintained first-use tutorials and deduplicates their platform variants before paging', async () => {
    const result = await queryCnSearch(
      config,
      parseSearchPageState({ q: '快速开始' }),
    );
    expect(result.groups.map((g) => g.title)).toEqual(
      expect.arrayContaining([
        '实现音视频互动',
        '使用 RESTful API 实现对话式 AI 引擎',
        '开始录制音视频',
      ]),
    );
    expect(
      result.groups.filter((g) => g.title === '实现音视频互动'),
    ).toHaveLength(1);
    expect((await search('对话式 AI 快速开始')).groups[0].product).toBe(
      'conversational-ai',
    );
    expect((await search('本地服务端录制 快速开始')).groups[0].product).toBe(
      'local-server-recording',
    );
  });
  it('resolves product actions and bounded Chinese troubleshooting without loosening unknown terms', async () => {
    expect((await search('实时消息 登录')).groups[0].title).toBe('登录服务');
    expect((await search('实时消息 发送消息')).groups[0].title).toBe(
      '发送消息',
    );
    const result = await queryCnSearch(
      config,
      parseSearchPageState({ q: '加入频道后听不到对方声音怎么办' }),
    );
    expect(result.groups[0].pageUrl).toBe('/reference/faq/audio/no-audio');
    expect((await search('外星通话无声未知故障怎么办')).groups).toEqual([]);
  });
  it('keeps complete product acronyms separate and does not confuse obfuscation with mixing', async () => {
    const rtmResults = (await search('rtm')).groups.map(
      (group) => group.pageUrl,
    );
    expect(rtmResults[0]).toBe('/realtime-media/rtm');
    expect(
      rtmResults.every(
        (url) =>
          url === '/realtime-media/rtm' ||
          url.startsWith('/realtime-media/rtm/'),
      ),
    ).toBe(true);
    const rtmpResults = (await search('rtmp')).groups.map(
      (group) => group.pageUrl,
    );
    expect(rtmpResults[0]).toBe('/realtime-media/rtmp-gateway');
    // The real RTM quick start also documents an RTMP URL.
    expect(rtmpResults.filter((url) => url !== `${rtmGuides[0]}/cpp`)).toEqual([
      '/realtime-media/rtmp-gateway',
    ]);
    expect(
      (await search('混淆')).groups
        .flatMap((group) => group.sections)
        .map((hit) => hit.sectionTitle),
    ).toContain('防止代码混淆');
    expect((await search('simulcast')).groups[0].sections[0].sectionTitle).toBe(
      '双流模式',
    );
    expect(
      (await search('simulcast')).groups
        .flatMap((group) => group.sections)
        .map((hit) => hit.sectionTitle),
    ).not.toContain('Simulator 排查');
  });

  it('keeps mixed-case RTM exact when product filters leave no guide matches', async () => {
    for (const q of ['RTM', 'rTm', 'rtM']) {
      for (const type of ['all', 'docs']) {
        const result = await queryCnSearch(
          config,
          parseSearchPageState({ q, type, product: 'rtmp-gateway', page: 1 }),
        );
        expect(result.totalHits, `${q}/${type}`).toBe(0);
        expect(result.groups, `${q}/${type}`).toEqual([]);
      }
    }
  });

  it('separates bare code obfuscation from ordinary confusion without losing technical contexts', async () => {
    const hits = (await search('混淆')).groups.flatMap(
      (group) => group.sections,
    );
    const titles = hits.map((hit) => hit.sectionTitle);
    expect(titles).toEqual(
      expect.arrayContaining([
        '防止代码混淆',
        'R8/ProGuard 混淆规则配置优化',
        '关闭与状态记录',
        '问题修复',
        '创建项目',
      ]),
    );
    expect(titles).not.toContain('开发注意事项');
    expect(titles).not.toContain('登录即时通讯');
    expect(titles).not.toContain('混音');
    const setup = hits.find((hit) => hit.sectionTitle === '创建项目');
    expect(
      setup?.highlights.content.some(
        (part) => part.highlighted && part.text.includes('混淆'),
      ),
    ).toBe(true);
    expect((await search('bps 混淆')).groups[0].sections[0].sectionTitle).toBe(
      '开发注意事项',
    );
    expect(
      (await search('RTC Token 混淆')).groups[0].sections[0].sectionTitle,
    ).toBe('登录即时通讯');
  });

  it('uses the canonical cloud recording intent while retaining explicit container searches', async () => {
    const urls = (await search('云录制')).groups.map((group) => group.pageUrl);
    expect(urls.slice(0, 2)).toEqual([
      '/realtime-media/cloud-recording',
      '/realtime-media/cloud-recording/get-started/start',
    ]);
    expect(
      (await search('云录制 Web')).groups.map((group) => group.pageUrl),
    ).toEqual(
      (await search('云端录制 Web')).groups.map((group) => group.pageUrl),
    );
    expect((await search('云容器部署录制 SDK')).groups[0].pageUrl).toBe(
      '/realtime-media/local-server-recording/build/container',
    );
  });

  it('retains incomplete acronym discovery and explicit release-version intent', async () => {
    expect(
      (await search('RTC')).groups
        .flatMap((group) => group.sections)
        .map((hit) => hit.sectionTitle),
    ).toContain('RtcConnection');
    expect((await search('rt')).groups.map((group) => group.pageUrl)).toEqual(
      expect.arrayContaining([
        '/realtime-media/rtm',
        '/realtime-media/rtmp-gateway',
      ]),
    );
    expect((await search('simulcast 4.6.0')).groups[0].pageUrl).toBe(
      '/realtime-media/rtc/reference/release-notes/electron',
    );
  });

  it('includes non-default platform content in full and quick-search overview queries', async () => {
    const full = await search('enableBrowserAudio');
    const overview = await queryCnSearch(
      config,
      parseSearchPageState({ q: 'enableBrowserAudio' }),
    );
    for (const result of [full, overview]) {
      expect(result.totalHits).toBe(1);
      expect(result.groups[0]).toMatchObject({
        pageUrl: '/realtime-media/rtc/releases/web',
        sections: [
          {
            url: '/realtime-media/rtc/releases/web#receive',
            headingPath: ['发版说明', 'v3.2', '新增特性', '自动接收'],
          },
        ],
      });
    }
    expect((await search('enableBrowserAudio', 1, 'android')).totalHits).toBe(
      0,
    );
    expect((await search('enableBrowserAudio', 1, 'web')).totalHits).toBe(1);
  });

  it('deduplicates equivalent platform chapters before counting and pagination', async () => {
    const first = await search('sharedMarker');
    const second = await search('sharedMarker', 2);
    expect(first.totalHits).toBe(25);
    expect(first.totalPages).toBe(2);
    const firstSections = first.groups.flatMap((group) => group.sections);
    const secondSections = second.groups.flatMap((group) => group.sections);
    expect(firstSections).toHaveLength(20);
    expect(secondSections).toHaveLength(5);
    expect(
      new Set(
        [...firstSections, ...secondSections].map((hit) => hit.sectionTitle),
      ).size,
    ).toBe(25);
    expect((await search('sharedMarker', 1, 'web')).totalHits).toBe(25);
  });

  it('paginates document groups before returning best sections, without repeating documents', async () => {
    for (const platform of [undefined, 'web']) {
      const pages = [];
      for (const page of [1, 2, 3, 4]) {
        pages.push(
          await queryCnSearch(config, {
            ...parseSearchPageState({
              q: 'groupPaginationMarker',
              type: 'all',
              platform,
              page,
            }),
            pageSize: 5,
          }),
        );
      }
      expect(pages.map((page) => page.groups.length)).toEqual([5, 5, 1, 0]);
      expect(pages[0]).toMatchObject({
        totalHits: 11,
        totalPages: 3,
        pageSize: 5,
        paginationUnit: 'groups',
      });
      const groups = pages.flatMap((page) => page.groups);
      expect(new Set(groups.map((group) => group.groupKey)).size).toBe(11);
      expect(groups.every((group) => group.sections.length === 1)).toBe(true);
      if (platform)
        expect(groups.every((group) => group.pageUrl.endsWith('/web'))).toBe(
          true,
        );
    }
  });

  it('preserves same-name platform chapters with different instructions', async () => {
    const result = await search('setupMarker');
    expect(result.totalHits).toBe(2);
    expect(result.groups[0].sections.map((hit) => hit.url).sort()).toEqual([
      `${base}/android#setup`,
      `${base}/web#setup`,
    ]);
  });

  it('matches the release and identifier together without silently dropping query terms', async () => {
    expect((await search('v3.2 enableBrowserAudio')).totalHits).toBe(1);
    expect((await search('3.2 enableBrowserAudio')).totalHits).toBe(1);
    expect((await search('v3.2 nonexistentIdentifier')).totalHits).toBe(0);
  });
});
