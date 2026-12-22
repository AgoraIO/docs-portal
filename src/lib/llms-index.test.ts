import { describe, expect, it } from 'vitest';
import {
  createMachineReadableDocsIndexes,
  validateMachineReadableDocsArtifacts,
} from './llms-index';

describe('machine-readable docs indexes', () => {
  it('creates a structured root index with one-level Markdown leaf indexes', () => {
    const files = createMachineReadableDocsIndexes({
      baseUrl: 'https://docs.example.com',
      docsIndex: [
        '# Existing index',
        '- [Quickstart](/en/ai/v2/get-started/quickstart)',
        '- [RTC overview](/en/realtime-media/rtc/overview)',
        '- [External API reference](https://api-ref.example.com/rtc)',
      ].join('\n'),
      locale: 'en',
      maxCharacters: 500,
      descriptionsByPath: new Map([
        ['/en/realtime-media/rtc/overview', 'Connect using the RTC SDK.'],
      ]),
      publishedRoutes: [
        {
          canonicalPath: '/en/ai/v2/get-started/quickstart',
          markdownPath: '/en/ai/v2/get-started/quickstart.md',
          url: '/en/ai/v2/get-started/quickstart',
        },
        {
          canonicalPath: '/en/realtime-media/rtc/overview',
          markdownPath: '/en/realtime-media/rtc/overview.md',
          url: '/en/realtime-media/rtc/overview',
        },
        {
          canonicalPath: '/en/realtime-media/rtc/overview',
          markdownPath: '/en/realtime-media/rtc/overview/android.md',
          platform: 'android',
          url: '/en/realtime-media/rtc/overview/android',
        },
      ],
    });

    expect(files[0]).toMatchObject({ path: '/llms.txt' });
    expect(files[0]?.content).toContain('# Agora Documentation');
    expect(files[0]?.content).toContain('> ');
    expect(files[0]?.content).toContain('## Documentation indexes');

    const sectionFiles = files.slice(1);
    expect(sectionFiles.length).toBeGreaterThan(0);
    expect(files.every((file) => file.content.length <= 500)).toBe(true);

    const entries = sectionFiles.map((file) => file.content).join('\n');
    expect(entries).toContain('overview.md): Connect using the RTC SDK.');
    expect(entries).toContain(
      'overview/android.md): Connect using the RTC SDK.',
    );
    expect(entries).toContain('quickstart.md)\n');
    expect(entries).toContain('https://api-ref.example.com/rtc)\n');

    const rootTargets = getMarkdownTargets(files[0]?.content ?? '');
    expect(rootTargets.length).toBe(sectionFiles.length);
    expect(rootTargets.every((target) => target.endsWith('.txt'))).toBe(true);
    expect(rootTargets).toEqual(
      sectionFiles.map((file) => `https://docs.example.com${file.path}`),
    );
    expect(files[0]?.content).toContain('[Conversational AI — Legacy](');

    const allSectionTargets = sectionFiles.flatMap((file) =>
      getMarkdownTargets(file.content),
    );
    expect(allSectionTargets).toContain(
      'https://docs.example.com/llms/doc-versions-convoai-guides-v1-full.txt',
    );
    const leafTargets = allSectionTargets.filter(
      (target) => !target.endsWith('-full.txt'),
    );
    expect(leafTargets).toEqual([
      'https://docs.example.com/en/ai/v2/get-started/quickstart.md',
      'https://api-ref.example.com/rtc',
      'https://docs.example.com/en/realtime-media/rtc/overview.md',
      'https://docs.example.com/en/realtime-media/rtc/overview/android.md',
    ]);
    expect(
      leafTargets
        .filter((target) => target.startsWith('https://docs.example.com/'))
        .every((target) => target.endsWith('.md')),
    ).toBe(true);
    expect(leafTargets).toContain('https://api-ref.example.com/rtc');
    expect(
      sectionFiles.every((file) => file.content.includes('## Documentation')),
    ).toBe(true);
  });

  it('covers only the locale published for the configured region', () => {
    const publishedRoutes = [
      {
        canonicalPath: '/en/introduction',
        markdownPath: '/en/introduction.md',
        url: '/en/introduction',
      },
      {
        canonicalPath: '/zh-CN/introduction',
        markdownPath: '/zh-CN/introduction.md',
        url: '/zh-CN/introduction',
      },
    ];

    for (const locale of ['en', 'zh-CN']) {
      const files = createMachineReadableDocsIndexes({
        baseUrl: 'https://docs.example.com',
        docsIndex: '',
        locale,
        publishedRoutes,
      });
      const targets = files
        .slice(1)
        .flatMap((file) => getMarkdownTargets(file.content));

      expect(targets).toEqual([
        `https://docs.example.com/${locale}/introduction.md`,
      ]);
      expect(files[0]?.content).toContain(
        locale === 'zh-CN' ? '# 声网文档中心' : '# Agora Documentation',
      );
      if (locale === 'zh-CN') {
        expect(
          files.slice(1).every((file) => !file.content.includes('Agora')),
        ).toBe(true);
      }
    }
  });

  it.each([
    ['en', 'realtime-media/im', 'realtime-media-im'],
    ['zh-CN', 'solutions', 'solutions'],
  ])(
    'keeps the %s section URL when summaries trigger splitting',
    async (locale, folder, slug) => {
      const baseUrl = 'https://docs.example.com';
      const publishedRoutes = Array.from({ length: 5 }, (_, index) => {
        const url = `/${locale}/${folder}/guide-${index}`;
        return { canonicalPath: url, markdownPath: `${url}.md`, url };
      });
      const options = {
        baseUrl,
        docsIndex: '',
        locale,
        maxCharacters: 600,
        publishedRoutes,
      };
      const original = createMachineReadableDocsIndexes(options);
      expect(original).toHaveLength(2);
      const files = createMachineReadableDocsIndexes({
        ...options,
        descriptionsByPath: new Map(
          publishedRoutes.map(({ url }) => [
            url,
            'A guide summary. '.repeat(5),
          ]),
        ),
      });
      const [root, directory, ...shards] = files;
      expect(root).toEqual(original[0]);
      expect(directory.path).toBe(`/llms/${slug}.txt`);
      expect(directory.content).not.toContain('-full.txt');
      expect(shards.length).toBeGreaterThan(1);
      expect(files.every((file) => file.content.length <= 600)).toBe(true);
      expect(getMarkdownTargets(directory.content)).toEqual(
        shards.map((_, index) => `${baseUrl}/llms/${slug}-${index + 1}.txt`),
      );
      expect(
        shards.flatMap((file) => getMarkdownTargets(file.content)),
      ).toEqual(getMarkdownTargets(original[1].content));

      const validate = () =>
        validateMachineReadableDocsArtifacts({
          ...options,
          files,
          artifactExists: () => true,
        });
      await expect(validate()).resolves.toBeUndefined();
      directory.content = directory.content.replace(
        shards[0].path,
        '/llms/missing.txt',
      );
      await expect(validate()).rejects.toThrow(/references do not match/);
    },
  );

  it.each([
    ['en', 1, 24_890],
    ['en', 12, 24_890],
    ['en', 100, 24_890],
    ['zh-CN', 1, 24_907],
    ['zh-CN', 12, 24_907],
    ['zh-CN', 100, 24_907],
  ] as const)(
    'counts the final numbered heading for %s shard %i',
    (locale, shard, fullLabelLength) => {
      const publishedRoutes = Array.from(
        { length: shard * 2 + 1 },
        (_, index) => {
          const url = `/${locale}/api-reference/guide-${String(index).padStart(3, '0')}`;
          return { canonicalPath: url, markdownPath: `${url}.md`, url };
        },
      );
      // The target pair fills the unnumbered file to exactly 50,000
      // characters in each locale; numbering must force another split.
      const docsIndex = publishedRoutes
        .map((route, index) => {
          const labelLength =
            index === shard * 2
              ? 10
              : index >= (shard - 1) * 2
                ? fullLabelLength
                : fullLabelLength - 10;
          return `- [${'x'.repeat(labelLength)}](${route.url})`;
        })
        .join('\n');
      const files = createMachineReadableDocsIndexes({
        baseUrl: 'https://docs.example.com',
        docsIndex,
        locale,
        publishedRoutes,
      });

      expect(files.every((file) => file.content.length <= 50_000)).toBe(true);
      expect(
        files.slice(2).flatMap((file) => getMarkdownTargets(file.content)),
      ).toEqual(
        publishedRoutes.map(
          (route) => `https://docs.example.com${route.markdownPath}`,
        ),
      );
      expect(getMarkdownTargets(files[0].content)).toEqual([
        'https://docs.example.com/llms/api-reference.txt',
      ]);
      expect(getMarkdownTargets(files[1].content)).toEqual(
        files.slice(2).map((file) => `https://docs.example.com${file.path}`),
      );
    },
  );

  it('keeps an unnumbered section that fits the limit exactly', () => {
    const url = '/en/api-reference/guide-000';
    const files = createMachineReadableDocsIndexes({
      baseUrl: 'https://docs.example.com',
      docsIndex: `- [${'x'.repeat(49_841)}](${url})`,
      locale: 'en',
      publishedRoutes: [{ canonicalPath: url, markdownPath: `${url}.md`, url }],
    });

    expect(files[1]?.path).toBe('/llms/api-reference.txt');
    expect(files[1]?.content.length).toBe(50_000);
  });

  it('rejects an indivisible entry that exceeds the limit', () => {
    const url = '/en/api-reference/guide-000';

    expect(() =>
      createMachineReadableDocsIndexes({
        baseUrl: 'https://docs.example.com',
        docsIndex: `- [${'x'.repeat(49_842)}](${url})`,
        locale: 'en',
        publishedRoutes: [
          { canonicalPath: url, markdownPath: `${url}.md`, url },
        ],
      }),
    ).toThrow(/is 50001 characters; maximum is 50000/);
  });

  it('validates index references against published and emitted artifacts', async () => {
    const publishedRoutes = [
      {
        canonicalPath: '/en/ai/v2/quickstart',
        markdownPath: '/en/ai/v2/quickstart.md',
        url: '/en/ai/v2/quickstart',
      },
    ];
    const files = createMachineReadableDocsIndexes({
      baseUrl: 'https://docs.example.com',
      docsIndex: '- [Quickstart](/en/ai/v2/quickstart)',
      locale: 'en',
      publishedRoutes,
    });
    const emittedPaths = new Set([
      ...files.map((file) => file.path),
      '/en/ai/v2/quickstart.md',
    ]);

    await expect(
      validateMachineReadableDocsArtifacts({
        artifactExists: async (path) => emittedPaths.has(path),
        baseUrl: 'https://docs.example.com',
        files,
        locale: 'en',
        publishedRoutes,
      }),
    ).resolves.toBeUndefined();

    emittedPaths.delete('/en/ai/v2/quickstart.md');

    await expect(
      validateMachineReadableDocsArtifacts({
        artifactExists: async (path) => emittedPaths.has(path),
        baseUrl: 'https://docs.example.com',
        files,
        locale: 'en',
        publishedRoutes,
      }),
    ).rejects.toThrow('Missing machine-readable docs artifact');
  });

  it('normalizes encoded Unicode paths before checking emitted artifacts', async () => {
    const encodedMarkdownPath =
      '/zh-CN/introduction/terms/%E4%B8%AD%E6%96%87%E7%BF%BB%E8%AF%91/%E5%9B%BA%E5%AE%9A%E7%94%A8%E6%B3%95/%E5%9B%BA%E5%AE%9A%E7%94%A8%E6%B3%95-RTC.md';
    const publishedRoutes = [
      {
        canonicalPath: encodedMarkdownPath.replace(/\.md$/, ''),
        markdownPath: encodedMarkdownPath,
        url: encodedMarkdownPath.replace(/\.md$/, ''),
      },
    ];
    const files = createMachineReadableDocsIndexes({
      baseUrl: 'https://docs.example.com',
      docsIndex: '',
      locale: 'zh-CN',
      publishedRoutes,
    });
    const emittedPaths = new Set([
      ...files.map((file) => file.path),
      '/zh-CN/introduction/terms/中文翻译/固定用法/固定用法-RTC.md',
    ]);

    await expect(
      validateMachineReadableDocsArtifacts({
        artifactExists: async (path) => emittedPaths.has(path),
        baseUrl: 'https://docs.example.com',
        files,
        locale: 'zh-CN',
        publishedRoutes,
      }),
    ).resolves.toBeUndefined();
  });
});

function getMarkdownTargets(markdown: string) {
  return Array.from(markdown.matchAll(/\]\(([^)]+)\)/g), (match) => match[1]);
}
