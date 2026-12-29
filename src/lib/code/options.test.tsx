import { compile, run } from '@mdx-js/mdx';
import { load } from 'cheerio';
import { rehypeCodeDefaultOptions } from 'fumadocs-core/mdx-plugins/rehype-code';
import { remarkLLMs } from 'fumadocs-core/mdx-plugins/remark-llms';
import { applyMdxPreset } from 'fumadocs-mdx/config';
import type { ComponentProps } from 'react';
import * as runtime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getMDXComponents } from '@/components/mdx';
import { createDocsMdxOptions } from '@/lib/mdx/docs-preset';
import { createStaticRouteHtml } from '@/lib/static-route-html';

async function renderMarkdown(
  markdown: string,
  region: 'cn' | 'global' | 'defaults' = 'cn',
) {
  const preset =
    region === 'defaults'
      ? applyMdxPreset({ rehypeCodeOptions: rehypeCodeDefaultOptions })
      : await createDocsMdxOptions(region)('bundler');
  const options =
    typeof preset === 'function' ? await preset('bundler') : preset;
  const compiled = await compile(markdown, {
    ...options,
    remarkPlugins: [
      ...(options.remarkPlugins ?? []),
      [remarkLLMs, { _data: true }],
    ],
    outputFormat: 'function-body',
    development: false,
  });
  const { default: Content } = await run(String(compiled), runtime);
  return {
    html: renderToStaticMarkup(
      <Content
        components={getMDXComponents(
          {
            a: (props: ComponentProps<'a'>) => <a {...props} />,
          },
          { locale: region === 'global' ? 'en' : 'zh-CN' },
        )}
      />,
    ),
    markdown: compiled.data.markdown,
  };
}

