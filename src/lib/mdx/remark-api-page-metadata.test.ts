import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { compile } from '@mdx-js/mdx';
import { frontmatter } from 'fumadocs-core/content/md/frontmatter';
import { describe, expect, it } from 'vitest';
import type { ApiPageMetadata } from '../api-correspondence/page-navigation';
import { createDocsMdxOptions } from './docs-preset';

async function metadata(
  value: string,
  filePath: string,
  parsedFrontmatter?: unknown,
) {
  const options = await createDocsMdxOptions('cn')('bundler');
  const parsed = frontmatter(value);
  const compiled = await compile(
    {
      path: filePath,
      value: parsed.content,
      data: { frontmatter: parsedFrontmatter ?? parsed.data },
    },
    { ...options, rehypePlugins: [] },
  );
  const exports = (compiled.data as Record<string, unknown>)['mdx-export'] as {
    name: string;
    value: ApiPageMetadata;
  }[];
  return exports?.find((item) => item.name === 'apiPageMetadata')?.value;
}
describe('page navigation identity from actual compilation', () => {
  it.each(['cpp', 'java'])(
    'keeps pinned %s document-family fingerprints aligned with the real frontmatter schema',
    async (platform) => {
      const { docs } = await import('../../../source.config');
      const registry = JSON.parse(
        await readFile(
          path.join(
            process.cwd(),
            'content/api-correspondence/page-groups.zh-cn.json',
          ),
          'utf8',
        ),
      ) as {
        groups: {
          members: {
            url: string;
            fingerprint: string;
            evidence: { sourcePath: string };
          }[];
        }[];
      };
      const member = registry.groups[0].members.find((entry) =>
        entry.url.includes(`/${platform}/`),
      );
      if (!member) throw new Error('Missing registered document family');
      const filename = path.join(
        process.cwd(),
        'content/docs',
        member.evidence.sourcePath,
      );
      const source = await readFile(filename, 'utf8');
      const schema = docs.docs.schema;
      if (!schema || typeof schema === 'function')
        throw new Error('Expected the maintained frontmatter schema');
      const parsed = schema.parse(frontmatter(source).data);
      const compiled = await metadata(source, filename, parsed);
      expect(compiled?.fingerprint).toBe(member.fingerprint);
    },
  );

  it('captures the same document identity for actual macOS/Android publish pages', async () => {
    for (const platform of ['macos', 'android']) {
      const relative = `zh-CN/api-reference/rtc/${platform}/(current)/publishnsubscribe.mdx`;
      const filename = path.join(process.cwd(), 'content/docs', relative);
      const result = await metadata(await readFile(filename, 'utf8'), filename);
      expect(result).toMatchObject({
        schemaVersion: 1,
        sourcePath: relative,
        documentId: 'toc_publishnsubscribe',
      });
      expect(result?.fingerprint).toMatch(/^[a-f0-9]{64}$/);
    }
  });
  it('fingerprints actual page content and source path', async () => {
    const filename =
      '/repo/content/docs/zh-CN/api-reference/rtc/macos/(current)/publishnsubscribe.mdx';
    const first = await metadata(
      '<a id="toc_publishnsubscribe"></a>\n\n## Topic\n\nOne.',
      filename,
    );
    const changed = await metadata(
      '<a id="toc_publishnsubscribe"></a>\n\n## Topic\n\nTwo.',
      filename,
    );
    expect(first?.fingerprint).not.toBe(changed?.fingerprint);
  });
  it('produces identical identities with runtime or bundler frontmatter padding', async () => {
    const filename =
      '/repo/content/docs/zh-CN/api-reference/rtc/macos/(current)/publishnsubscribe.mdx';
    const body = '<a id="toc_publishnsubscribe"></a>\n\n## API\n\nText.';
    expect((await metadata(body, filename))?.fingerprint).toBe(
      (await metadata(`${'\n'.repeat(10)}${body}\n`, filename))?.fingerprint,
    );
  });
  it('does not classify member anchors or unmarked headings as document identities', async () => {
    const result = await metadata(
      '<a id="api_engine_release"></a>\n\n## release\n\n```cpp\nvoid release();\n```',
      '/repo/content/docs/zh-CN/api-reference/rtc/macos/(current)/initialize.mdx',
    );
    expect(result?.documentId).toBeUndefined();
  });
  it('does not expose page navigation metadata for English or ordinary guide content', async () => {
    expect(
      await metadata(
        '## Page',
        '/repo/content/docs/en/api-reference/rtc/macos/initialize.mdx',
      ),
    ).toBeUndefined();
    expect(
      await metadata(
        '## Page',
        '/repo/content/docs/zh-CN/realtime-media/rtc/initialize.mdx',
      ),
    ).toBeUndefined();
  });
});
