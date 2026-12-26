import { describe, expect, it } from 'vitest';
import { loadDocsPagePayload } from './docs-page.server';

type SidebarNode = {
  children?: SidebarNode[];
  title?: string;
};

function collectTitles(nodes: SidebarNode[]): string[] {
  return nodes.flatMap((node) => [
    ...(node.title ? [node.title] : []),
    ...collectTitles(node.children ?? []),
  ]);
}

function findNode(
  nodes: SidebarNode[],
  title: string,
): SidebarNode | undefined {
  for (const node of nodes) {
    if (node.title === title) return node;
    const nested = findNode(node.children ?? [], title);
    if (nested) return nested;
  }
  return undefined;
}

async function loadApiReferenceSidebar(slugs: string[]) {
  return (await loadApiReferencePayload(slugs)).sidebar as SidebarNode[];
}

async function loadApiReferencePayload(slugs: string[]) {
  let payload = await loadDocsPagePayload('zh-CN', 'api-reference', slugs);
  if (payload && 'redirectUrl' in payload) {
    const target = new URL(payload.redirectUrl, 'https://docs.example.com');
    expect(target.pathname).toMatch(/^\/zh-CN\/api-reference\//);
    payload = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      target.pathname.split('/').filter(Boolean).slice(2),
      target.search,
    );
  }
  if (!payload || 'redirectUrl' in payload) {
    throw new Error(
      `expected docs payload for /zh-CN/api-reference/${slugs.join('/')}`,
    );
  }
  return payload;
}

async function loadReferencePayload(slugs: string[]) {
  const payload = await loadDocsPagePayload('zh-CN', 'reference', slugs);
  if (!payload || 'redirectUrl' in payload) {
    throw new Error(
      `expected docs payload for /zh-CN/reference/${slugs.join('/')}`,
    );
  }
  return payload;
}

