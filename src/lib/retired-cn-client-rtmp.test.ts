import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ApiCenterMigrationRun } from '../../scripts/lib/api-center/migration-framework.mjs';
import {
  filterRetiredCnClientRtmpMetadata,
  isRetiredCnClientRtmpLink,
  stripRetiredCnClientRtmpMarkdown,
} from './retired-cn-client-rtmp.mjs';
import {
  hasRetiredCnDocsUnder,
  isRetiredCnDocsPath,
  isRetiredCnLegacyDocsPath,
} from './retired-cn-docs.mjs';

describe('Chinese client RTMP retirement', () => {
  it.each([
    '/zh-CN/api-reference/rtc/android/cloud-media-relay/media-push',
    '/zh-CN/api-reference/rtc/android/4.6.0/cloud-media-relay/media-push.md',
    'zh-CN/api-reference/rtc/ios/(current)/class-livetranscoding.mdx',
    '/zh-CN/api-reference/rtc/unity/5.0.0/class-livetranscoding',
    '/zh-CN/api-reference/rtc/web/interfaces/livestreamingtranscodingimage',
    '/zh-CN/api-reference/rtc/web/4.26.0/interfaces/livestreamingtranscodingconfig',
    '/zh-CN/api-reference/rtc/react-sdk/web-sdk/interfaces/livestreamingtranscodingconfig',
  ])('blocks current, archived, and future client page forms: %s', (path) => {
    expect(isRetiredCnDocsPath(path)).toBe(true);
  });

  it.each([
    '/zh-CN/realtime-media/media-push',
    '/zh-CN/api-reference/rtc-server-sdk/java/class-livetranscoding',
    '/zh-CN/api-reference/rtc/unreal-cpp/cloud-media-relay/cdn-streaming',
    '/zh-CN/api-reference/rtc/web/interfaces/iagorartcclient',
    '/en/api-reference/rtc/android/cloud-media-relay/media-push',
    '/zh-CN/api-reference/rtc/android/class-localtranscoderconfiguration',
  ])(
    'preserves other products, shared client pages, and English: %s',
    (path) => {
      expect(isRetiredCnDocsPath(path)).toBe(false);
    },
  );

  it('inspects future version directories rather than admitting a broad collection glob', () => {
    expect(hasRetiredCnDocsUnder('zh-CN/api-reference/rtc/android/5.0.0')).toBe(
      true,
    );
    expect(hasRetiredCnDocsUnder('en/api-reference/rtc')).toBe(false);
  });

  it('blocks old deep links without blocking the shared Web client or server APIs', () => {
    expect(
      isRetiredCnLegacyDocsPath('/api-ref/rtc/windows/API/toc_media_push.html'),
    ).toBe(true);
    expect(
      isRetiredCnLegacyDocsPath(
        '/api-ref/rtc/javascript/interfaces/livestreamingtranscodingconfig',
      ),
    ).toBe(true);
    expect(
      isRetiredCnLegacyDocsPath(
        '/api-ref/rtc/javascript/interfaces/iagorartcclient',
      ),
    ).toBe(false);
    expect(
      isRetiredCnLegacyDocsPath(
        '/api-ref/rtc-server-sdk/java/class_livetranscoding',
      ),
    ).toBe(false);
  });

  it('removes an event and only its overload while keeping unrelated event overloads and aliases', () => {
    const source = `## Events

<a id="event_live_streaming_error"></a>

### live-streaming-error

An obsolete event.

<a id="event_user_published"></a>

### user-published

A supported event.

### on

#### on [19/29]

<ApiSignature>
on(event: "live-streaming-error", listener: Handler): void
</ApiSignature>

#### on [21/29]

<ApiSignature>
on(event: "user-published", listener: Handler): void
</ApiSignature>
`;
    const { body } = stripRetiredCnClientRtmpMarkdown(
      source,
      'content/docs/zh-CN/api-reference/rtc/web/interfaces/iagorartcclient.mdx',
    );
    expect(body).not.toContain('live-streaming-error');
    expect(body).not.toContain('event_live_streaming_error');
    expect(body).toContain('id="event_user_published"');
    expect(body).toContain('on [21/29]');
    expect(body).toContain('user-published');
  });

  it('removes only the recommendation sentence from shared watermark documentation', () => {
    const source =
      '向本地视频流添加水印。仅向 CDN 推流添加水印时，请用 [startRtmpStreamWithTranscoding](/zh-CN/api-reference/rtc/android/cloud-media-relay/media-push#method)。另有独立注意事项。';
    const { body } = stripRetiredCnClientRtmpMarkdown(
      source,
      'content/docs/zh-CN/api-reference/rtc/android/(current)/video/watermark.mdx',
    );
    expect(body).toBe('向本地视频流添加水印。另有独立注意事项。');
    const plain =
      '保留本地水印说明。如果只向 CDN 添加水印，请参见 `startRtmpStreamWithTranscoding:` 方法。';
    expect(
      stripRetiredCnClientRtmpMarkdown(
        plain,
        'content/docs/zh-CN/api-reference/rtc/ios/(current)/video/watermark.mdx',
      ).body,
    ).toBe('保留本地水印说明。');
  });

  it('keeps current guides free of callable client RTMP recommendations while retaining service contracts', () => {
    for (const path of [
      'content/docs/zh-CN/realtime-media/rtc/reference/after-migrate.mdx',
      'content/docs/zh-CN/realtime-media/rtc/reference/migration-guide.mdx',
      'content/docs/zh-CN/realtime-media/rtc/reference/error-code.mdx',
      'content/docs/zh-CN/realtime-media/usage-analytics/build/analyze-call-data/basic.mdx',
      'content/docs/zh-CN/realtime-media/usage-analytics/build/monitor-call-quality/monitor.mdx',
    ])
      expect(readFileSync(path, 'utf8')).not.toMatch(
        /startRtmpStream|stopRtmpStream|updateRtmpTranscoding|startLiveStreaming|stopLiveStreaming|setLiveTranscoding/,
      );
    expect(
      readFileSync(
        'content/docs/zh-CN/realtime-media/media-push/reference/billing.mdx',
        'utf8',
      ),
    ).toContain('1920 × 1080');
    expect(
      readFileSync(
        'content/docs/zh-CN/realtime-media/usage-analytics/build/analyze-call-data/basic.mdx',
        'utf8',
      ),
    ).toContain('SDK API_Raw mode');
  });

  it('keeps historical release facts and removes links to retired details', () => {
    const source =
      '修复了 [stopRtmpStream](/zh-CN/api-reference/rtc/android/cloud-media-relay/media-push#method) 的问题。';
    expect(
      stripRetiredCnClientRtmpMarkdown(
        source,
        'content/docs/zh-CN/realtime-media/rtc/reference/release-notes.mdx',
      ).body,
    ).toBe('修复了 stopRtmpStream 的问题。');
  });

  it('removes a restored streaming module tab without changing other integrations', () => {
    const source = `SDK 提供多个模块，例如实时审核、跨频道连麦、旁路推流等，以满足不同业务场景的需求。

<TabsList>
<TabsTrigger value="跨频道连麦">跨频道连麦</TabsTrigger>
<TabsTrigger value="旁路推流">旁路推流</TabsTrigger>
</TabsList>
<TabsContent value="跨频道连麦">
AgoraRTC.use(ChannelMediaRelayService);
</TabsContent>
<TabsContent value="旁路推流">
调用 AgoraRTC.use，传入 LiveStreamingService。
\`\`\`javascript
import { LiveStreamingService } from "agora-rtc-sdk-ng/services/live-streaming";
AgoraRTC.use(LiveStreamingService);
\`\`\`
</TabsContent>`;
    const path =
      'content/docs/zh-CN/realtime-media/rtc/build/optimize-and-operate/tree-shaking.mdx';
    const { body } = stripRetiredCnClientRtmpMarkdown(source, path);
    expect(body).not.toMatch(
      /LiveStreamingService|旁路推流|services\/live-streaming/,
    );
    expect(body).toContain('AgoraRTC.use(ChannelMediaRelayService)');
    expect(stripRetiredCnClientRtmpMarkdown(body, path).body).toBe(body);
    expect(
      stripRetiredCnClientRtmpMarkdown(source, path.replace('zh-CN', 'en'))
        .body,
    ).toBe(source);
  });

  it('removes a restored client streaming example while retaining adjacent scenarios', () => {
    const source =
      '### 进阶场景\n\n#### 旁路推流\n\n* 加入频道后添加rtmp推流地址\n* 移除推流地址\n\n#### 插入媒体流\n\n保留其他示例。';
    const path = 'content/docs/zh-CN/reference/demo/rtc-sdk-api-example.mdx';
    const { body } = stripRetiredCnClientRtmpMarkdown(source, path);
    expect(body).not.toMatch(/旁路推流|rtmp推流地址|移除推流地址/);
    expect(body).toContain('#### 插入媒体流');
    expect(body).toContain('保留其他示例。');
    expect(stripRetiredCnClientRtmpMarkdown(body, path).body).toBe(body);
    expect(
      stripRetiredCnClientRtmpMarkdown(
        source,
        'content/docs/zh-CN/realtime-media/media-push/example.mdx',
      ).body,
    ).toBe(source);
  });

  it('uses event aliases and leaves unrelated client methods linkable', () => {
    expect(
      isRetiredCnClientRtmpLink(
        '/zh-CN/api-reference/rtc/web/interfaces/iagorartcclient#event_live_streaming_error',
      ),
    ).toBe(true);
    expect(
      isRetiredCnClientRtmpLink(
        '/zh-CN/api-reference/rtc/web/interfaces/iagorartcclient#join',
      ),
    ).toBe(false);
  });

  it('cleans regenerated sidebar groups and labels while retaining adjacent capabilities', () => {
    const input = {
      pages: [
        {
          type: 'group',
          title: '媒体流云分发',
          pages: [
            'cloud-media-relay/channel-media-relay',
            'cloud-media-relay/media-push',
            'cloud-media-relay/cdn-streaming',
          ],
        },
      ],
      sidebarLabels: {
        '/zh-CN/api-reference/rtc/android/cloud-media-relay/media-push':
          '旁路推流',
        '/zh-CN/api-reference/rtc/android/channel': '频道',
      },
    };
    const output = filterRetiredCnClientRtmpMetadata(
      input,
      'content/docs/zh-CN/api-reference/rtc/android/(current)/meta.json',
    );
    expect(output.pages[0].pages).toEqual([
      'cloud-media-relay/channel-media-relay',
      'cloud-media-relay/cdn-streaming',
    ]);
    expect(Object.keys(output.sidebarLabels)).toEqual([
      '/zh-CN/api-reference/rtc/android/channel',
    ]);
    expect(input.pages[0].pages).toHaveLength(3);
  });

  it('sanitizes legacy input at the actual MDX importer boundary and excludes retired page imports', () => {
    const run = new ApiCenterMigrationRun({
      repoRoot: process.cwd(),
      manifest: {},
      previous: { files: [] },
    });
    const page = (targetPath: string) => ({
      requestedUrl:
        'https://doc.shengwang.cn/api-ref/rtc/javascript/interfaces/iagorartcclient',
      sourceResolution: {
        targetPath,
        type: 'generated-html',
        generator: 'typedoc',
        sourcePath: 'html-docs/rtc/Web/interfaces/iagorartcclient.html',
      },
    });
    const imported = run.planMdx({
      page: page(
        'content/docs/zh-CN/api-reference/rtc/web/interfaces/iagorartcclient.mdx',
      ),
      title: 'Client',
      description: undefined,
      extraFrontmatter: undefined,
      body: '### startLiveStreaming\n\nOld method.\n\n### join\n\nKeep this method.',
    });
    if (!imported)
      throw new Error('The shared Web client must remain published');
    expect(imported.contents.toString()).not.toContain('startLiveStreaming');
    expect(imported.contents.toString()).toContain('### join');
    expect(
      run.planMdx({
        page: page(
          'content/docs/zh-CN/api-reference/rtc/android/(current)/cloud-media-relay/media-push.mdx',
        ),
        title: 'RTMP',
        description: undefined,
        extraFrontmatter: undefined,
        body: 'Old standalone documentation.',
      }),
    ).toBeNull();
    expect(run.auditResults.at(-1)).toMatchObject({ status: 'excluded' });
  });

  it('is idempotent on complete real Web source and preserves unrelated methods', () => {
    const path =
      'content/docs/zh-CN/api-reference/rtc/web/(current)/interfaces/iagorartcclient.mdx';
    const source = readFileSync(path, 'utf8');
    const first = stripRetiredCnClientRtmpMarkdown(source, path).body;
    expect(first).not.toMatch(
      /(?:setLiveTranscoding|startLiveStreaming|stopLiveStreaming|live-streaming-error|live-streaming-warning)/,
    );
    expect(first).toContain('### join');
    expect(first).toContain('### publish');
    expect(stripRetiredCnClientRtmpMarkdown(first, path).body).toBe(first);
  });
});