describe('shared code highlighting', () => {
  it.each([
    ['arkts', 'ArkTS'],
    ['ruby', 'Ruby'],
    ['http', 'HTTP'],
    ['js', 'JavaScript'],
    ['cpp', 'C++'],
    ['objectivec', 'Objective-C'],
    ['text', 'Text'],
    ['plaintext', 'Text'],
    ['txt', 'Text'],
  ])('labels %s fences without changing the code', async (language, label) => {
    const { html } = await renderMarkdown(`\`\`\`${language}\nexample\n\`\`\``);
    const $ = load(html);
    expect($('figcaption').text()).toBe(label);
    expect($('figcaption .docs-code-language').text()).toBe(label);
    expect($('figure > div:first-child > div > svg')).toHaveLength(0);
    expect($('pre').text()).toBe('example');
    expect(
      $('button').filter((_, node) => $(node).text() === 'Copy Text'),
    ).toHaveLength(1);
  });

  it('uses SDK tabs as the only caption and retains the code language', async () => {
    const { html } = await renderMarkdown(
      '```ruby tab="视频 SDK"\npod "ShengwangRtcEngine_iOS"\n```\n\n```ruby tab="音频 SDK"\npod "ShengwangAudio_iOS"\n```',
    );
    const $ = load(html);
    expect($('[role="tab"]').first().text()).toBe('视频 SDK');
    expect($('[role="tabpanel"] figcaption')).toHaveLength(0);
    expect($('figure').first().attr('data-code-language')).toBe('ruby');
    expect($('pre').first().text()).toBe('pod "ShengwangRtcEngine_iOS"');
  });

  it.each([
    ['kotlin', 'Kotlin DSL'],
    ['groovy', 'Groovy'],
    ['go', 'Go'],
    ['go', 'Golang'],
    ['javascript', 'Node.js'],
    ['cs', 'C#'],
    ['objc', 'Objective-C'],
    ['objectivec', 'Objective-C'],
    ['py', 'Python3'],
    ['python', 'Python 3'],
    ['python', 'Python2'],
  ])(
    'does not repeat %s under a %s language tab in the server HTML',
    async (language, label) => {
      const { html } = await renderMarkdown(
        `\`\`\`${language} tab="${label}"\nexample\n\`\`\`\n\n\`\`\`python tab="Python"\nprint("hello")\n\`\`\``,
      );
      const $ = load(html);
      expect($('[role="tab"]').first().text()).toBe(label);
      expect($('[role="tabpanel"] figcaption')).toHaveLength(0);
      expect($('[role="tabpanel"] pre').first().text()).toBe('example');
      expect($('.docs-code-tab-actions')).toHaveLength(2);
    },
  );

  it.each(['cn', 'global'] as const)(
    'shows only the version tabs above JavaScript examples in %s',
    async (region) => {
      const { html } = await renderMarkdown(
        '```javascript tab="v4.4.0+"\nclient.startProxyServer(3);\n```\n\n```javascript tab="v4.0.0"\nclient.startProxyServer();\n```',
        region,
      );
      const $ = load(html);
      expect($('[role="tab"]')).toHaveLength(2);
      expect($('[role="tabpanel"] figcaption')).toHaveLength(0);
      expect($('[role="tabpanel"] pre').first().text()).toBe(
        'client.startProxyServer(3);',
      );
    },
  );

  it('keeps a language hint when a mixed-content tab names a platform', async () => {
    const { html } = await renderMarkdown(
      '<Tabs defaultValue="web">\n<TabsList>\n<TabsTrigger value="web">Web</TabsTrigger>\n</TabsList>\n<TabsContent value="web">\n\nRun this example.\n\n```js\nexample()\n```\n\n</TabsContent>\n</Tabs>',
    );
    const $ = load(html);
    expect($('[role="tabpanel"] figcaption').text()).toBe('JavaScript');
  });

  it('keeps an explicit filename inside code tabs', async () => {
    const { html } = await renderMarkdown(
      '<CodeBlockTabs defaultValue="go">\n<CodeBlockTabsList>\n<CodeBlockTabsTrigger value="go">Go</CodeBlockTabsTrigger>\n</CodeBlockTabsList>\n<CodeBlockTab value="go">\n\n```go title="main.go"\npackage main\n```\n\n</CodeBlockTab>\n</CodeBlockTabs>',
    );
    const $ = load(html);
    expect($('figcaption').text()).toBe('main.go');
    expect($('pre').text()).toBe('package main');
  });

  it('applies the same language-caption rule to mixed-content language tabs', async () => {
    const { html } = await renderMarkdown(
      '<Tabs defaultValue="python3">\n<TabsList>\n<TabsTrigger value="python3">Python3</TabsTrigger>\n</TabsList>\n<TabsContent value="python3">\n\nRun this example.\n\n```py\nprint("hello")\n```\n\n</TabsContent>\n</Tabs>',
    );
    const $ = load(html);
    expect($('[role="tab"]').text()).toBe('Python3');
    expect($('figcaption')).toHaveLength(0);
    expect($('pre').text()).toBe('print("hello")');
    expect($('figure[data-code-tabbed]')).toHaveLength(0);
    expect($('.docs-code-tab-actions')).toHaveLength(0);
    expect($('figure button')).toHaveLength(2);
    expect($('[role="tabpanel"]').text()).toContain('Run this example.');
  });

  it('highlights env configuration in both themes while retaining its authored language and bytes', async () => {
    const source =
      '# Project settings\nAGORA_APP_ID=<your_app_id>\nAGORA_APP_CERTIFICATE=<your_app_certificate>\nAGORA_CHANNEL=test-channel';
    const { html } = await renderMarkdown(['```env', source, '```'].join('\n'));
    const $ = load(html);
    expect($('figure').attr('data-code-language')).toBe('env');
    expect($('figcaption').text()).toBe('env');
    expect($('pre').text()).toBe(source);
    const tokens = $('pre span[style*="--shiki-light"]');
    expect(tokens.length).toBeGreaterThan(1);
    expect(
      tokens
        .toArray()
        .every((node) => $(node).attr('style')?.includes('--shiki-dark')),
    ).toBe(true);
    expect(
      new Set(tokens.map((_, node) => $(node).attr('style')).get()).size,
    ).toBeGreaterThan(1);
  });

  it('does not invent a language for unmarked fences', async () => {
    const { html } = await renderMarkdown('```\nexample\n```');
    expect(load(html)('figcaption')).toHaveLength(0);
  });

  it.each(['ruby', 'python'])(
    'consumes hash highlight controls in %s without changing executable lines',
    async (language) => {
      const source =
        '# ordinary comment\n# highlight-start\nvalue = "# highlight-start"\n# highlight-end\n# highlight-next-line\nprint(value)';
      const { html } = await renderMarkdown(
        `\`\`\`${language}\n${source}\n\`\`\``,
      );
      const $ = load(html);
      expect($('pre').text()).toBe(
        '# ordinary comment\nvalue = "# highlight-start"\nprint(value)',
      );
      expect($('.line.highlighted')).toHaveLength(2);
    },
  );

  it.each([
    ['curl --location --request POST', 5],
    ['curl', 3],
  ] as const)(
    'keeps options consistent for %s across highlighted continuations',
    async (command, flagCount) => {
      const source = String.raw`# [!code highlight:1]
${command} 'https://api.example.com/recording' \
--header 'Content-Type: application/json' \
# [!code highlight:1]
--header 'Authorization: Basic example' \
--data '{"message":"literal --header"}'`;
      const { html } = await renderMarkdown(`\`\`\`bash\n${source}\n\`\`\``);
      const $ = load(html);
      const flags = $('pre span[style]').filter((_, node) =>
        /^--[a-z-]+$/.test($(node).text()),
      );
      expect(flags).toHaveLength(flagCount);
      expect(
        new Set(flags.map((_, node) => $(node).attr('style')).get()).size,
      ).toBe(1);
      expect($('pre').text()).toBe(
        source
          .split('\n')
          .filter((line) => !line.startsWith('# [!code'))
          .join('\n'),
      );
      expect($('.line.highlighted')).toHaveLength(2);
      expect(
        $('pre span[style]')
          .filter((_, node) => $(node).text().includes('literal --header'))
          .attr('style'),
      ).not.toBe(flags.first().attr('style'));
    },
  );

  it('preserves option-like strings, comments, and heredoc payloads', async () => {
    const source = `curl --request GET https://example.com
printf '%s' "literal --quoted"
# --comment
cat <<'EOF'
--payload
EOF`;
    const { html } = await renderMarkdown(`\`\`\`bash\n${source}\n\`\`\``);
    const $ = load(html);
    const style = $('pre span[style]')
      .filter((_, node) => $(node).text() === '--request')
      .attr('style');
    expect(style).toBeDefined();
    expect($('pre').text()).toBe(source);
    for (const literal of ['--quoted', '--comment', '--payload']) {
      const matches = $('pre span[style]').filter((_, node) =>
        $(node).text().includes(literal),
      );
      expect(matches.length).toBeGreaterThan(0);
      matches.each((_, node) => expect($(node).attr('style')).not.toBe(style));
    }
  });

  it('renders legacy emphasis and built-in diff notation in static HTML', async () => {
    const { html } = await renderMarkdown(
      '```ts title="client.ts"\n// highlight-start\nconst old = 1; // [!code --]\n// highlight-end\nconst next = 2; // [!code ++]\n```',
    );
    const $ = load(html);
    expect($('pre').text()).toBe('const old = 1; \nconst next = 2; ');
    expect($('.line.highlighted.diff.remove')).toHaveLength(1);
    expect($('.line.diff.add')).toHaveLength(1);
    expect($('figcaption').text()).toBe('client.ts');
    expect($('figcaption .docs-code-language')).toHaveLength(0);
    expect($('pre span[style*="--shiki-light"]')).not.toHaveLength(0);
  });

  it('keeps complete code, headings, links and SEO metadata without hydration', async () => {
    const source = Array.from(
      { length: 47 },
      (_, i) => `const line${i} = "<value>&";`,
    ).join('\n');
    const { html } = await renderMarkdown(
      `# Example\n\n[API reference](/en/api-reference)\n\n\`\`\`ts\n${source}\n\`\`\``,
    );
    const result = createStaticRouteHtml({
      page: {
        canonicalUrl: 'https://docs.agora.io/en/example',
        markdownUrl: 'https://docs.agora.io/en/example.md',
        title: 'Example | Agora Docs',
        description: 'Example code.',
        imageUrl: 'https://docs.agora.io/og.png',
        url: '/en/example',
      },
      routeHtml: `<html><head></head><body><article><div data-static-docs-body>${html}</div></article></body></html>`,
      spaHtml: '',
    });
    const $ = load(result);
    expect($('pre').text()).toBe(source);
    expect($('pre value')).toHaveLength(0);
    expect($('h1').text()).toContain('Example');
    expect($('a[href="/en/api-reference"]')).toHaveLength(1);
    expect($('link[rel="canonical"]').attr('href')).toBe(
      'https://docs.agora.io/en/example',
    );
    expect($('link[type="text/markdown"]').attr('href')).toBe(
      'https://docs.agora.io/en/example.md',
    );
    expect($('[data-collapsed]')).toHaveLength(0);
  });

  it('leaves processed Markdown for llms and .md exports identical to Fumadocs defaults', async () => {
    const markdown =
      '# Example\n\n[API reference](/en/api-reference)\n\n```ts title="client.ts"\n// highlight-start\nconst value = "<value>&"; // [!code highlight]\n// highlight-end\n```';
    const before = await renderMarkdown(markdown, 'defaults');
    const after = await renderMarkdown(markdown);
    expect(after.markdown).toBe(before.markdown);
    expect(after.markdown).toContain('const value = "<value>&";');
    expect(after.markdown).not.toMatch(/<figure|<button|shiki/);
  });
});

