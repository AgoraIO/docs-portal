import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadDocsPagePayload } from './docs-page.server';

type SidebarNode = {
  activePathOpen?: boolean;
  children?: SidebarNode[];
  defaultOpen?: boolean;
  external?: boolean;
  href?: string;
  linked?: boolean;
  search?: Record<string, string>;
  title?: string;
  type: string;
  url?: string;
};

function matchesApiUrl(childUrl: string, target: string) {
  const pathname = childUrl.split(/[?#]/, 1)[0];
  return pathname === target || pathname.startsWith(`${target}/`);
}

const zhCnServiceApiEntries = [
  ['ai', [], '服务端 API', '/zh-CN/api-reference/api-ref/conversational-ai'],
  ['realtime-media', ['rtc'], '服务端 API', '/zh-CN/api-reference/api-ref/rtc'],
  [
    'realtime-media',
    ['rtm'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/signaling/publish',
  ],
  [
    'realtime-media',
    ['cloud-recording'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/cloud-recording',
  ],
  [
    'realtime-media',
    ['transcoding'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/cloud-transcoding',
  ],
  [
    'realtime-media',
    ['media-push'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/media-push',
  ],
  [
    'realtime-media',
    ['media-pull'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/media-pull',
  ],
  [
    'realtime-media',
    ['rtmp-gateway'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/rtmp-gateway',
  ],
  [
    'realtime-media',
    ['speech-to-text'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/speech-to-text',
  ],
  [
    'realtime-media',
    ['usage-analytics'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/agora-analytics',
  ],
  [
    'realtime-media',
    ['whiteboard', 'whiteboard-sdk'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/whiteboard/restful',
  ],
  [
    'realtime-media',
    ['whiteboard', 'fastboard-sdk'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/whiteboard/restful',
  ],
  [
    'realtime-media',
    ['ppt-transcoding'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/ppt-conversion-service',
  ],
  [
    'realtime-media',
    ['meeting'],
    '服务端 API',
    '/zh-CN/api-reference/meeting/restful/api/create-room',
  ],
  [
    'solutions',
    ['online-ktv', 'ktv-scenario'],
    '服务端 API',
    '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center',
  ],
  [
    'solutions',
    ['online-ktv', 'online-ktv-sdk'],
    '服务端 API',
    '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center',
  ],
  [
    'solutions',
    ['voip-call'],
    '服务端 API',
    '/zh-CN/api-reference/api-ref/voip-callkit/call-mini-app',
  ],
] as const;

function findSection(
  nodes: SidebarNode[],
  titles: string[],
): SidebarNode | undefined {
  for (const node of nodes) {
    if (node.type === 'section' && node.title && titles.includes(node.title)) {
      return node;
    }

    if (node.children) {
      const found = findSection(node.children, titles);
      if (found) {
        return found;
      }
    }
  }

  return undefined;
}

function findSections(nodes: SidebarNode[], titles: string[]): SidebarNode[] {
  const sections: SidebarNode[] = [];

  for (const node of nodes) {
    if (node.type === 'section' && node.title && titles.includes(node.title)) {
      sections.push(node);
    }

    if (node.children) {
      sections.push(...findSections(node.children, titles));
    }
  }

  return sections;
}

function findTopLevelSection(
  nodes: SidebarNode[],
  titles: string[],
): SidebarNode | undefined {
  return nodes.find(
    (node) =>
      node.type === 'section' && node.title && titles.includes(node.title),
  );
}

function collectUrls(nodes: SidebarNode[]): string[] {
  return nodes.flatMap((node) => [
    ...(node.url ? [node.url] : []),
    ...collectUrls(node.children ?? []),
  ]);
}

function collectTitles(nodes: SidebarNode[]): string[] {
  return nodes.flatMap((node) => [
    ...(node.title ? [node.title] : []),
    ...collectTitles(node.children ?? []),
  ]);
}

async function loadSidebar(
  locale: 'en' | 'zh-CN',
  tab: string,
  slugs: readonly string[],
) {
  const payload = await loadDocsPagePayload(locale, tab, [...slugs]);

  if (!payload || 'redirectUrl' in payload) {
    throw new Error(
      `expected docs payload for /${locale}/${tab}/${slugs.join('/')}`,
    );
  }

  return payload.sidebar as SidebarNode[];
}

// These integration tests load the real MDX/OpenAPI graph under parallel suite load.
describe('product API reference sidebar links', { timeout: 30_000 }, () => {
  it('keeps the external IM entry external in the realtime media overview sidebar', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', ['overview']);
    const im = findNode(sidebar, '即时通讯 IM');

    expect(im).toMatchObject({
      external: true,
      href: 'https://im.shengwang.cn',
      title: '即时通讯 IM',
      type: 'page',
      url: 'https://im.shengwang.cn',
    });
  });

  it.each([
    ['rtc', '/zh-CN/api-reference/api-ref/rtc'],
    ['rtm', '/zh-CN/api-reference/api-ref/signaling/publish'],
    ['speech-to-text', '/zh-CN/api-reference/api-ref/speech-to-text'],
    ['cloud-recording', '/zh-CN/api-reference/api-ref/cloud-recording'],
    ['transcoding', '/zh-CN/api-reference/api-ref/cloud-transcoding'],
    ['usage-analytics', '/zh-CN/api-reference/api-ref/agora-analytics'],
    ['media-push', '/zh-CN/api-reference/api-ref/media-push'],
    ['media-pull', '/zh-CN/api-reference/api-ref/media-pull'],
    ['rtmp-gateway', '/zh-CN/api-reference/api-ref/rtmp-gateway'],
  ])(
    'reads the service API leaf from the Chinese %s realtime-media metadata',
    async (productSlug, url) => {
      const sidebar = await loadSidebar('zh-CN', 'realtime-media', [
        productSlug,
      ]);
      const reference = findSection(sidebar, ['参考', '参考信息']);

      const restApiNode = reference?.children?.find(
        (child) => child.title === '服务端 API',
      );

      expect(restApiNode).toMatchObject({
        collapsible: true,
        defaultOpen: false,
        title: '服务端 API',
        type: 'section',
      });
      expect(
        collectUrls(restApiNode?.children ?? []).some((childUrl) =>
          matchesApiUrl(childUrl, url),
        ),
      ).toBe(true);
    },
  );

  it.each([
    ['ai', [], 'conversational-ai'],
    ['realtime-media', ['rtc'], 'rtc'],
    ['realtime-media', ['rtm'], 'rtm'],
    ['realtime-media', ['rtsa'], 'rtsa'],
    ['realtime-media', ['whiteboard', 'whiteboard-sdk'], 'whiteboard'],
    ['realtime-media', ['meeting'], 'meeting'],
    ['solutions', ['art-class'], 'online-art-teaching'],
    ['solutions', ['online-ktv', 'online-ktv-sdk'], 'online-ktv'],
    ['solutions', ['online-music-class'], 'online-music-teaching'],
    ['solutions', ['teleoperation'], 'teleoperation'],
  ])('adds the %s/%s client API link for %s', async (tab, slugs, productId) => {
    const sidebar = await loadSidebar('zh-CN', tab, slugs);
    const reference = findSection(sidebar, ['参考', '参考信息', '开发资源']);
    const clientApiNode = reference?.children?.find(
      (child) => child.title === '客户端 API',
    );

    if (productId === 'rtc') {
      expect(clientApiNode).toMatchObject({
        linked: true,
        title: '客户端 API',
        type: 'page',
      });
      expect(clientApiNode?.url).toMatch(
        /^\/zh-CN\/api-reference\/api(?:\?|$)/,
      );
      return;
    }

    expect(clientApiNode).toMatchObject({
      linked: true,
      search: {
        apiType: 'client',
        product: productId,
      },
      title: '客户端 API',
      type: 'page',
      url: '/zh-CN/api-reference/api',
    });
  });

  it('keeps the IM one-to-one guide free of legacy CallAPI recommendations', async () => {
    const sidebar = await loadSidebar('zh-CN', 'solutions', [
      'one-to-one-live',
    ]);
    const references = findSections(sidebar, ['参考', '参考信息']);

    expect(references).toHaveLength(1);
    for (const reference of references) {
      expect(
        reference.children?.filter((child) => child.title === '客户端 API'),
      ).toHaveLength(0);
      expect(
        reference.children?.some(
          (child) => child.title === '1v1 私密房 API 参考',
        ),
      ).toBe(false);
    }
    expect(JSON.stringify(sidebar)).not.toContain('one-to-one-live/rtm');
    expect(JSON.stringify(sidebar)).not.toContain(
      'one-to-one-live/custom-signaling',
    );
    expect(JSON.stringify(sidebar)).toContain(
      'one-to-one-live/build/integrate-callkit',
    );
  });

  it('adds the RTC client API link before its metadata service API link', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', ['rtc']);
    const reference = findSection(sidebar, ['参考', '参考信息', '开发资源']);
    const clientApiIndex =
      reference?.children?.findIndex((child) => child.title === '客户端 API') ??
      -1;
    const serviceApiIndex =
      reference?.children?.findIndex((child) => child.title === '服务端 API') ??
      -1;
    const clientApiNode = reference?.children?.[clientApiIndex];
    const serviceApiNode = reference?.children?.[serviceApiIndex];

    expect(clientApiIndex).toBeGreaterThanOrEqual(0);
    expect(serviceApiIndex).toBeGreaterThan(clientApiIndex);
    expect(clientApiNode).toMatchObject({
      linked: true,
      title: '客户端 API',
      type: 'page',
    });
    expect(clientApiNode?.url).toMatch(/^\/zh-CN\/api-reference\/api(?:\?|$)/);
    expect(serviceApiNode).toMatchObject({
      collapsible: true,
      defaultOpen: false,
      title: '服务端 API',
      type: 'section',
    });
    expect(serviceApiNode?.url).toBeUndefined();
    expect(collectUrls(serviceApiNode?.children ?? [])).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^\/zh-CN\/api-reference\/api-ref\/rtc\//),
      ]),
    );
  });

  it('marks only the Chinese product client API hub entry as linked', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', ['rtc']);
    const reference = findSection(sidebar, ['参考']);
    const clientApi = reference?.children?.find(
      (child) => child.title === '客户端 API',
    );

    expect(clientApi).toMatchObject({
      linked: true,
      title: '客户端 API',
      type: 'page',
    });
    expect(clientApi?.url).toMatch(/^\/zh-CN\/api-reference\/api(?:\?|$)/);
  });

  it('shows RTC server guides only under Reference > Server API', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', ['rtc']);
    const reference = findSection(sidebar, ['参考']);
    const serviceApi = findSection(reference?.children ?? [], ['服务端 API']);
    const allUrls = collectUrls(sidebar);
    const serviceUrls = collectUrls(serviceApi?.children ?? []);

    for (const slug of [
      'setup-and-access/call-api',
      'setup-and-access/http-basic-auth',
      'security-and-auth/channel-management',
      'security-and-auth/user-privilege',
      'optimize-and-operate/receive_webhook',
      'optimize-and-operate/online-user-status',
      'optimize-and-operate/rest-availability',
    ]) {
      const url = `/zh-CN/realtime-media/rtc/build/${slug}`;
      expect(serviceUrls.filter((entry) => entry === url)).toHaveLength(1);
      expect(allUrls.filter((entry) => entry === url)).toHaveLength(1);
      const payload = await loadDocsPagePayload('zh-CN', 'realtime-media', [
        'rtc',
        'build',
        ...slug.split('/'),
      ]);
      expect(payload).toMatchObject({ activePath: url });
      if (!payload || 'redirectUrl' in payload) {
        throw new Error(`expected a server guide payload for ${url}`);
      }
      const directReference = findSection(payload.sidebar, ['参考']);
      const directServiceApi = findSection(directReference?.children ?? [], [
        '服务端 API',
      ]);
      expect(collectUrls(directServiceApi?.children ?? [])).toContain(url);
      expect(
        collectUrls(payload.sidebar).filter((entry) => entry === url),
      ).toHaveLength(1);
    }
  });

  it.each(zhCnServiceApiEntries)(
    'embeds %s/%s %s as a collapsed API sidebar section',
    async (tab, slugs, title, url) => {
      const sidebar = await loadSidebar('zh-CN', tab, slugs);
      const entry = findSections(sidebar, [title]).find((section) =>
        collectUrls(section.children ?? []).some((childUrl) =>
          matchesApiUrl(childUrl, url),
        ),
      );

      expect(entry).toMatchObject({
        collapsible: true,
        ...(slugs[0] === 'meeting' ? {} : { defaultOpen: false }),
        title,
        type: 'section',
      });
      const childUrls = collectUrls(entry?.children ?? []);
      expect(childUrls.length).toBeGreaterThan(0);
      expect(childUrls.some((childUrl) => matchesApiUrl(childUrl, url))).toBe(
        true,
      );
    },
  );

  it('flattens the redundant RESTful API section for the Chinese RTM sidebar', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', ['rtm']);
    const serviceApi = findNode(sidebar, '服务端 API');

    expect(serviceApi).toMatchObject({
      collapsible: true,
      defaultOpen: false,
      type: 'section',
    });
    expect(
      serviceApi?.children?.some(
        (child) => child.type === 'section' && child.title === 'RESTful API',
      ),
    ).toBe(false);
    expect(collectUrls(serviceApi?.children ?? [])).toEqual(
      expect.arrayContaining([
        '/zh-CN/api-reference/api-ref/signaling/publish',
        '/zh-CN/api-reference/api-ref/signaling/receive',
      ]),
    );
  });

  it('hides the RTMP Gateway RESTful API landing page from the embedded sidebar', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', [
      'rtmp-gateway',
    ]);
    const serviceApi = findNode(sidebar, '服务端 API');
    const urls = collectUrls(serviceApi?.children ?? []);

    expect(urls).not.toContain(
      '/zh-CN/api-reference/api-ref/rtmp-gateway/restful',
    );
    expect(urls).toContain(
      '/zh-CN/api-reference/api-ref/rtmp-gateway/create-reset-template',
    );
  });

  it('keeps one service API group with unique cloud transcoding entries', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', [
      'transcoding',
    ]);
    const serviceApis = findSections(sidebar, ['服务端 API']);
    expect(serviceApis).toHaveLength(1);

    const urls = collectUrls(serviceApis[0].children ?? []);
    for (const leaf of [
      'acquire',
      'create',
      'query',
      'update',
      'destroy',
      'template-create',
      'template-query',
      'ncs-query-ip',
      'ncs-events',
    ]) {
      expect(
        urls.filter(
          (url) =>
            url === `/zh-CN/api-reference/api-ref/cloud-transcoding/${leaf}`,
        ),
      ).toHaveLength(1);
    }
  });

  it('hides the Whiteboard RESTful API landing page from the embedded sidebar', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', [
      'whiteboard',
      'whiteboard-sdk',
    ]);
    const serviceApi = findNode(sidebar, '服务端 API');
    const urls = collectUrls(serviceApi?.children ?? []);

    expect(urls).not.toContain(
      '/zh-CN/api-reference/api-ref/whiteboard/restful',
    );
    expect(urls).toContain(
      '/zh-CN/api-reference/api-ref/whiteboard/restful/generate-sdk-token',
    );
  });

  function findNode(
    nodes: SidebarNode[],
    title: string,
  ): SidebarNode | undefined {
    for (const node of nodes) {
      if (node.title === title) {
        return node;
      }

      const nested = findNode(node.children ?? [], title);
      if (nested) {
        return nested;
      }
    }

    return undefined;
  }

  function findSectionWithChild(
    nodes: SidebarNode[],
    title: string,
    childUrl: string,
  ): SidebarNode | undefined {
    for (const node of nodes) {
      if (
        node.type === 'section' &&
        node.title === title &&
        collectUrls(node.children ?? []).includes(childUrl)
      ) {
        return node;
      }

      const nested = findSectionWithChild(node.children ?? [], title, childUrl);
      if (nested) {
        return nested;
      }
    }

    return undefined;
  }

  it('groups Meeting service API reference pages under a collapsed section', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', ['meeting']);
    const reference = findSection(sidebar, ['参考', '参考信息']);
    const serviceApi = reference?.children?.find(
      (child) => child.title === '服务端 API',
    );

    expect(serviceApi).toMatchObject({
      collapsible: true,
      title: '服务端 API',
      type: 'section',
    });
    expect(serviceApi?.url).toBeUndefined();
    expect(serviceApi?.children).toEqual([
      expect.objectContaining({
        title: '如何调用 API',
        type: 'page',
        url: '/zh-CN/realtime-media/meeting/reference/call-api',
      }),
      expect.objectContaining({
        title: '创建房间',
        type: 'page',
        url: '/zh-CN/api-reference/meeting/restful/api/create-room?from=%2Fzh-CN%2Frealtime-media%2Fmeeting',
      }),
      expect.objectContaining({
        title: '查询录制列表',
        type: 'page',
        url: '/zh-CN/api-reference/meeting/restful/api/query-recording?from=%2Fzh-CN%2Frealtime-media%2Fmeeting',
      }),
    ]);
  });

  it('does not add a client API link to products without a client API', async () => {
    const sidebar = await loadSidebar('zh-CN', 'realtime-media', [
      'speech-to-text',
    ]);
    const reference = findSection(sidebar, ['参考', '参考信息']);

    expect(
      reference?.children?.some((child) => child.title === '客户端 API'),
    ).toBe(false);
  });

  it.each(['whiteboard-sdk', 'fastboard-sdk'])(
    'reads the service API leaf from Chinese whiteboard %s metadata',
    async (sdkSlug) => {
      const sidebar = await loadSidebar('zh-CN', 'realtime-media', [
        'whiteboard',
        sdkSlug,
      ]);
      const url =
        '/zh-CN/api-reference/api-ref/whiteboard/restful/generate-sdk-token';
      const restApiNode = findSections(sidebar, ['服务端 API']).find(
        (section) =>
          collectUrls(section.children ?? []).some((childUrl) =>
            matchesApiUrl(childUrl, url),
          ),
      );

      expect(restApiNode).toMatchObject({
        collapsible: true,
        defaultOpen: false,
        title: '服务端 API',
        type: 'section',
      });
      expect(
        collectUrls(restApiNode?.children ?? []).some((childUrl) =>
          matchesApiUrl(childUrl, url),
        ),
      ).toBe(true);
      expect(collectUrls(restApiNode?.children ?? [])).not.toContain(
        '/zh-CN/api-reference/api-ref/whiteboard/restful',
      );
    },
  );

  it.each([
    [
      'realtime-media',
      ['ppt-transcoding'],
      '/zh-CN/api-reference/api-ref/ppt-conversion-service',
    ],
    [
      'solutions',
      ['online-ktv', 'ktv-scenario'],
      '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center',
    ],
    [
      'solutions',
      ['online-ktv', 'online-ktv-sdk'],
      '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center',
    ],
  ])(
    'reads the service API leaf from the Chinese %s product metadata',
    async (tab, slugs, url) => {
      const sidebar = await loadSidebar('zh-CN', tab, slugs);
      const restApiNode = findSections(sidebar, ['服务端 API']).find(
        (section) =>
          collectUrls(section.children ?? []).some((childUrl) =>
            matchesApiUrl(childUrl, url),
          ),
      );

      expect(restApiNode).toMatchObject({
        collapsible: true,
        defaultOpen: false,
        title: '服务端 API',
        type: 'section',
      });
      expect(
        collectUrls(restApiNode?.children ?? []).some((childUrl) =>
          matchesApiUrl(childUrl, url),
        ),
      ).toBe(true);
    },
  );

  it('merges the VoIP service API leaves into one product sidebar section', async () => {
    const sidebar = await loadSidebar('zh-CN', 'solutions', ['voip-call']);
    const reference = findSection(sidebar, ['参考']);
    const serviceApiSections =
      reference?.children?.filter((child) => child.title === '服务端 API') ??
      [];

    expect(serviceApiSections).toHaveLength(1);
    expect(serviceApiSections[0]).toMatchObject({
      collapsible: true,
      defaultOpen: false,
      title: '服务端 API',
      type: 'section',
    });
    expect(collectTitles(serviceApiSections[0]?.children ?? [])).toEqual([
      '设备呼叫小程序',
      '挂断小程序',
      '激活 License',
      '查询即将到期的 License 列表',
      'License 续期',
      '查询 License 续期订单',
    ]);
    expect(
      reference?.children?.some((child) => child.title === '呼叫小程序 API'),
    ).toBe(false);
    expect(
      reference?.children?.some((child) => child.title === 'License 管理 API'),
    ).toBe(false);
  });

  it('links teleoperation to the client API catalog', async () => {
    const sidebar = await loadSidebar('zh-CN', 'solutions', ['teleoperation']);
    const reference = findSection(sidebar, ['参考']);
    const apiEntries =
      reference?.children?.filter((child) => child.title === '客户端 API') ??
      [];

    expect(apiEntries).toMatchObject([
      {
        title: '客户端 API',
        type: 'page',
        url: '/zh-CN/api-reference/api',
      },
    ]);
  });

  it('does not publish the retired SDK extensions section', async () => {
    expect(
      await loadDocsPagePayload('zh-CN', 'realtime-media', ['sdk-extensions']),
    ).toBeNull();
  });

  it('embeds the English RTC REST endpoints under Reference', async () => {
    const sidebar = await loadSidebar('en', 'realtime-media', ['rtc']);
    const reference = findSection(sidebar, ['Reference']);

    expect(reference?.children?.[0]).toMatchObject({
      title: 'RESTful API',
      type: 'section',
      collapsible: true,
      children: expect.arrayContaining([
        expect.objectContaining({
          url: '/en/api-reference/api-ref/rtc/query-channel-list',
          method: 'GET',
          search: { from: '/en/realtime-media/rtc' },
        }),
      ]),
    });
  });

  it('keeps the RTC product sidebar while loading an API document', async () => {
    const payload = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      ['api-ref', 'rtc', 'create-ban-rule'],
      '?from=%2Fzh-CN%2Frealtime-media%2Frtc',
    );

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a RESTful API docs payload');
    }

    expect(payload.activePath).toBe(
      '/zh-CN/api-reference/api-ref/rtc/create-ban-rule',
    );
    expect(payload.activeTab).toBe('realtime-media');
    expect(payload.body.kind).toBe('openapi');
    expect(
      findSectionWithChild(payload.sidebar, '服务端 API', payload.activePath),
    ).toMatchObject({
      activePathOpen: true,
      defaultOpen: false,
      type: 'section',
    });
    const serviceApi = findSectionWithChild(
      payload.sidebar,
      '服务端 API',
      payload.activePath,
    );
    expect(serviceApi?.url).toBeUndefined();
    const serviceApiGroups = serviceApi?.children?.filter(
      (child) => child.type === 'section',
    );
    const httpBasicAuth = findNode(serviceApi?.children ?? [], 'HTTP 基本认证');
    const interfaceReference = findSectionWithChild(
      serviceApi?.children ?? [],
      '接口参考',
      payload.activePath,
    );
    const guideSection = serviceApi?.children?.find(
      (child) => child.title === '接入指南',
    );

    expect(serviceApiGroups?.map((child) => child.title)).toEqual([
      '接入指南',
      'Webhook',
      '最佳实践',
      '接口参考',
    ]);

    expect(httpBasicAuth).toMatchObject({
      title: 'HTTP 基本认证',
      type: 'page',
      url: '/zh-CN/realtime-media/rtc/build/setup-and-access/http-basic-auth',
    });
    expect(httpBasicAuth?.linked).toBeUndefined();
    expect(guideSection).toMatchObject({
      defaultOpen: false,
      title: '接入指南',
      type: 'section',
    });
    expect(interfaceReference).toMatchObject({
      defaultOpen: true,
      title: '接口参考',
      type: 'section',
    });
    expect(interfaceReference?.children?.[0]).toMatchObject({
      title: '创建规则',
      type: 'page',
      url: '/zh-CN/api-reference/api-ref/rtc/create-ban-rule',
    });
    expect(interfaceReference?.children?.at(-1)).toMatchObject({
      title: '响应状态码',
      type: 'page',
      url: '/zh-CN/realtime-media/rtc/reference/response-code',
    });
  });

  it('keeps the direct RTC API reference sidebar scoped to OpenAPI endpoints', async () => {
    const payload = await loadDocsPagePayload('zh-CN', 'api-reference', [
      'api-ref',
      'rtc',
      'create-ban-rule',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a RESTful API docs payload');
    }

    const titles = collectTitles(payload.sidebar);

    expect(payload.activePath).toBe(
      '/zh-CN/api-reference/api-ref/rtc/create-ban-rule',
    );
    expect(payload.activeTab).toBe('api-reference');
    expect(payload.body.kind).toBe('openapi');
    expect(titles).toContain('创建规则');
    expect(titles).toContain('获取规则列表');
    expect(titles).not.toContain('接入指南');
    expect(titles).not.toContain('调用 RESTful API');
    expect(titles).not.toContain('HTTP 基本认证');
    expect(titles).not.toContain('Webhook');
    expect(titles).not.toContain('最佳实践');
    expect(titles).not.toContain('响应状态码');
  });

  it('keeps the RTC product sidebar stable when entering a RESTful guide from a product child page', async () => {
    const payload = await loadDocsPagePayload(
      'zh-CN',
      'realtime-media',
      ['rtc', 'build', 'optimize-and-operate', 'receive_webhook'],
      '?from=%2Fzh-CN%2Frealtime-media%2Frtc%2Freference%2Fdownloads',
    );

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a RESTful API guide payload');
    }

    const receiveWebhook = findNode(payload.sidebar, '接收 Webhook 事件');

    expect(payload.activePath).toBe(
      '/zh-CN/realtime-media/rtc/build/optimize-and-operate/receive_webhook',
    );
    expect(payload.activeTab).toBe('realtime-media');
    expect(receiveWebhook).toMatchObject({
      title: '接收 Webhook 事件',
      type: 'page',
      url: '/zh-CN/realtime-media/rtc/build/optimize-and-operate/receive_webhook',
    });
  });

  it.each(['create-room', 'query-recording'])(
    'keeps the Meeting product sidebar while loading the %s API document',
    async (apiSlug) => {
      const payload = await loadDocsPagePayload(
        'zh-CN',
        'api-reference',
        ['meeting', 'restful', 'api', apiSlug],
        '?from=%2Fzh-CN%2Frealtime-media%2Fmeeting',
      );

      if (!payload || 'redirectUrl' in payload) {
        throw new Error('expected a Meeting API docs payload');
      }

      expect(payload.activePath).toBe(
        `/zh-CN/api-reference/meeting/restful/api/${apiSlug}`,
      );
      expect(payload.activeTab).toBe('realtime-media');
      expect(payload.sidebarHeader).toMatchObject({
        backHref: '/zh-CN/realtime-media/overview',
        backLabel: '实时互动',
        title: '智能云会议引擎',
      });
      const reference = findSection(payload.sidebar, ['参考']);
      const serviceApi = reference?.children?.find(
        (child) => child.title === '服务端 API',
      );

      expect(serviceApi).toMatchObject({
        collapsible: true,
        type: 'section',
      });
      expect(
        collectUrls(serviceApi?.children ?? []).some(
          (url) =>
            url === payload.activePath ||
            url.startsWith(`${payload.activePath}?`),
        ),
      ).toBe(true);
    },
  );

  it('reads the service API leaf from Chinese AI engine metadata only', async () => {
    const sidebar = await loadSidebar('zh-CN', 'ai', []);
    const engineSection = findTopLevelSection(sidebar, ['对话式 AI 引擎']);
    const reference = engineSection?.children
      ? findSection(engineSection.children, ['参考'])
      : undefined;

    expect(reference?.children?.[0]).toMatchObject({
      linked: true,
      search: {
        apiType: 'client',
        product: 'conversational-ai',
      },
      title: '客户端 API',
      type: 'page',
      url: '/zh-CN/api-reference/api',
    });
    expect(reference?.children?.[1]).toMatchObject({
      collapsible: true,
      defaultOpen: false,
      title: '服务端 API',
      type: 'section',
    });
    expect(reference?.children?.[1]?.children).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: '服务端 API', type: 'section' }),
      ]),
    );
    const joinApi = findNode(
      reference?.children?.[1]?.children ?? [],
      '创建对话式智能体',
    );
    expect(joinApi).toMatchObject({
      search: { from: '/zh-CN/ai' },
      title: '创建对话式智能体',
      type: 'page',
      url: '/zh-CN/api-reference/api-ref/conversational-ai/join',
    });
    expect(joinApi?.search?.fromScope).toBeUndefined();
    const responseCodes = findNode(
      reference?.children?.[1]?.children ?? [],
      '响应状态码',
    );
    expect(responseCodes).toMatchObject({
      search: { from: '/zh-CN/ai' },
      type: 'page',
      url: '/zh-CN/api-reference/conversational-ai/rest-api/api/response-code',
    });
    const responseCodesPage = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      ['conversational-ai', 'rest-api', 'api', 'response-code'],
      new URLSearchParams(responseCodes?.search).toString(),
    );
    expect(responseCodesPage).toMatchObject({
      activeTab: 'ai',
      title: '响应状态码',
    });
    if (!responseCodesPage || 'redirectUrl' in responseCodesPage) {
      throw new Error('Missing response-code page');
    }
    expect(collectUrls(responseCodesPage.sidebar)).toEqual(
      collectUrls(sidebar),
    );
    expect(collectUrls(reference?.children?.[1]?.children ?? [])).toEqual(
      expect.arrayContaining([
        '/zh-CN/api-reference/api-ref/conversational-ai/join',
      ]),
    );

    const deviceKitSection = findTopLevelSection(sidebar, [
      '对话式 AI 开发套件',
    ]);
    const deviceKitReference = deviceKitSection?.children
      ? findSection(deviceKitSection.children, ['参考'])
      : undefined;

    expect(
      deviceKitReference?.children?.some(
        (child) =>
          child.type === 'page' &&
          (child.url === '/zh-CN/api-reference/api-ref/conversational-ai' ||
            child.title === '客户端 API'),
      ) ?? false,
    ).toBe(false);
  });

  it.each(['android', 'ios', 'web'])(
    'keeps the %s client API version menu when opened from the AI product',
    async (platform) => {
      const payload = await loadDocsPagePayload(
        'zh-CN',
        'api-reference',
        ['conversational-ai', platform, 'overview'],
        '?from=%2Fzh-CN%2Fai',
      );
      if (!payload || 'redirectUrl' in payload)
        throw new Error('Missing API page');
      expect(payload.activeTab).toBe('ai');
      expect(findSection(payload.sidebar, ['客户端组件 API'])).toBeDefined();
      expect(payload.sidebarHeader?.versionSwitcher).toBeUndefined();
      const versions = payload.titleVersionSwitcher;
      expect(versions?.currentId).toBe('current');
      expect(versions?.versions.map(({ label }) => label)).toEqual([
        'v2.11.0',
        'v2.10.0',
        'v2.9.0',
        'v1.7.0',
        'v1.6.0',
      ]);
      expect(versions?.search).toEqual({ from: '/zh-CN/ai' });
      const older = versions?.versions.find(({ id }) => id === '2.10.0');
      if (!older) throw new Error('Missing v2.10.0 destination');
      const switched = await loadDocsPagePayload(
        'zh-CN',
        'api-reference',
        older.href.split('/').slice(3),
        new URLSearchParams(versions?.search).toString(),
      );
      if (!switched || 'redirectUrl' in switched)
        throw new Error('Missing historical page');
      expect(switched.activeTab).toBe('ai');
      expect(switched.sidebar).toEqual(payload.sidebar);
      expect(switched.sidebarHeader).toEqual(payload.sidebarHeader);
      expect(switched.titleVersionSwitcher?.currentId).toBe('2.10.0');
    },
  );

  it('keeps the AI product root as context from a nested product page', async () => {
    const sidebar = await loadSidebar('zh-CN', 'ai', ['reference', 'pricing']);
    const joinApi = findNode(sidebar, '创建对话式智能体');

    expect(joinApi?.search).toMatchObject({ from: '/zh-CN/ai' });
    expect(joinApi?.search?.from).not.toBe('/zh-CN/ai/reference/pricing');
  });

  it.each([
    [
      'content/docs/zh-CN/ai/reference/meta.json',
      '/zh-CN/api-reference/api-ref/conversational-ai',
    ],
    [
      'content/docs/zh-CN/realtime-media/rtc/reference/meta.json',
      '/zh-CN/api-reference/api-ref/rtc',
    ],
    [
      'content/docs/zh-CN/realtime-media/rtm/reference/meta.json',
      '/zh-CN/api-reference/api-ref/signaling/publish',
    ],
    [
      'content/docs/zh-CN/realtime-media/speech-to-text/reference/meta.json',
      '/zh-CN/api-reference/api-ref/speech-to-text',
    ],
    [
      'content/docs/zh-CN/realtime-media/cloud-recording/reference/meta.json',
      '/zh-CN/api-reference/api-ref/cloud-recording',
    ],
    [
      'content/docs/zh-CN/realtime-media/transcoding/reference/meta.json',
      '/zh-CN/api-reference/api-ref/cloud-transcoding',
    ],
    [
      'content/docs/zh-CN/realtime-media/usage-analytics/reference/meta.json',
      '/zh-CN/api-reference/api-ref/agora-analytics',
    ],
    [
      'content/docs/zh-CN/realtime-media/media-push/reference/meta.json',
      '/zh-CN/api-reference/api-ref/media-push',
    ],
    [
      'content/docs/zh-CN/realtime-media/media-pull/reference/meta.json',
      '/zh-CN/api-reference/api-ref/media-pull',
    ],
    [
      'content/docs/zh-CN/realtime-media/rtmp-gateway/reference/meta.json',
      '/zh-CN/api-reference/api-ref/rtmp-gateway',
    ],
    [
      'content/docs/zh-CN/realtime-media/fusion-cdn/reference/meta.json',
      '/zh-CN/api-reference/api-ref/fusion-cdn',
    ],
    [
      'content/docs/zh-CN/realtime-media/danmaku/reference/meta.json',
      '/zh-CN/api-reference/api-ref/danmaku',
    ],
    [
      'content/docs/zh-CN/realtime-media/whiteboard/whiteboard-sdk/reference/meta.json',
      '/zh-CN/api-reference/api-ref/whiteboard/restful',
    ],
    [
      'content/docs/zh-CN/realtime-media/whiteboard/fastboard-sdk/reference/meta.json',
      '/zh-CN/api-reference/api-ref/whiteboard/restful',
    ],
    [
      'content/docs/zh-CN/realtime-media/ppt-transcoding/reference/meta.json',
      '/zh-CN/api-reference/api-ref/ppt-conversion-service',
    ],
    [
      'content/docs/zh-CN/solutions/flexible-classroom/reference/meta.json',
      '/zh-CN/api-reference/flexible-classroom/restful-api/api-classroom',
    ],
    [
      'content/docs/zh-CN/solutions/online-ktv/ktv-scenario/reference/meta.json',
      '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center',
    ],
    [
      'content/docs/zh-CN/solutions/online-ktv/online-ktv-sdk/reference/meta.json',
      '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center',
    ],
  ])('declares the service API link in %s', (metaPath, url) => {
    const meta = JSON.parse(readFileSync(metaPath, 'utf8')) as {
      pages: unknown[];
    };

    expect(meta.pages).toContain(`[服务端 API](${url})`);
  });
});