// These integration tests load the real MDX/OpenAPI graph under parallel suite load.
describe('API Center scoped sidebars', { timeout: 30_000 }, () => {
  it.each([
    'overview',
    'interfaces/iagorartcclient',
    'interfaces/localvideotrackstats',
  ])(
    'retains the Web 4.24.10 version and local navigation on %s',
    async (page) => {
      const prefix = '/zh-CN/api-reference/rtc/web/';
      const payload = await loadApiReferencePayload([
        'rtc',
        'web',
        '4.24.10',
        ...page.split('/'),
      ]);
      expect(payload.activePath).toBe(`${prefix}4.24.10/${page}`);
      expect(payload.sidebarHeader?.versionSwitcher).toMatchObject({
        currentId: '4.24.10',
        versions: expect.arrayContaining([
          { id: 'current', label: 'v4.25.0', href: `${prefix}overview` },
          {
            id: '4.24.10',
            label: 'v4.24.10',
            href: `${prefix}4.24.10/overview`,
          },
        ]),
      });
      const sidebar = JSON.stringify(payload.sidebar);
      expect(sidebar).toContain(`${prefix}4.24.10/interfaces/iagorartcclient`);
      expect(sidebar).not.toContain(`${prefix}interfaces/`);
    },
  );

  it.each([
    [
      'cpp-all-platforms',
      'enum-mediadevicestatetype',
      '实时互动 RTC · C++ (全平台)',
    ],
    ['unity', 'enum-mediadevicestatetype', '实时互动 RTC · Unity'],
    ['web', 'classes/eventemitter', '实时互动 RTC · Web'],
  ])(
    'shows the existing %s menu without inventing a detail parent',
    async (sdk, detail, title) => {
      const payload = await loadApiReferencePayload([
        'rtc',
        sdk,
        ...detail.split('/'),
      ]);
      expect(payload.sidebarHeader?.title).toBe(title);
      expect(payload.sidebar.length).toBeGreaterThan(0);
      const links = (nodes: typeof payload.sidebar): string[] =>
        nodes.flatMap((node) => [
          ...(node.url ? [node.url] : []),
          ...(node.type === 'section' ? links(node.children) : []),
        ]);
      expect(links(payload.sidebar)).not.toContain(payload.activePath);
      expect(
        payload.breadcrumb
          .slice(0, -1)
          .some((item) => /Struct|Class|Enum/.test(item.title)),
      ).toBe(false);
      expect(payload.breadcrumb.at(-1)?.title).toBe(payload.title);
    },
  );

  it.each([
    [['conversational-ai', 'android', 'overview'], '对话式 AI 引擎 · Android'],
    [
      ['conversational-ai', 'android', 'iconversationalaiapi'],
      '对话式 AI 引擎 · Android',
    ],
    [['conversational-ai', 'agent-go'], '对话式 AI 引擎 · Go'],
    [['api-ref', 'conversational-ai', 'speak'], '对话式 AI 引擎 · RESTful API'],
    [['rtc', 'android', 'rtc-api-overview'], '实时互动 RTC · Android'],
    [['cloud-recording', 'go-api', 'overview.go'], '云端录制 · Go'],
  ])(
    'shows the product and platform/language in the %s header',
    async (route, title) => {
      const payload = await loadApiReferencePayload(route);
      expect(payload.sidebarHeader).toMatchObject({
        backHref: '/zh-CN/api-reference/api',
        backLabel: 'API 参考',
        title,
      });
      const [productTitle, label] = title.split(' · ');
      expect(payload.sidebarHeader?.productTitle).toBe(productTitle);
      expect(payload.sidebarHeader?.platform).toMatchObject({ label });
      expect(payload.sidebarHeader?.platform?.id).toBeTruthy();
      if (route[0] === 'conversational-ai' && route[1] === 'android') {
        expect(payload.sidebarHeader?.versionSwitcher).toMatchObject({
          currentId: 'current',
          versions: expect.arrayContaining([
            expect.objectContaining({ id: 'current', label: 'v2.11.0' }),
          ]),
        });
      }
    },
  );

  it.each(['android', 'ios', 'web'])(
    'omits the redundant API group label in the Conversational AI %s sidebar',
    async (platform) => {
      const payload = await loadApiReferencePayload([
        'conversational-ai',
        platform,
        'overview',
      ]);
      expect(payload.sidebar.map((node) => node.title)).not.toContain(
        'API 参考',
      );
      expect(payload.sidebar[0]).toMatchObject({
        type: 'page',
        title: 'API 概览',
        url: `/zh-CN/api-reference/conversational-ai/${platform}/overview`,
      });
      expect(payload.sidebarHeader).toMatchObject({
        backHref: '/zh-CN/api-reference/api',
        backLabel: 'API 参考',
      });
      expect(payload.titleVersionSwitcher).toBeUndefined();
      expect(payload.sidebarHeader?.versionSwitcher?.currentId).toBe('current');
    },
  );

  it.each(['android', 'ios', 'web'])(
    'keeps both Client Toolkit editions navigable on %s',
    async (platform) => {
      const base = ['conversational-ai', platform];
      const root = `/zh-CN/api-reference/${base.join('/')}`;
      const versions = [
        { id: 'current', label: 'v2.11.0', href: `${root}/overview` },
        { id: '2.10.0', label: 'v2.10.0', href: `${root}/2.10.0/overview` },
      ];
      for (const [version, prefix] of [
        ['current', ''],
        ['2.10.0', '2.10.0/'],
      ]) {
        const page = await loadApiReferencePayload([
          ...base,
          ...`${prefix}enum`.split('/'),
        ]);
        expect(page.titleVersionSwitcher).toBeUndefined();
        expect(page.sidebarHeader?.versionSwitcher).toMatchObject({
          currentId: version,
          versions: expect.arrayContaining(versions),
        });
        expect(page.sidebar.map((item) => item.url)).toEqual(
          expect.arrayContaining([
            `${root}/${prefix}overview`,
            `${root}/${prefix}enum`,
            `${root}/${prefix}struct`,
          ]),
        );
      }
    },
  );

  it.each(['class-background-image-source', 'functions'])(
    'keeps linked HarmonyOS %s inside the SDK scope without expanding the main menu',
    async (page) => {
      const payload = await loadApiReferencePayload([
        'whiteboard',
        'whiteboard-sdk',
        'harmonyos',
        page,
      ]);
      expect(payload.sidebarHeader).toMatchObject({
        title: '互动白板 · HarmonyOS',
        versionSwitcher: {
          currentId: 'current',
          versions: [{ id: 'current', label: 'v0.2.11' }],
        },
      });
      expect(collectTitles(payload.sidebar as SidebarNode[])).toEqual([
        'API 参考',
        'API 概览',
        '核心接口',
        'Whiteboard',
        'WhiteboardController',
        'WhiteboardCallbacks',
        '配置参数',
        'WhiteboardOptions',
        'DynamicConfigOptions',
      ]);
    },
  );

  it.each([
    ['android', 'android'],
    ['csharp-windows', 'windows'],
    ['unreal-blueprint', 'blueprint'],
  ])(
    'retains the source error-code link for the %s API sidebar',
    async (platform, guidePlatform) => {
      const payload = await loadApiReferencePayload([
        'rtc',
        platform,
        'rtc-api-overview',
      ]);
      expect(
        findNode(payload.sidebar as SidebarNode[], '错误码'),
      ).toMatchObject({
        external: true,
        url: `/zh-CN/realtime-media/rtc/reference/error-code/${guidePlatform}`,
      });
    },
  );

  it('keeps the first RTM API page aligned with its source sidebar and page navigation', async () => {
    const payload = await loadApiReferencePayload([
      'rtm',
      'android',
      'configuration',
    ]);
    expect(collectTitles(payload.sidebar as SidebarNode[])).toEqual([
      '初始配置',
      '用户鉴权',
      '频道',
      'Topic',
      '消息',
      'Presence',
      'Storage',
      'Lock',
      '枚举类',
    ]);
    expect(payload.navigation.previous).toBeUndefined();
    expect(payload.navigation.next).toMatchObject({
      title: '用户鉴权',
      url: '/zh-CN/api-reference/rtm/android/token',
    });
  });

  it('keeps declared API pagination independent of the ordinary-docs sidebar context', async () => {
    const route = ['rtm', 'android', 'configuration'];
    const standalone = await loadApiReferencePayload(route);
    const contextual = await loadDocsPagePayload(
      'zh-CN',
      'api-reference',
      route,
      '?from=%2Fzh-CN%2Frealtime-media%2Frtm&fromScope=%2Fzh-CN%2Frealtime-media%2Frtm',
    );
    if (!contextual || 'redirectUrl' in contextual)
      throw new Error('expected API payload');
    expect(contextual.navigation).toEqual(standalone.navigation);
  });

  it.each([
    [['whiteboard', 'fastboard', 'web'], 'Fastboard SDK', true],
    [['meeting', 'android'], '会议 SDK API', false],
  ] as const)(
    'keeps the single-page %s SDK label without additional pages or versions',
    async (route, label, hasVersion) => {
      const payload = await loadApiReferencePayload([...route]);
      expect(collectTitles(payload.sidebar as SidebarNode[])).toEqual([label]);
      expect(payload.navigation.previous).toBeUndefined();
      expect(payload.navigation.next).toBeUndefined();
      if (!hasVersion)
        expect(payload.sidebarHeader?.versionSwitcher).toBeUndefined();
    },
  );

  it.each([
    [
      ['api-ref', 'console'],
      '/zh-CN/api-reference/api-ref/console/create-project',
    ],
    [
      ['api-ref', 'whiteboard', 'restful'],
      '/zh-CN/api-reference/api-ref/whiteboard/restful/generate-sdk-token',
    ],
  ])(
    'redirects the %s lane root to its maintained entry endpoint',
    async (slugs, redirectUrl) => {
      expect(
        await loadDocsPagePayload('zh-CN', 'api-reference', slugs),
      ).toMatchObject({
        redirectUrl,
      });
    },
  );
  it.each([
    [['conversational-ai', 'android', 'overview'], '/zh-CN/ai'],
    [['conversational-ai', 'android', 'enum'], '/zh-CN/ai'],
    [['rtc', 'android', 'rtc-api-overview'], '/zh-CN/realtime-media/rtc'],
    [['api-ref', 'console'], '/zh-CN/introduction/quickstart'],
  ])(
    'adds the ordinary docs destination for %s',
    async (route, expectedHref) => {
      const payload = await loadApiReferencePayload(route);

      expect(payload.sidebarHeader).toMatchObject({
        productDocsHref: expectedHref,
      });
    },
  );
  it('places API Reference between Solutions and Reference in the zh-CN tabs', async () => {
    const payload = await loadApiReferencePayload(['api']);

    expect(payload.tabs).toEqual([
      expect.objectContaining({ id: 'introduction', title: '介绍' }),
      expect.objectContaining({ id: 'ai', title: '对话式 AI 引擎' }),
      expect.objectContaining({ id: 'realtime-media', title: '实时互动' }),
      expect.objectContaining({ id: 'solutions', title: '解决方案' }),
      expect.objectContaining({
        id: 'api-reference',
        title: 'API 参考',
        url: '/zh-CN/api-reference/api',
      }),
      expect.objectContaining({
        id: 'reference',
        title: '参考文档',
        url: '/zh-CN/reference/sdks',
      }),
    ]);
  });

  it('keeps product entries out of the Reference sidebar', async () => {
    const sidebar = await loadApiReferenceSidebar(['overview']);
    const titles = collectTitles(sidebar);
    const rootTitles = sidebar.flatMap((node) =>
      node.title ? [node.title] : [],
    );
    expect(titles.filter((title) => title === 'API 参考')).toHaveLength(1);
    expect(titles).toEqual(['API 参考']);
    expect(titles).not.toContain('产品参考');
    expect(titles).not.toContain('Whiteboard SDK');
    expect(titles).not.toEqual(
      expect.arrayContaining([
        '对话式 AI 引擎',
        '实时互动 RTC',
        '实时消息 RTM',
        '互动白板',
        '灵动课堂',
      ]),
    );
    expect(rootTitles).toEqual(['API 参考']);
  });

  it('keeps the reference resources together in the Reference tab', async () => {
    const payload = await loadReferencePayload(['demo']);
    const sidebar = payload.sidebar as SidebarNode[];
    const titles = collectTitles(sidebar);
    const rootTitles = sidebar.flatMap((node) =>
      node.title ? [node.title] : [],
    );

    expect(titles).not.toContain('产品参考');
    expect(titles).not.toContain('Whiteboard SDK');
    expect(titles).toEqual(
      expect.arrayContaining(['SDK 下载', '体验 Demo', '常见问题']),
    );
    expect(rootTitles).toEqual(['SDK 下载', '体验 Demo', '常见问题']);
  });

  it('uses the generated RTC Android current-version categories', async () => {
    const sidebar = await loadApiReferenceSidebar([
      'rtc',
      'android',
      'rtc-api-overview',
    ]);
    const titles = collectTitles(sidebar);

    expect(titles).toEqual(
      expect.arrayContaining([
        'API 概览',
        'Full SDK API 列表',
        '初始化相关',
        '音频功能',
        '视频功能',
      ]),
    );
    expect(titles).not.toContain('参考概览');
  });

  it.each([
    ['overview'],
    ['components'],
    ['hooks'],
    ['data-types'],
    ['web-sdk', 'overview'],
    ['web-sdk', 'interfaces', 'iagorartcclient'],
    ['web-sdk', 'interfaces', 'networkquality'],
    ['web-sdk', 'globals'],
  ])(
    'shows React overview pages directly above the Web SDK group on %s',
    async (...route) => {
      const payload = await loadApiReferencePayload([
        'rtc',
        'react-sdk',
        ...route,
      ]);
      const sidebar = payload.sidebar as SidebarNode[];

      expect(sidebar).toMatchObject([
        { title: '概览', url: '/zh-CN/api-reference/rtc/react-sdk/overview' },
        { title: 'Components（组件）' },
        { title: 'Hooks（钩子）' },
        { title: '类型定义' },
        {
          type: 'section',
          title: 'Web SDK API',
          collapsible: true,
          defaultOpen: true,
          children: [
            {
              title: '概览',
              url: '/zh-CN/api-reference/rtc/react-sdk/web-sdk/overview',
            },
            { title: 'IAgoraRTC' },
            { title: 'IAgoraRTCClient' },
            { title: 'ILocalTrack' },
            { title: 'ILocalAudioTrack' },
            { title: 'IMicrophoneAudioTrack' },
            { title: 'IBufferSourceAudioTrack' },
            { title: 'ILocalVideoTrack' },
            { title: 'ICameraVideoTrack' },
            { title: 'IRemoteTrack' },
            { title: 'IRemoteAudioTrack' },
            { title: 'IRemoteVideoTrack' },
            {
              title: '类型别名 (Type alias)',
              url: '/zh-CN/api-reference/rtc/react-sdk/web-sdk/globals',
            },
          ],
        },
      ]);
      expect(collectTitles(sidebar)).not.toContain('API 概览');
      expect(collectTitles(sidebar)).not.toContain('API 参考');
      expect(collectTitles(sidebar)).not.toContain('NetworkQuality');
      expect(payload.sidebarHeader).toMatchObject({
        productDocsHref: '/zh-CN/realtime-media/rtc',
        versionSwitcher: { currentId: 'current' },
      });
      const isWebSdk = route[0] === 'web-sdk';
      const versions = payload.sidebarHeader?.versionSwitcher?.versions;
      expect(versions?.map((version) => version.label)).toEqual(
        isWebSdk
          ? ['v4.22.0', 'v4.21.0', 'v4.20.0', 'v4.19.3']
          : [
              'v2.5.0',
              'v2.4.0',
              'v2.3.0',
              'v2.2.0',
              'v2.1.0',
              'v2.0.0',
              'v2.0.0-beta.0',
            ],
      );
      expect(versions?.[0].href).toBe(
        isWebSdk
          ? '/zh-CN/api-reference/rtc/react-sdk/web-sdk/overview'
          : '/zh-CN/api-reference/rtc/react-sdk/overview',
      );
      for (const version of versions?.slice(1) ?? []) {
        expect(version.href).toMatch(
          isWebSdk
            ? /\/api-ref\/rtc\/react\/overview$/
            : /\/api-ref\/rtc\/react\/react-sdk\/overview$/,
        );
      }
    },
  );

  it.each<[string[], string, string, string[]?]>([
    [['conversational-ai', 'agent-go'], 'Go', '对话式 AI 引擎', ['Go']],
    [
      ['conversational-ai', 'agent-python'],
      'Python',
      '对话式 AI 引擎',
      ['Python'],
    ],
    [
      ['conversational-ai', 'agent-typescript'],
      'TypeScript',
      '对话式 AI 引擎',
      ['TypeScript'],
    ],
    [
      ['whiteboard', 'fastboard', 'android'],
      'Android',
      '互动白板',
      ['Fastboard SDK'],
    ],
    [['whiteboard', 'fastboard', 'ios'], 'iOS', '互动白板', ['Fastboard SDK']],
    [['whiteboard', 'fastboard', 'web'], 'Web', '互动白板', ['Fastboard SDK']],
    [['meeting', 'android'], 'Android', '智能云会议引擎', ['会议 SDK API']],
    [['meeting', 'ios'], 'iOS', '智能云会议引擎', ['会议 SDK API']],
    [['meeting', 'electron'], 'Electron', '智能云会议引擎', ['会议 SDK API']],
    [
      ['online-art-teaching', 'android', 'api', 'correction'],
      'Android',
      '在线美术教学',
    ],
    [
      ['online-art-teaching', 'ios', 'api', 'correction'],
      'iOS',
      '在线美术教学',
    ],
    [
      ['online-art-teaching', 'macos', 'api', 'correction'],
      'macOS',
      '在线美术教学',
    ],
    [
      ['online-art-teaching', 'cpp-all-platforms', 'api', 'correction'],
      'Windows',
      '在线美术教学',
    ],
    [
      ['online-music-teaching', 'android', 'api', 'fish-eye'],
      'Android',
      '在线音乐教学',
    ],
    [
      ['online-music-teaching', 'ios', 'api', 'fish-eye'],
      'iOS',
      '在线音乐教学',
    ],
    [
      ['online-music-teaching', 'macos', 'api', 'fish-eye'],
      'macOS',
      '在线音乐教学',
    ],
    [
      ['online-music-teaching', 'cpp-all-platforms', 'api', 'fish-eye'],
      'Windows',
      '在线音乐教学',
    ],
    [['teleoperation', 'iot', 'api', 'device'], '设备端', '平行操控'],
    [['teleoperation', 'iot', 'api', 'operator'], '操控端', '平行操控'],
  ])(
    'uses a focused %s sidebar for a single-document card',
    async (route, label, product, expectedSidebar) => {
      const payload = await loadApiReferencePayload(route);
      const titles = collectTitles(payload.sidebar as SidebarNode[]);

      expect(titles).toEqual(expectedSidebar ?? [label]);
      expect(payload.sidebarHeader).toMatchObject({
        backHref: '/zh-CN/api-reference/api',
        backLabel: 'API 参考',
        title: `${product} · ${label}`,
      });
    },
  );

  it('uses the Conversational AI Android SDK sidebar, not RESTful navigation', async () => {
    const sidebar = await loadApiReferenceSidebar([
      'conversational-ai',
      'android',
      'overview',
    ]);
    const titles = collectTitles(sidebar);

    expect(titles).toEqual([
      'API 概览',
      'IConversationalAIAPI 类',
      'IConversationalAIAPIEventHandler 类',
      '结构体',
      '枚举类',
    ]);
    expect(titles).not.toContain('创建对话式智能体');
  });

  it('keeps the Conversational AI RESTful lane API-only and under Reference Center', async () => {
    const payload = await loadApiReferencePayload([
      'api-ref',
      'conversational-ai',
    ]);
    const titles = collectTitles(payload.sidebar as SidebarNode[]);

    expect(titles).toEqual(
      expect.arrayContaining(['创建对话式智能体', '停止对话式智能体']),
    );
    expect(titles).not.toEqual(
      expect.arrayContaining(['文档指引', '产品介绍', '快速开始', '功能指南']),
    );
    expect(payload.sidebarHeader).toMatchObject({
      backHref: '/zh-CN/api-reference/api',
      backLabel: 'API 参考',
      title: '对话式 AI 引擎 · RESTful API',
    });
  });

  it('keeps the Whiteboard RESTful lane API-only and under Reference Center', async () => {
    const payload = await loadApiReferencePayload([
      'api-ref',
      'whiteboard',
      'restful',
    ]);
    const titles = collectTitles(payload.sidebar as SidebarNode[]);

    expect(titles).toEqual(
      expect.arrayContaining(['生成 SDK Token', '生成 Room Token', '创建房间']),
    );
    expect(titles).not.toEqual(
      expect.arrayContaining(['文档指引', '产品介绍', '快速开始', '功能指南']),
    );
    expect(payload.sidebarHeader).toMatchObject({
      backHref: '/zh-CN/api-reference/api',
      backLabel: 'API 参考',
      title: '互动白板 · RESTful API',
    });
  });

  it('keeps the Meeting RESTful API endpoints together in the API sidebar', async () => {
    const payload = await loadApiReferencePayload([
      'meeting',
      'restful',
      'api',
      'create-room',
    ]);
    const titles = collectTitles(payload.sidebar as SidebarNode[]);

    expect(titles).toEqual(['服务端 API', '创建房间', '查询录制列表']);
    expect(payload.sidebarHeader).toMatchObject({
      backHref: '/zh-CN/api-reference/api',
      backLabel: 'API 参考',
      title: '智能云会议引擎 · RESTful API',
    });
  });

  it('uses the Cloud Recording Go REST Client sidebar, not RESTful navigation', async () => {
    const sidebar = await loadApiReferenceSidebar([
      'cloud-recording',
      'go-api',
      'overview.go',
    ]);
    const titles = collectTitles(sidebar);

    expect(titles).toEqual(
      expect.arrayContaining(['API 概览', 'Client 类', '结构体', '枚举类']),
    );
    expect(titles).not.toContain('获取云端录制资源');
  });

  it.each([
    [['cloud-recording', 'go-api', 'overview.go'], '云端录制 · Go'],
    [['cloud-recording', 'java-api', 'overview.java'], '云端录制 · Java'],
    [
      ['local-server-recording', 'java', 'api-overview'],
      '本地服务端录制 · Java',
    ],
    [['local-server-recording', 'cpp', 'api-overview'], '本地服务端录制 · C++'],
  ])(
    'uses the product and language for the %s scope title',
    async (route, title) => {
      const payload = await loadApiReferencePayload(route);

      expect(payload.sidebarHeader).toMatchObject({
        backHref: '/zh-CN/api-reference/api',
        backLabel: 'API 参考',
        title,
      });
    },
  );

  it.each([
    ['cpp', 'iagoraservice.cpp'],
    ['java', 'agoraservice.java'],
  ])(
    'uses archives for local server recording %s history while retaining Legacy pages',
    async (platform, currentPage) => {
      const currentHref = `/zh-CN/api-reference/local-server-recording/${platform}/api-overview`;
      const payload = await loadApiReferencePayload([
        'local-server-recording',
        platform,
        currentPage,
      ]);

      expect(payload.sidebarHeader).toMatchObject({
        title: `本地服务端录制 · ${platform === 'cpp' ? 'C++' : 'Java'}`,
        versionSwitcher: {
          currentId: 'current',
          versions: [
            {
              href: currentHref,
              id: 'current',
              label: 'v4.4.151',
            },
            {
              href: `https://doc-archive.shengwang.cn/archive/0.0.341/api-ref/recording/${platform}/api-overview`,
              id: '4.4.150',
              label: 'v4.4.150',
            },
          ],
        },
      });

      const legacyPayload = await loadApiReferencePayload([
        'local-server-recording',
        platform,
        'legacy',
        'overview',
      ]);
      expect(legacyPayload.sidebarHeader?.versionSwitcher).toBeUndefined();

      const legacyTitles = collectTitles(
        legacyPayload.sidebar as SidebarNode[],
      );
      expect(legacyTitles).toEqual([
        'Legacy API 概览',
        'API 概览',
        platform === 'cpp' ? 'IRecordingEngine 类' : 'RecordingSDK 类',
        platform === 'cpp'
          ? 'IRecordingEngineEventHandler 类'
          : 'RecordingEventHandler 类',
        'RecordingConfig 类',
      ]);

      const legacyClassPayload = await loadApiReferencePayload([
        'local-server-recording',
        platform,
        'legacy',
        platform === 'cpp'
          ? 'classagora-1-1recording-1-1-i-recording-engine'
          : 'classio-1-1agora-1-1recording-1-1-recording-s-d-k',
      ]);
      expect(legacyClassPayload.sidebarHeader?.versionSwitcher).toBeUndefined();
      expect(
        collectTitles(legacyClassPayload.sidebar as SidebarNode[]),
      ).toEqual(legacyTitles);
      expect(
        findNode(payload.sidebar as SidebarNode[], 'Legacy API 参考'),
      ).toMatchObject({
        collapsible: true,
        children: [expect.objectContaining({ title: 'Legacy API 概览' })],
      });
    },
  );

  it.each([
    [
      ['local-server-recording', 'java', 'agoraservice.java'],
      ['API 概览', 'AgoraService 类', 'AgoraMediaRtcRecorder 类'],
    ],
    [
      ['local-server-recording', 'cpp', 'iagoraservice.cpp'],
      [
        'API 概览',
        'IAgoraService 类',
        'IAgoraMediaComponentFactory 类',
        'IAgoraMediaRtcRecorder 类',
      ],
    ],
  ])(
    'keeps the canonical %s page inside the local recording sidebar scope',
    async (route, expectedTitles) => {
      const payload = await loadApiReferencePayload(route);
      const titles = collectTitles(payload.sidebar as SidebarNode[]);

      expect(titles).toEqual(expect.arrayContaining(expectedTitles));
      expect(titles).not.toContain('Demo');
      expect(payload.sidebarHeader).toMatchObject({
        backHref: '/zh-CN/api-reference/api',
        backLabel: 'API 参考',
        title: `本地服务端录制 · ${route[1] === 'cpp' ? 'C++' : 'Java'}`,
      });
    },
  );

  it.each([
    ['cpp', 'overview'],
    ['java', 'overview'],
    ['python-api', 'overview.python'],
    ['go-api', 'overview.go'],
  ])(
    'labels the RTC Server SDK %s error-code entry as common',
    async (...route) => {
      const titles = collectTitles(
        await loadApiReferenceSidebar(['rtc-server-sdk', ...route]),
      );

      expect(titles).toContain('通用错误码');
      expect(titles).not.toContain('错误码');
    },
  );

  it('identifies the shared RTC Server SDK error-code page', async () => {
    const payload = await loadApiReferencePayload([
      'rtc-server-sdk',
      'error-code',
    ]);

    expect(payload.title).toBe('RTC 服务端 SDK 通用错误码');
  });

  it.each([
    [
      ['conversational-ai', 'rest-api', 'api', 'response-code'],
      ['Agent SDK API', '客户端组件 API'],
    ],
    [['api-ref', 'cloud-recording', 'acquire'], ['REST Client API']],
  ])(
    'keeps cross-entry SDK links out of RESTful sidebars',
    async (route, excluded) => {
      const titles = collectTitles(await loadApiReferenceSidebar(route));

      for (const title of excluded) expect(titles).not.toContain(title);
    },
  );

  it('links response codes from the Chinese ConvoAI RESTful endpoint sidebar', async () => {
    const sidebar = await loadApiReferenceSidebar([
      'api-ref',
      'conversational-ai',
      'join',
    ]);

    expect(findNode(sidebar, '响应状态码')).toMatchObject({
      type: 'page',
      url: '/zh-CN/api-reference/conversational-ai/rest-api/api/response-code',
    });
  });

  it.each(['android', 'ios', 'macos', 'flutter'])(
    'preserves RTC %s first-level groups with second-level pages',
    async (platform) => {
      const sidebar = await loadApiReferenceSidebar([
        'rtc',
        platform,
        'play',
        'audio-mixing',
      ]);
      const audio = findNode(sidebar, '音频功能');
      const video = findNode(sidebar, '视频功能');

      expect(collectTitles(audio?.children ?? [])).toEqual(
        expect.arrayContaining([
          '音频基础功能',
          '音频采集',
          '音频前处理和后处理',
          '原始音频数据',
          '已编码音频数据',
          '自定义音频采集和渲染',
          '音频频谱',
        ]),
      );
      expect(collectTitles(video?.children ?? [])).toEqual(
        expect.arrayContaining([
          '视频基础功能',
          '摄像头采集',
          '屏幕采集',
          '视频前处理和后处理',
          '视频渲染',
          '原始视频数据',
          '已编码视频数据',
          '自定义视频采集和渲染',
        ]),
      );
    },
  );

  it.each([
    [
      'Android',
      ['android', 'overview'],
      ['WhiteSdk', 'WhiteRoom', 'Player', 'Displayer'],
    ],
    [
      'iOS',
      [
        'ios',
        'docs',
        'headers',
        'agora-interactive-whiteboard-objective-c-overview',
      ],
      ['WhiteSdk', 'WhiteRoom', 'WhitePlayer', 'WhiteDisplayer'],
    ],
  ])(
    'uses the Whiteboard SDK %s class directory',
    async (_platform, route, expected) => {
      const sidebar = await loadApiReferenceSidebar([
        'whiteboard',
        'whiteboard-sdk',
        ...route,
      ]);
      const titles = collectTitles(sidebar);

      expect(titles).toEqual(expect.arrayContaining(expected));
      expect(titles).not.toContain('参考概览');
    },
  );

  it.each(['web', 'electron'])(
    'keeps retired Flexible Classroom %s API entrypoints unavailable',
    async (platform) => {
      for (const name of [
        'classroom-sdk',
        'proctor-sdk',
        'fcr-ui-scene',
        'edu-store',
      ]) {
        await expect(
          loadDocsPagePayload('zh-CN', 'api-reference', [
            'flexible-classroom',
            platform,
            'api-reference',
            name,
          ]),
        ).resolves.toBeNull();
      }
    },
  );

  it('keeps RTSA C detail pages reachable without listing them in the platform sidebar', async () => {
    const payload = await loadApiReferencePayload([
      'rtsa',
      'c',
      'agora-rtc-api-8h',
    ]);

    expect(payload.sidebarHeader).toMatchObject({
      backHref: '/zh-CN/api-reference/api',
      title: '媒体流加速 RTSA · C',
      versionSwitcher: {
        currentId: 'current',
        versions: expect.arrayContaining([
          {
            href: '/zh-CN/api-reference/rtsa/c/overview',
            id: 'current',
            label: 'v1.10.1',
          },
          {
            href: 'https://doc-archive.shengwang.cn/archive/0.0.492/api-ref/rtsa/c/overview',
            id: '1.9.7',
            label: 'v1.9.7',
          },
        ]),
      },
    });
    const sidebarTitles = collectTitles(payload.sidebar);
    expect(sidebarTitles).toEqual(['API 参考']);

    const toc = payload.toc.map((item) => ({
      depth: item.depth,
      title: item.title,
    }));

    // v1.10.1 adds one message enum and three RTM Channel methods.
    expect(toc).toHaveLength(77);
    expect(toc.filter((item) => item.depth === 2)).toEqual([
      { depth: 2, title: '宏定义说明' },
      { depth: 2, title: '类型定义说明' },
      { depth: 2, title: '函数说明' },
    ]);
    expect(toc.filter((item) => item.depth === 3)).toHaveLength(74);
    expect(toc.map((item) => item.title)).toEqual(
      expect.arrayContaining([
        'rtm_message_type_e',
        'agora_rtm_publish()',
        'agora_rtm_subscribe()',
        'agora_rtm_unsubscribe()',
      ]),
    );
    expect(toc.map((item) => item.title)).not.toEqual(
      expect.arrayContaining([
        '枚举类型说明',
        '参数',
        '返回',
        '返回值',
        '注解',
        '自从',
      ]),
    );
    expect(toc.every((item) => !item.title.includes('◆'))).toBe(true);
  });

  it.each(['android', 'ios'])(
    'keeps the online KTV %s entry scoped to its three API documents',
    async (platform) => {
      const payload = await loadApiReferencePayload([
        'online-ktv',
        platform,
        'ktv-scenario',
        'api',
        'ktv-api',
      ]);
      const titles = collectTitles(payload.sidebar as SidebarNode[]);

      expect(titles).toEqual(
        expect.arrayContaining([
          '场景化 API',
          '歌词打分组件 API',
          '实时互动 API',
          '服务端 API',
        ]),
      );
      expect(titles.filter((title) => title === '场景化 API')).toHaveLength(1);
      expect(payload.sidebarHeader).toMatchObject({
        backHref: '/zh-CN/api-reference/api',
        backLabel: 'API 参考',
        title:
          platform === 'android'
            ? '在线 K 歌房 · Android'
            : '在线 K 歌房 · iOS',
      });
    },
  );
});