it('publishes the authored grammar and real dual-theme syntax tokens', async () => {
  const source = 'virtual int callback(const Config& config);';
  const { html } = await renderMarkdown(['```cpp', source, '```'].join('\n'));
  const $ = load(html);
  expect($('figure').attr('data-code-language')).toBe('cpp');
  expect($('pre').text()).toBe(source);
  const styles = $('pre span[style*="shiki"]')
    .map((_, node) => $(node).attr('style'))
    .get();
  expect(new Set(styles).size).toBeGreaterThan(1);
  expect(
    styles.every(
      (style) =>
        style.includes('--shiki-light') && style.includes('--shiki-dark'),
    ),
  ).toBe(true);
});

it('keeps linked MDX signatures in one native code line with code typography', async () => {
  const { html } = await renderMarkdown(
    `<ApiSignature labels="pure virtual">\n\nvirtual bool getStatistics(\n[RemoteVideoTrackStats](#stats)\n&\n*stats*\n)\n\n</ApiSignature>`,
  );
  const $ = load(html);
  const figure = $('[data-api-signature]');
  expect(figure.attr('data-line-numbers')).toBeUndefined();
  expect(figure.find('pre code > .line')).toHaveLength(1);
  expect(figure.find('pre code > .line a').attr('href')).toBe('#stats');
  expect(figure.find('pre code > .line em').text()).toBe('stats');
  expect(figure.find('pre code p')).toHaveLength(0);
  expect(figure.find('pre code').text()).toBe(
    'virtual bool getStatistics( RemoteVideoTrackStats & stats )',
  );
});

it('highlights ArkTS declarations with the bundled TypeScript grammar while retaining their language', async () => {
  const source =
    'public getSrcChannelMediaInfo(): ChannelMediaInfo {\n  return this.srcInfo;\n}';
  const { html } = await renderMarkdown(['```arkts', source, '```'].join('\n'));
  const $ = load(html);
  expect($('figure').attr('data-code-language')).toBe('arkts');
  expect($('figcaption').text()).toBe('ArkTS');
  expect($('pre code').text()).toBe(source);
  expect($('pre span[style*="--shiki-light"]').length).toBeGreaterThan(1);
});
