import { describe, expect, it, vi } from 'vitest';
import { createOramaDocsClient } from './orama-client';

describe('createOramaDocsClient', () => {
  it('keeps both documentation releases searchable with distinct URLs', async () => {
    const client = createOramaDocsClient({
      pages: [
        {
          title: 'Widget baseline',
          content: 'widgetbaseline',
          url: '/en/api-reference/versioning-demo/v1/widgets',
        },
        {
          title: 'Widget preview',
          content: 'widgetpreview',
          url: '/en/api-reference/versioning-demo/v2/list-widgets',
        },
      ],
    });
    expect(await client.search('widget')).toHaveLength(2);
    expect((await client.search('widgetbaseline'))[0]?.url).toBe(
      '/en/api-reference/versioning-demo/v1/widgets',
    );
    expect((await client.search('widgetpreview'))[0]?.url).toBe(
      '/en/api-reference/versioning-demo/v2/list-widgets',
    );
  });
  it('builds a page snapshot once across concurrent platform searches', async () => {
    const readContent = vi.fn(() => 'shared-token');
    const pages = [
      {
        title: 'Calls',
        url: '/en/calls',
        platform: ['web'],
        get content() {
          return readContent();
        },
      },
    ];
    const searchWeb = createOramaDocsClient({ pages, platform: 'web' });
    const searchAndroid = createOramaDocsClient({ pages, platform: 'android' });
    const [web, android] = await Promise.all([
      searchWeb.search('shared-token'),
      searchAndroid.search('shared-token'),
    ]);
    expect(web.map((hit) => hit.url)).toEqual(['/en/calls']);
    expect(android).toEqual([]);
    expect(readContent).toHaveBeenCalledTimes(1);
    await createOramaDocsClient({ pages: [...pages] }).search('shared-token');
    expect(readContent).toHaveBeenCalledTimes(2);
  });

  it('finds Chinese documentation by body text', async () => {
    const client = createOramaDocsClient({
      pages: [
        {
          content: '了解如何启动和管理云端录制服务。',
          description: '云端录制概览',
          title: '云端录制',
          url: '/zh-CN/realtime-media/cloud-recording',
        },
        {
          content: '使用实时音视频 SDK 加入频道。',
          title: '实时音视频',
          url: '/zh-CN/realtime-media/video',
        },
      ],
    });

    await expect(client.search('管理录制')).resolves.toEqual([
      expect.objectContaining({
        title: '云端录制',
        url: '/zh-CN/realtime-media/cloud-recording',
      }),
    ]);
  });

  it('returns the page-tree breadcrumbs as the rendered result path', async () => {
    const client = createOramaDocsClient({
      pages: [
        {
          breadcrumbs: ['RTC', 'Voice Calling', 'Reference'],
          content: 'Voice pricing details',
          title: 'Pricing',
          url: '/en/realtime-media/voice/reference/pricing',
        },
      ],
    });

    await expect(client.search('pricing')).resolves.toEqual([
      expect.objectContaining({
        path: ['RTC', 'Voice Calling', 'Reference'],
      }),
    ]);
  });

  it('applies the same product and platform scope as the docs search UI', async () => {
    const client = createOramaDocsClient({
      pages: [
        {
          content: '快速开始',
          platform: ['android'],
          product: 'video',
          title: 'Android 视频通话',
          url: '/zh-CN/realtime-media/video/quickstart',
        },
        {
          content: '快速开始',
          platform: ['ios'],
          product: 'voice',
          title: 'iOS 语音通话',
          url: '/zh-CN/realtime-media/voice/quickstart',
        },
      ],
      platform: 'android',
      scope: { field: 'product', value: 'video' },
    });

    await expect(client.search('快速开始')).resolves.toEqual([
      expect.objectContaining({
        title: 'Android 视频通话',
      }),
    ]);
  });
});
