import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { maskFencedCode } from '../../scripts/lib/markdown-code.mjs';
import { normalizeDocsHref } from './docs-link-normalize';
import { createPublishedDocsRoutes } from './published-docs-routes';
import { getLLMText, getPagePlatformKeys, source } from './source.server';

const contentRoot = path.join(process.cwd(), 'content', 'docs');

function readDoc(relativePath: string) {
  return readFileSync(path.join(contentRoot, relativePath), 'utf8');
}

function docExists(relativePath: string) {
  return existsSync(path.join(contentRoot, relativePath));
}

function listMarkdownFiles(root: string): string[] {
  const files: string[] = [];

  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const entryPath = path.join(root, entry.name);

    if (entry.isDirectory()) {
      files.push(...listMarkdownFiles(entryPath));
      continue;
    }

    if (entry.isFile() && /\.(?:md|mdx)$/.test(entry.name)) {
      files.push(entryPath);
    }
  }

  return files;
}

function extractDocHrefs(markdown: string) {
  const linkSource = maskFencedCode(markdown);
  const patterns = [
    /(?<!!)\[[^\]\n]*\]\(([^)\n]+)\)/g,
    /\bhref="([^"]+)"/g,
    /\bto="([^"]+)"/g,
  ];

  return patterns.flatMap((pattern) => {
    pattern.lastIndex = 0;

    return [...linkSource.matchAll(pattern)]
      .map((match) => match[1]?.trim() ?? '')
      .filter(Boolean);
  });
}

