// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  exportPublishedCnRecords,
  extractPublishedCnSections,
} from './cn-records.server';

const api = '/zh-CN/api-reference/rtc/cpp-all-platforms';

describe('rendered search ownership', () => {
  it.each([
    ['video/camera-capture', 'setCameraStabilizationMode', 'mode'],
    ['video/screencapture', 'setExternalMediaProjection', 'mediaProjection'],
  ])(
    'inherits %s method restrictions for recovered %s parameter %s',
    async (leaf, method, name) => {
      const url = `${api}/${leaf}`;
      const markdown = (
        await readFile(
          `content/docs/zh-CN/api-reference/rtc/cpp-all-platforms/(current)/${leaf}.mdx`,
          'utf8',
        )
      ).replace(/^---\n[\s\S]*?\n---\n/, '');
      const route = { url, canonicalPath: url, markdownPath: 'api.md' };
      const page = { url, title: leaf };
      const sections = extractPublishedCnSections(route, page, markdown);
      const body = sections
        .filter((s) => s.url.includes('#'))
        .map((s) => {
          const heading = `<h${s.headingPath.length} id="${s.url.split('#')[1]}">${s.sectionTitle}</h${s.headingPath.length}>`;
          const row = (field: string) =>
            `<table><tr data-parameter-item><th scope="row"><a id="${field.toLowerCase()}"></a><code>${field}</code></th><td data-parameter-description>${field} description</td></tr></table>`;
          return (
            heading +
            (s.sectionTitle === '参数' && s.headingPath.includes(method)
              ? row(name)
              : s.sectionTitle === '参数' &&
                  s.headingPath.includes('startCameraCapture')
                ? row('sourceType')
                : '')
          );
        })
        .join('');
      const records = await exportPublishedCnRecords({
        pages: [page],
        routes: [route],
        readMarkdown: async () => markdown,
        readRenderedHtml: async () =>
          `<article data-static-docs-body>${body}</article>`,
      });
      const field = records.find((s) => s.sectionTitle === name);
      expect(field).toBeDefined();
      expect(field?.platform).toEqual(['cpp-all-platforms']);
      if (leaf === 'video/camera-capture')
        expect(
          records.find((s) => s.sectionTitle === 'sourceType')?.platform,
        ).toContain('windows');
    },
  );

  it('splits SDK tabs beneath an outside heading with stable panel anchors', async () => {
    const url =
      '/zh-CN/realtime-media/rtc/build/advanced-channel/ls-quick-start';
    const records = await exportPublishedCnRecords({
      pages: [{ url, title: '极速直播' }],
      routes: [
        {
          url: `${url}/windows`,
          canonicalPath: url,
          markdownPath: 'guide.md',
          platform: 'windows',
          defaultPlatform: 'windows',
        },
      ],
      readMarkdown: async () =>
        '# 极速直播\n\n## 实现步骤 [#steps]\n\n```cpp\nengine->joinChannel(nativeOptions);\n```\n\n```csharp\nengine_.JoinChannel(csharpOptions);\n```',
      readRenderedHtml: async () =>
        '<article data-static-docs-body><h2 id="steps">实现步骤</h2><div data-mdx-tabs-root><button id="cpp-trigger">C++</button><button id="cs-trigger">C#</button><div data-mdx-tab-value="windows" aria-labelledby="cpp-trigger"><span id="native-implementation"></span><p>Native joinChannel</p><pre><code>engine-&gt;joinChannel(nativeOptions);</code></pre></div><div data-mdx-tab-value="csharp" aria-labelledby="cs-trigger"><span id="csharp-implementation"></span><p>CSharp JoinChannel</p><pre><code>engine_.JoinChannel(csharpOptions);</code></pre></div></div></article>',
    });
    const native = records.find((s) =>
      s.url.endsWith('#native-implementation'),
    );
    expect(native?.platform).toEqual(['windows', 'cpp-all-platforms']);
    expect(native?.content).toContain('nativeOptions');
    expect(native?.content).not.toContain('csharpOptions');
    const csharp = records.find((s) =>
      s.url.endsWith('#csharp-implementation'),
    );
    expect(csharp?.platform).toEqual(['windows', 'csharp']);
    expect(csharp?.content).not.toContain('nativeOptions');
    expect(
      records.find((s) => s.sectionTitle === '实现步骤')?.platform,
    ).toEqual(['windows']);
  });
});
