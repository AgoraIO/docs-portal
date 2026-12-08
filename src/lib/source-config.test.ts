import { readFileSync } from 'node:fs';
import { compile } from '@mdx-js/mdx';
import { remarkDirectiveAdmonition } from 'fumadocs-core/mdx-plugins';
import { load } from 'js-yaml';
import remarkDirective from 'remark-directive';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createScopedDocsFiles } from './docs-dev-scope';
import { directiveCalloutTypes } from './mdx/directive-callouts';

async function compileDirectiveCallout(
  directive: string,
  types: Record<string, string>,
) {
  return String(
    await compile(`:::${directive}\nCallout body.\n:::`, {
      format: 'mdx',
      jsx: true,
      remarkPlugins: [
        remarkDirective,
        [
          remarkDirectiveAdmonition,
          {
            types,
          },
        ],
      ],
    }),
  );
}

describe('source config', () => {
  it.each([
    'zh-CN/api-reference/local-server-recording/java/legacy/(current)/classio-1-1agora-1-1recording-1-1common-1-1-common.mdx',
    'zh-CN/api-reference/rtc/csharp-windows/(current)/device-management/mobile-camera.mdx',
    'zh-CN/api-reference/rtc/csharp-windows/(current)/play/rhythmplayer.mdx',
    'zh-CN/api-reference/rtc/csharp-windows/(current)/video/video-prenpro/face-detection.mdx',
    'zh-CN/api-reference/rtc/harmonyos/(current)/class-musiccollection.mdx',
    'zh-CN/realtime-media/danmaku/reference/release-notes.mdx',
  ])('retains the declared empty-source warning from %s', async (file) => {
    const { docs } = await import('../../source.config');
    const source = readFileSync(`content/docs/${file}`, 'utf8');
    const frontmatter = load(source.split('---')[1]);
    const schema = docs.docs.schema;
    if (!schema || typeof schema === 'function') {
      throw new Error(
        'Expected an object schema for documentation frontmatter.',
      );
    }
    const parsed = schema.parse(frontmatter);

    expect(parsed._migration?.warnings).toContainEqual({
      code: 'empty-source-body',
    });
  });

  afterEach(() => {
    delete process.env.DOCS_DEV_SCOPE;
    vi.resetModules();
  });

  it('publishes only docs and navigation metadata, retaining retired sources on disk', async () => {
    const { docs } = await import('../../source.config');

    expect(docs.docs.files).toContain('zh-CN/realtime-media/rtc/**/*.{md,mdx}');
    expect(
      docs.docs.files?.every(
        (file) =>
          !file.includes('fusion-cdn') && !file.includes('view-live-data'),
      ),
    ).toBe(true);
    expect(docs.meta.files?.every((file) => !file.includes('fusion-cdn'))).toBe(
      true,
    );
  }, 30000);

  it('creates scoped docs collection globs for a focused dev subtree', () => {
    expect(createScopedDocsFiles('en/ai/openai-realtime')).toEqual({
      docs: ['en/ai/openai-realtime/**/*.{mdx,md}'],
      meta: [
        'meta.{json,yaml}',
        'en/meta.{json,yaml}',
        'en/ai/meta.{json,yaml}',
        'en/ai/openai-realtime/**/meta.{json,yaml}',
      ],
    });
  });

  it('applies DOCS_DEV_SCOPE to the source config', async () => {
    process.env.DOCS_DEV_SCOPE = 'en/ai/get-started';
    vi.resetModules();

    const scopedConfig = await import('../../source.config');

    expect(scopedConfig.docs.docs.files?.length).toBeGreaterThan(0);
    expect(
      scopedConfig.docs.docs.files?.every((file) =>
        file.startsWith('en/ai/get-started/'),
      ),
    ).toBe(true);
    expect(scopedConfig.docs.meta.files).toContain('en/ai/meta.{json,yaml}');
    expect(scopedConfig.docs.meta.files).not.toContain(
      'zh-CN/realtime-media/meta.json',
    );
  });

  it('maps directive callout aliases to supported Fumadocs callout types', async () => {
    const expectedTypes = {
      caution: 'warning',
      danger: 'error',
      error: 'error',
      info: 'info',
      note: 'info',
      ok: 'success',
      success: 'success',
      tip: 'success',
      warn: 'warning',
      warning: 'warning',
    };

    expect(directiveCalloutTypes).toEqual(expectedTypes);

    await Promise.all(
      Object.entries(expectedTypes).map(async ([directive, calloutType]) => {
        const compiled = await compileDirectiveCallout(
          directive,
          directiveCalloutTypes,
        );

        expect(compiled).toContain(`<CalloutContainer type="${calloutType}">`);
      }),
    );
  });

  it('normalizes legacy heading anchors through the docs MDX pipeline', async () => {
    const { createDocsMdxOptions } = await import('./mdx/docs-preset');
    const configureMdx = createDocsMdxOptions('cn');

    expect(configureMdx).toBeTypeOf('function');

    if (typeof configureMdx !== 'function') {
      throw new Error('Expected docs MDX options to be configured lazily.');
    }

    const mdxOptions = await configureMdx('bundler');
    const compiled = String(
      await compile(
        `
<a id="moduletype"></a>
## ModuleType

<a id="legacy"></a>
## Heading [#canonical]
`,
        {
          ...mdxOptions,
          jsx: true,
        },
      ),
    );

    expect(compiled).not.toContain('<a id="moduletype" />');
    expect(compiled).toContain(
      '<_components.h2 id="moduletype">{"ModuleType"}</_components.h2>',
    );
    expect(compiled).toContain('<a id="legacy" />');
    expect(compiled).toContain(
      '<_components.h2 id="canonical">{"Heading"}</_components.h2>',
    );
  });
});
