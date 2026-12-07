// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { exportPublishedCnRecords } from '../../src/lib/search/cn-records.server';

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((p) => rm(p, { recursive: true, force: true })),
  );
});

async function fixture(
  prefix: string,
  kind:
    | 'native'
    | 'mixed'
    | 'headless'
    | 'csharp'
    | 'ios'
    | 'server'
    | 'rtm' = 'native',
) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cn-platform-gate-'));
  dirs.push(root);
  const platform =
    kind === 'ios'
      ? 'ios'
      : kind === 'server' || kind === 'rtm'
        ? 'cpp'
        : 'windows';
  const canonical =
    kind === 'server'
      ? '/realtime-media/rtc-server-sdk/build/example'
      : kind === 'rtm'
        ? '/realtime-media/rtm/build/example'
        : '/realtime-media/rtc/build/example';
  const url = `${canonical}/${platform}`;
  const markdown =
    kind === 'headless'
      ? '# Guide\n\n## Steps [#steps]\n\n[Native SDK](/api-reference/rtc/cpp-all-platforms/channel)\n\n```cpp\nengine->joinChannel(token);\n```\n\n```csharp\nengine.JoinChannel(token);\n```'
      : kind === 'mixed'
        ? '# Guide\n\n## Native [#native]\n\n```cpp\nengine->joinChannel(token);\n```\n\n## CSharp [#csharp]\n\n```csharp\nengine.JoinChannel(token);\n```'
        : kind === 'native' || kind === 'server' || kind === 'rtm'
          ? '# Guide\n\n## Example [#example]\n\n```cpp\nengine->joinChannel(token);\n```'
          : '# Guide\n\n## Example [#example]\n\n```csharp\nengine.JoinChannel(token);\n```';
  const html =
    kind === 'headless'
      ? '<article data-static-docs-body><section data-platform-panel="windows"><h2 id="steps">Steps</h2><div data-mdx-tabs-root><button id="cpp-tab">C++</button><button id="cs-tab">C#</button><div data-mdx-tab-value="windows" aria-labelledby="cpp-tab"><span id="native"></span><pre><code>engine-&gt;joinChannel(token);</code></pre></div><div data-mdx-tab-value="csharp" aria-labelledby="cs-tab"><span id="csharp"></span><pre><code>engine.JoinChannel(token);</code></pre></div></div></section></article>'
      : kind === 'mixed'
        ? '<article data-static-docs-body><section data-platform-panel="windows"><div data-mdx-tabs-root><button id="cpp-tab">C++</button><button id="cs-tab">C#</button><div data-mdx-tab-value="windows" aria-labelledby="cpp-tab"><h2 id="native">Native</h2><p>Native</p></div><div data-mdx-tab-value="csharp" aria-labelledby="cs-tab"><h2 id="csharp">CSharp</h2><p>CSharp</p></div></div></section></article>'
        : `<article data-static-docs-body><section data-platform-panel="${platform}"><h2 id="example">Example</h2><p>Guide</p></section></article>`;
  const route = {
    url: `${prefix}${url}`,
    canonicalPath: `${prefix}${canonical}`,
    markdownPath: `${prefix}${url}.md`,
    platform,
    defaultPlatform: platform,
  };
  await mkdir(path.join(root, '__static/docs-search'), { recursive: true });
  await mkdir(path.join(root, `${prefix}${url}`), { recursive: true });
  await writeFile(
    path.join(root, '__static/docs-routes.json'),
    JSON.stringify([route]),
  );
  await writeFile(
    path.join(root, '__static/docs-search/zh-CN.json'),
    JSON.stringify([{ url: route.canonicalPath, title: 'Guide' }]),
  );
  await writeFile(path.join(root, `${prefix}${url}/index.html`), html);
  await writeFile(path.join(root, `${prefix}${url}.md`), markdown);
  await writeFile(
    path.join(root, 'sitemap.xml'),
    `<urlset><url><loc>https://docs.example${route.url}</loc></url></urlset>`,
  );
  const records = await exportPublishedCnRecords({
    pages: [{ url: route.canonicalPath, title: 'Guide' }],
    routes: [
      route as Parameters<typeof exportPublishedCnRecords>[0]['routes'][number],
    ],
    readMarkdown: async () => markdown,
    readRenderedHtml: async () => html,
  });
  async function audit(changed = records) {
    await writeFile(path.join(root, 'records.json'), JSON.stringify(changed));
    const result = spawnSync(
      process.execPath,
      [
        'scripts/search/audit-cn-coverage.mjs',
        `--records=${root}/records.json`,
        `--html=${root}`,
        `--out=${root}/report.json`,
      ],
      { encoding: 'utf8' },
    );
    const report = JSON.parse(
      await readFile(path.join(root, 'report.json'), 'utf8'),
    );
    return { result, report };
  }
  return { audit, records, root, route };
}

