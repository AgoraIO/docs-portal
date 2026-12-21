import { compile } from '@mdx-js/mdx';
import { remarkDirectiveAdmonition } from 'fumadocs-core/mdx-plugins';
import remarkDirective from 'remark-directive';
import { glob } from 'tinyglobby';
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
  it('passes through source-declared migration warning codes', async () => {
    const { docs } = await import('../../source.config');
    const schema = docs.docs.schema;
    if (!schema || typeof schema === 'function') {
      throw new Error(
        'Expected an object schema for documentation frontmatter.',
      );
    }
    const warnings = [
      { code: 'empty-source-body' },
      { code: 'another-warning' },
    ];
    const parsed = schema.parse({ title: 'Example', _migration: { warnings } });
    expect(parsed._migration?.warnings).toEqual(warnings);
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

  it('drops invalid optional methods without rejecting the document', async () => {
    const { docs } = await import('../../source.config');
    const schema = docs.docs.schema;
    if (!schema || typeof schema === 'function')
      throw new Error('Expected docs schema');
    expect(
      schema.safeParse({
        httpMethod: 'POST',
        httpMethods: { create: 'POST', query: 'GET' },
      }).success,
    ).toBe(true);
    const result = schema.parse({
      title: 'Still readable',
      httpMethod: 'FETCH',
      httpMethods: { create: 'post', query: 'GET' },
    });
    expect(result.title).toBe('Still readable');
    expect(result.httpMethod).toBeUndefined();
    expect(result.httpMethods).toEqual({ query: 'GET' });
  });

  it('collects retained current-version docs and metadata with the production glob engine', async () => {
    const { docs } = await import('../../source.config');
    for (const [patterns, retained, retired] of [
      [
        docs.docs.files ?? [],
        'zh-CN/api-reference/rtc/android/(current)/api-channelmediarelayconfiguration-removedestchannelinfo.mdx',
        'zh-CN/api-reference/rtc/android/(current)/cloud-media-relay/media-push.mdx',
      ],
      [
        docs.meta.files ?? [],
        'zh-CN/api-reference/rtc/android/(current)/cloud-media-relay/meta.json',
        'zh-CN/realtime-media/fusion-cdn/meta.json',
      ],
    ] as const) {
      // Fumadocs normalizes backslashes to slashes before Vite expands globs.
      const normalized = patterns.map(
        (pattern) => `./${pattern.replaceAll('\\', '/')}`,
      );
      const files = await glob(normalized, { cwd: 'content/docs' });
      expect(files).toContain(retained);
      expect(files).not.toContain(retired);
    }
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

  it('retains ancestor metadata when previewing a current-version subtree', async () => {
    process.env.DOCS_DEV_SCOPE =
      'zh-CN/api-reference/rtc/android/(current)/cloud-media-relay';
    vi.resetModules();
    const { docs } = await import('../../source.config');
    const files = await glob(docs.meta.files ?? [], { cwd: 'content/docs' });
    expect(files).toContain(
      'zh-CN/api-reference/rtc/android/(current)/meta.json',
    );
    expect(files).toContain(
      'zh-CN/api-reference/rtc/android/(current)/cloud-media-relay/meta.json',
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