describe('docs journeys', () => {
  it('checks links around fenced SDK examples without treating code arguments as links', () => {
    const source = [
      '[Overview](/en/ai)',
      '```python',
      'session.call(to="+14155550123")',
      '```',
      '<Link to="/en/missing">Broken destination</Link>',
    ].join('\n');
    expect(extractDocHrefs(source)).toEqual(['/en/ai', '/en/missing']);
  });

  it('keeps internal links under /en/ai pointed at existing docs routes', async () => {
    const pages = new Map(
      source.getPages('en').map((page) => [page.url, page]),
    );
    const validRoutes = new Set(pages.keys());
    const checkedPlatformPages = new Set<string>();
    const aiDocsRoot = path.join(contentRoot, 'en', 'ai');
    const markdownFiles = listMarkdownFiles(aiDocsRoot);
    const failures: Array<{
      file: string;
      raw: string;
      normalized: string;
      kind: string;
    }> = [];

    for (const file of markdownFiles) {
      const relativePath = path.relative(contentRoot, file).replace(/\\/g, '/');
      const markdown = readFileSync(file, 'utf8');

      for (const rawHref of extractDocHrefs(markdown)) {
        const normalized = normalizeDocsHref(rawHref, {
          contentPath: relativePath,
        });

        if (normalized.kind !== 'internal-doc' && normalized.kind !== 'root') {
          continue;
        }

        const route = normalized.href.split(/[?#]/, 1)[0];

        const parent = pages.get(route.slice(0, route.lastIndexOf('/')));
        if (
          !validRoutes.has(route) &&
          parent &&
          !checkedPlatformPages.has(parent.url)
        ) {
          checkedPlatformPages.add(parent.url);
          for (const published of createPublishedDocsRoutes({
            canonicalPaths: [parent.url],
            platformPages: [
              { url: parent.url, platforms: await getPagePlatformKeys(parent) },
            ],
          })) {
            validRoutes.add(published.url);
          }
        }

        if (!validRoutes.has(route)) {
          failures.push({
            file: relativePath,
            raw: rawHref,
            normalized: normalized.href,
            kind: normalized.kind,
          });
        }
      }
    }

    expect(failures).toEqual([]);
  }, 15_000);

  it('connects the Voice Agent home, quickstart, recipes, and reference path', () => {
    const intro = readDoc('en/introduction/index.mdx');
    expect(intro).toContain('/en/ai/get-started/quickstart');

    const quickstart = readDoc('en/ai/get-started/quickstart.mdx');
    expect(quickstart).toMatch(
      /(\.\.\/build\/start-stop-agent(?:\.md)?|\/en\/ai\/build\/start-stop-agent)/,
    );
    expect(quickstart).toMatch(
      /(\.\.\/build\/managed-mode|\/en\/ai\/build\/managed-mode)/,
    );
    expect(quickstart).toMatch(
      /(\.\.\/best-practices\/optimize-latency(?:\.md)?|\/en\/ai\/best-practices\/optimize-latency)/,
    );
    expect(quickstart).toMatch(
      /(\.\.\/best-practices\/audio-setup(?:\.md)?|\/en\/ai\/best-practices\/audio-setup)/,
    );
    expect(quickstart).toContain('/en/api-reference/api-ref/conversational-ai');
  });

  it('puts each Voice Agent starter’s tools before its copyable commands', async () => {
    const page = source.getPage(['ai', 'get-started', 'quickstart'], 'en');
    if (!page) throw new Error('Missing Voice Agent quickstart');
    const guide = (await getLLMText(page))
      .split('## Sign in, scaffold, and run')[1]
      .split('## What just happened')[0];
    const [setup, launch] = guide.split('Sign in now?');
    expect(setup).toContain('[Git](https://git-scm.com/install/)');
    expect(launch).toContain('Sign up');
    const starters = [
      [
        'Python',
        'python-quickstart',
        ['Python 3.10+', 'venv', 'Bun', 'Bash', 'WSL'],
        'bun run setup\nbun run dev',
      ],
      [
        'TypeScript',
        'nextjs-quickstart',
        ['Node.js 22+', 'pnpm'],
        'pnpm install\npnpm dev',
      ],
      [
        'Go',
        'golang-quickstart',
        ['Go 1.23+', 'GNU Make', 'Bash', 'Node.js 20.9+', 'pnpm', 'WSL'],
        'make setup\nmake dev',
      ],
    ] as const;
    const panels = (text: string) =>
      [
        ...text.matchAll(
          /^\*\*(Python|TypeScript|Go)\*\*\n([\s\S]*?)^```bash\n([\s\S]*?)\n```/gm,
        ),
      ].map(([, language, before, command]) => ({
        language,
        tools: [...before.matchAll(/\[([^\]]+)\]\(https:\/\//g)].map(
          (match) => match[1],
        ),
        command,
      }));
    expect(panels(setup)).toEqual(
      starters.map(([language, slug, tools]) => ({
        language,
        tools,
        command: `agora init my-${slug} --recipe ${slug}`,
      })),
    );
    expect(panels(launch)).toEqual(
      starters.map(([language, slug, , commands]) => ({
        language,
        tools: [],
        command: `cd my-${slug}\n${commands}`,
      })),
    );
    expect(guide.match(/^```bash$/gm)).toHaveLength(6);
  });

  it('offers Voice Agent exploration before the direct app quickstart', () => {
    const intro = readDoc('en/introduction/index.mdx');

    expect(intro).toContain('## Build a Voice Agent');
    expect(intro).toMatch(
      /title="Explore Voice Agents"[\s\S]*?href="\/en\/ai\/documentation-versions"[\s\S]*?title="Build a Voice Agent App"[\s\S]*?href="\/en\/ai\/get-started\/quickstart"/,
    );
  });

  it('connects the Realtime Media home, RTC voice and video starts, and RTC API reference path', () => {
    const realtime = readDoc('en/realtime-media/index.md');
    expect(realtime).toContain('/en/realtime-media/rtc');

    const realtimeMeta = JSON.parse(readDoc('en/realtime-media/meta.json'));
    expect(realtimeMeta.pages).toContain('rtc');

    const rtc = readDoc('en/realtime-media/rtc/index.mdx');
    expect(rtc).toContain(
      '<Card title="SDK quickstart" href="/en/realtime-media/rtc/get-started-sdk"',
    );
    expect(rtc).toContain('href="/en/realtime-media/rtc/voice-quickstart"');
    expect(rtc).toContain('/en/api-reference/api-ref/rtc');

    expect(docExists('en/realtime-media/rtc/voice-quickstart.mdx')).toBe(true);
    expect(docExists('en/realtime-media/rtc/get-started-sdk.mdx')).toBe(true);

    const rtcApiMeta = JSON.parse(
      readDoc('en/api-reference/api-ref/rtc/meta.json'),
    );
    expect(rtcApiMeta.pages).toEqual(
      expect.arrayContaining(['index', 'authentication', 'api-sunset']),
    );
  });

  it('keeps zh-CN RTC API navigation versioned while English uses canonical RTC reference docs', () => {
    const realtimeRtcMeta = JSON.parse(
      readDoc('zh-CN/realtime-media/rtc/meta.json'),
    );
    expect(realtimeRtcMeta.pages).toEqual(
      expect.arrayContaining(['index', 'get-started', 'build', 'reference']),
    );

    const rtcReferenceMeta = JSON.parse(
      readDoc('zh-CN/realtime-media/rtc/reference/meta.json'),
    );
    expect(realtimeRtcMeta.pages).toContain('reference/release-notes');
    expect(rtcReferenceMeta.pages).not.toContain('release-notes');

    const englishRtcReferenceMeta = JSON.parse(
      readDoc('en/realtime-media/rtc/reference/meta.json'),
    );
    expect(englishRtcReferenceMeta.pages).toContain('supported-platforms');

    const androidApiMeta = JSON.parse(
      readDoc('zh-CN/api-reference/rtc/android/meta.json'),
    );
    expect(androidApiMeta.navScope.versions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'current', path: '(current)' }),
        expect.objectContaining({ id: '4.6.0', path: '4.6.0' }),
      ]),
    );
  });

  it('defines build subfolder metadata for english voice agent docs', () => {
    const shapeMeta = JSON.parse(
      readDoc('en/ai/build/shape-the-conversation/meta.json'),
    );
    expect(shapeMeta).toEqual({
      title: 'Shape the conversation',
      pages: [
        'custom-information',
        'short-term-memory',
        'interrupt-agent',
        'filler-words',
        'asr-keywords',
      ],
    });

    const toolsMeta = JSON.parse(readDoc('en/ai/build/tools/meta.json'));
    expect(toolsMeta).toEqual({
      title: 'Add tools',
      pages: ['custom-tools', 'mcp-tools'],
    });

    const customModelMeta = JSON.parse(
      readDoc('en/ai/build/custom-model-integration/meta.json'),
    );
    expect(customModelMeta).toEqual({
      title: 'Integrate custom models',
      pages: ['custom-llm', 'audio-output', 'custom-tts'],
    });

    const runtimeMeta = JSON.parse(
      readDoc('en/ai/build/handle-runtime-events/meta.json'),
    );
    expect(runtimeMeta).toEqual({
      title: 'Handle runtime events',
      pages: [
        'get-runtime-events',
        'event-notifications',
        'webhooks',
        'monitor-agent-runtime',
        'debug-agent-failures',
        'retrieve-session-history',
      ],
    });
  });
});