it.each(['/zh-CN', ''])(
  'accepts genuine Windows/C++ guide labels from the exporter (%s)',
  async (prefix) => {
    const f = await fixture(prefix);
    expect(f.records[0].platform).toEqual(['windows', 'cpp-all-platforms']);
    const { result, report } = await f.audit();
    expect(result.status, result.stderr).toBe(0);
    expect(report.findings.platformMetadataMismatch).toEqual([]);
  },
);
it('accepts native and C# sections together while rejecting a forged C++ label on C#', async () => {
  const f = await fixture('/zh-CN', 'mixed');
  expect((await f.audit()).result.status).toBe(0);
  const { result, report } = await f.audit(
    f.records.map((r) =>
      r.sectionTitle === 'CSharp'
        ? { ...r, platform: ['windows', 'cpp-all-platforms'] }
        : r,
    ),
  );
  expect(result.status).toBe(1);
  expect(report.findings.platformMetadataMismatch).toHaveLength(1);
  expect(report.findings.platformMetadataMismatch[0].url).toContain('#csharp');
});
it('accepts headless SDK records but rejects a forged C++ label on the mixed parent', async () => {
  const f = await fixture('/zh-CN', 'headless');
  for (const anchor of ['steps', 'native', 'csharp'])
    expect(f.records.some((r) => r.url.endsWith(`#${anchor}`))).toBe(true);
  expect((await f.audit()).result.status).toBe(0);
  const { result, report } = await f.audit(
    f.records.map((r) =>
      r.url.endsWith('#steps')
        ? { ...r, platform: ['windows', 'cpp-all-platforms'] }
        : r,
    ),
  );
  expect(result.status).toBe(1);
  expect(report.findings.platformMetadataMismatch).toHaveLength(1);
  expect(report.findings.platformMetadataMismatch[0].url).toContain('#steps');
});
it('accepts the same genuine applicability set in either order', async () => {
  const f = await fixture('/zh-CN');
  expect(
    (
      await f.audit(
        f.records.map((r) => ({
          ...r,
          platform: ['cpp-all-platforms', 'windows'],
        })),
      )
    ).result.status,
  ).toBe(0);
});
it('rejects unsupported extra tags when the matching Markdown artifact is missing', async () => {
  const f = await fixture('/zh-CN');
  await rm(path.join(f.root, f.route.markdownPath));
  const { result, report } = await f.audit();
  expect(result.status).toBe(1);
  expect(report.findings.platformMetadataMismatch).toHaveLength(1);
});
it.each(['ios', 'server', 'rtm', 'csharp'] as const)(
  'rejects a forged native C++ label for %s',
  async (kind) => {
    const f = await fixture('/zh-CN', kind);
    expect((await f.audit()).result.status).toBe(0);
    const { result, report } = await f.audit(
      f.records.map((r) => ({
        ...r,
        platform: [...(r.platform ?? []), 'cpp-all-platforms'],
      })),
    );
    expect(result.status).toBe(1);
    expect(report.findings.platformMetadataMismatch.length).toBeGreaterThan(0);
  },
);
it.each([
  { tags: ['cpp-all-platforms'] },
  { tags: ['windows', 'cpp-all-platforms', 'ios'] },
  { tags: ['windows', 'cpp-all-platforms', 'cpp-all-platforms'] },
  { tags: ['windows'] },
])('rejects wrong native guide tags $tags', async ({ tags }) => {
  const f = await fixture('/zh-CN');
  const { result, report } = await f.audit(
    f.records.map((r) => ({ ...r, platform: tags })),
  );
  expect(result.status).toBe(1);
  expect(report.findings.platformMetadataMismatch.length).toBeGreaterThan(0);
});
