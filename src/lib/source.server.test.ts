import { describe, expect, it } from 'vitest';
import { createMachineReadableDocsIndexes } from './llms-index';
import { createPublishedDocsRoutes } from './published-docs-routes';
import {
  getDocsIndexInput,
  getLLMText,
  getPlatformLLMText,
  renderMarkdownExport,
  source,
} from './source.server';

describe('fumadocs source loader', () => {
  it('uses the same summary in Markdown and the legacy version index', async () => {
    const page = source.getPage(
      ['ai', 'v2', 'models', 'asr', 'deepgram'],
      'en',
    );
    if (!page?.data.description) throw new Error('Missing ASR guide summary');
    const summary = page.data.description.trim();
    const markdown = await getLLMText(page);
    expect(markdown).toContain(`\n\n> ${summary}\n\n`);
    expect(markdown).toContain('Documentation version: Legacy.');
    const url = page.url;
    const files = createMachineReadableDocsIndexes({
      baseUrl: 'https://docs.example.com',
      ...getDocsIndexInput('en'),
      locale: 'en',
      publishedRoutes: [{ url, canonicalPath: url, markdownPath: `${url}.md` }],
    });
    expect(files[1]?.content).toContain(
      `(https://docs.example.com${url}.md): ${summary}\n`,
    );
  });

  it('shares a Chinese guide summary across Markdown and platform index entries', async () => {
    const page = source.getPage(
      ['realtime-media', 'rtc', 'get-started', 'quick-start'],
      'zh-CN',
    );
    if (!page?.data.description) throw new Error('Missing RTC guide summary');
    const summary = page.data.description.trim();
    const { url } = page;
    const files = createMachineReadableDocsIndexes({
      baseUrl: 'https://docs.example.com',
      ...getDocsIndexInput('zh-CN'),
      locale: 'zh-CN',
      publishedRoutes: createPublishedDocsRoutes({
        canonicalPaths: [url],
        platformPages: [{ url, platforms: ['android'] }],
      }),
    });
    const index = files.map((file) => file.content).join('\n');
    expect(index).toContain(`${url}.md): ${summary}\n`);
    expect(index).toContain(`${url}/android.md): ${summary}\n`);
    expect(await getLLMText(page)).toContain(`\n\n> ${summary}\n\n`);
    expect(await getPlatformLLMText(page, 'android')).toContain(
      `\n\n> ${summary}\n\n`,
    );
  });

  it('keeps summaries on one line without inserting links or repeating a lead', () => {
    const page = source.getPage(['introduction'], 'en');
    if (page?.type !== 'docs') throw new Error('Missing introduction');
    const render = (description?: string) =>
      renderMarkdownExport(
        { ...page, data: { ...page.data, description } },
        '# Guide\n\nA short lead.',
      );
    expect(render('A short lead.')).toBe(render());
    expect(render('  ')).toBe(render());
    expect(render(' A long\n  [lead](/example.md)  ')).toContain(
      '> A long &#91;lead&#93;(/example.md)\n\nA short lead.',
    );
  });

  it('does not publish former demonstration pages in the source collection', () => {
    expect(
      source
        .getPages('en')
        .filter((page) => page.url.includes('/versioning-demo')),
    ).toEqual([]);
    expect(
      source.getPage(['api-reference', 'versioning-demo', 'v2'], 'en'),
    ).toBeUndefined();
    expect(
      source.getPage(['introduction', 'versioning-demo', 'new'], 'en'),
    ).toBeUndefined();
  });
  it.each(['canonical', 'android'] as const)(
    'cleans versioned %s exports while retaining their documentation identity',
    async (variant) => {
      const page = source.getPage(
        ['ai', 'build', 'managed-mode'],
        'en',
      );
      if (page?.type !== 'docs') {
        throw new Error('Expected the versioned guide page');
      }
      const processed = `<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="android" platform="android" />
<Tabs items={['Java']}>
<Tab>

\`\`\`java
if (ready) {
  connect();
}
\`\`\`

</Tab>
</Tabs>
<_PlatformProcessedMarker close="true" />
<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="android" platform="web" />
Web instructions only.
<_PlatformProcessedMarker close="true" />`;
      const versionedPage = {
        ...page,
        data: {
          ...page.data,
          description: 'Preview model guide.',
          getText: async () => processed,
        },
      };
      const markdown =
        variant === 'canonical'
          ? await getLLMText(versionedPage)
          : await getPlatformLLMText(versionedPage, variant);

      expect(markdown).toContain('**Java**');
      expect(markdown).toContain('```java\nif (ready) {\n  connect();\n}\n```');
      expect(markdown).not.toMatch(/<\/?(?:Tabs|Tab|_Platform)/);
      expect(markdown).not.toContain('Web instructions only.');
      expect(markdown).toContain('Documentation: Conversational AI.');
      expect(markdown).toContain('Documentation version: Platform.');
      expect(markdown).toContain('> Preview model guide.');
      expect(markdown).toContain('/llms/doc-versions-convoai-guides-v2.txt');
      expect(markdown?.match(/Documentation version:/g)).toHaveLength(1);
    },
  );

  it('exports Start with AI as clean Markdown with labeled installation alternatives', async () => {
    const page = source.getPage(['introduction', 'start-with-ai'], 'en');
    if (!page) throw new Error('Expected the Start with AI page');

    const markdown = await getLLMText(page);

    expect(markdown).not.toMatch(
      /<\/?(?:Tabs|TabsList|TabsTrigger|TabsContent)\b/,
    );
    expect(markdown).toContain('**macOS and Linux**');
    expect(markdown).toContain('**Windows (PowerShell)**');
    expect(markdown).toContain(
      '```bash\ncurl -fsSL https://dl.agora.io/cli/install.sh | sh\nagora --help\n```',
    );
    expect(markdown).toContain(
      '```powershell\nirm https://dl.agora.io/cli/install.ps1 | iex\nagora --help\n```',
    );
    expect(markdown).toContain('**Manual installation**');
    expect(markdown).toContain(
      'git clone https://github.com/AgoraIO/skills.git ~/agora-skills',
    );
  });
  it.each(['en', 'zh-CN'])(
    'exports only the selected platform in the published %s format',
    async (locale) => {
      const processed = `<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
<Tabs items={['Java']}>
<Tab>

\`\`\`java
if (ready) {
  connect();
}
\`\`\`

</Tab>
</Tabs>
<_PlatformProcessedMarker close="true" />
<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
Web instructions only.
<_PlatformProcessedMarker close="true" />`;
      const page = {
        data: {
          getText: async () => processed,
          title: 'Quickstart',
          description: 'Guide summary.',
        },
        path: `${locale}/test.mdx`,
        url: `/${locale}/test`,
      } as unknown as Parameters<typeof getPlatformLLMText>[0];
      const markdown = await getPlatformLLMText(page, 'android');
      expect(markdown).toContain('\n\n> Guide summary.\n\n');
      expect(markdown).toContain(
        locale === 'en' ? '**Java**' : "<Tabs items={['Java']}>",
      );
      expect(markdown).toContain('```java\nif (ready) {\n  connect();\n}\n```');
      expect(markdown).not.toContain('Web instructions only.');
      expect(markdown).not.toContain('_Platform');
      if (locale === 'en') expect(markdown).not.toMatch(/<\/?Tabs?\b/);
    },
  );

  it('keeps RTC extensions and notes within their platform markdown', async () => {
    const page = source.getPage(
      ['realtime-media', 'rtc', 'reference', 'release-notes'],
      'en',
    );
    expect(page).toBeDefined();
    if (!page) return;

    const unreal = await getPlatformLLMText(page, 'unreal');
    const web = await getPlatformLLMText(page, 'web');
    expect(unreal).toContain('All 4.x SDKs support using wildcard tokens.');
    expect(unreal).not.toMatch(
      /All 4\.x SDKs support using wildcard tokens\.[\s\S]{0,40}\\:::/,
    );
    expect(unreal).not.toMatch(/For one `RtcConnection`[\s\S]{0,120}\\:::/);
    expect(unreal).not.toContain('## Extensions');
    expect(web).toContain('## Extensions');
    expect(web).toContain('## AI Noise Suppression');
  }, 30_000);
  it('resolves localized OpenAPI operation pages from the merged source', () => {
    const page = source.getPage(
      ['api-reference', 'api-ref', 'conversational-ai', 'v2', 'join'],
      'en',
    );

    expect(page?.type).toBe('openapi');
    expect(page?.url).toBe('/en/api-reference/api-ref/conversational-ai/v2/join');
    expect(page?.data._openapi?.method).toBe('post');
  });

  it('ignores internal proposal report JSON files when resolving docs pages', () => {
    const page = source.getPage(
      ['realtime-media', 'agora-analytics', 'product-overview'],
      'en',
    );

    expect(page?.type).toBe('docs');
    expect(page?.url).toBe(
      '/en/realtime-media/agora-analytics/product-overview',
    );
    expect(page?.data.title).toBe('Agora Analytics overview');
    expect(
      source.getPage(
        ['realtime-media', 'agora-analytics', '_proposal-report'],
        'en',
      ),
    ).toBeUndefined();
  });

  it('serializes the SDK catalog as concise machine-readable content', async () => {
    const page = source.getPage(['api-reference', 'sdks'], 'en');

    expect(page).toBeDefined();
    if (!page) {
      throw new Error('Expected the English SDK catalog page');
    }

    const markdown = await getLLMText(page);

    expect(markdown).not.toContain('<SdksCatalog />');
    expect(markdown).toContain('## SDK catalog');
    expect(markdown).toContain('### TypeScript');
    expect(markdown).toContain('#### Agora Agents SDK');
    expect(markdown).toContain('Version 2.3.1 (Latest)');
    expect(markdown).toContain(
      'https://www.npmjs.com/package/agora-agents/v/2.3.1',
    );
    expect(markdown).toContain('#### RTC SDK');
    expect(markdown).toContain(
      'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.7.0_FULL.zip',
    );
    expect(markdown).toContain('Version 4.7.0 Lite (Latest)');
    expect(markdown).toContain(
      'https://download.agora.io/sdk/release/Agora_Native_SDK_for_Android_v4.7.0_LITE.zip',
    );
    expect(Buffer.byteLength(markdown)).toBeLessThan(50_000);
  });

  it('retains Chinese landing card destinations and descriptive text in source exports', async () => {
    const page = source.getPage(['introduction'], 'zh-CN');

    expect(page).toBeDefined();
    if (!page || !('getText' in page.data)) {
      throw new Error('Expected the Chinese introduction page');
    }

    const markdown = await getLLMText(page);
    expect(markdown).toContain(`# ${page.data.title} (${page.url})`);
    expect(markdown).toContain('title="对话式 AI 引擎"');
    expect(markdown).toContain('href="/zh-CN/ai/get-started/quick-start"');
    expect(markdown).toContain('完成后端调用和客户端接入');
    expect(markdown).toContain('开发实时互动应用');
    expect(markdown).toContain('实时消息 RTM');
  });

  it('preserves the selected Chinese platform heading, anchor and source indentation', async () => {
    const page = {
      data: {
        getText:
          async () => `<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
    ## Android 设置 [#android]
    Android 内容
<_PlatformProcessedMarker close="true" />
<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
    ## Web 设置 [#web]
    Web 内容
<_PlatformProcessedMarker close="true" />`,
        title: '快速开始',
      },
      path: 'zh-CN/test.mdx',
      url: '/zh-CN/test',
    } as unknown as Parameters<typeof getPlatformLLMText>[0];

    await expect(
      getPlatformLLMText(page, 'android'),
    ).resolves.toBe(`# 快速开始 (/zh-CN/test/android)

    ## Android 设置 [#android]
    Android 内容
`);
  });

  it('links platform-specific Markdown variants from canonical pages', async () => {
    const page = source.getPage(
      [
        'realtime-media',
        'rtc',
        'build',
        'capture-and-render-video',
        'configure-video-encoding',
      ],
      'en',
    );

    expect(page).toBeDefined();
    if (!page) {
      throw new Error('Expected the video encoding page');
    }

    const markdown = await getLLMText(page);

    expect(markdown).toContain('## Platform-specific versions');
    expect(markdown).toContain(`${page.url}/android.md`);
    expect(markdown).toContain(`${page.url}/ios.md`);
    expect(markdown).toContain(`${page.url}/web.md`);
  });

  it('percent-encodes escaped parentheses in machine-readable HTTP links', async () => {
    const page = source.getPage(
      [
        'realtime-media',
        'rtc',
        'build',
        'enhance-the-audio-experience',
        'best-practices-sound-quality',
      ],
      'en',
    );

    expect(page).toBeDefined();
    if (!page) {
      throw new Error('Expected the English iOS sound quality page');
    }

    const markdown = await getPlatformLLMText(page, 'ios');

    expect(markdown).not.toBeNull();
    expect(markdown).toContain('setaudioprofile%28_:%29');
    expect(markdown).not.toContain('setaudioprofile\\(_:\\)');
  });
});
