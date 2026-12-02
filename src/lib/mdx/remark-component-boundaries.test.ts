import { compile } from '@mdx-js/mdx';
import { describe, expect, it } from 'vitest';
import { createDocsMdxOptions } from './docs-preset';
import { remarkComponentBoundaries } from './remark-component-boundaries';
import { remarkNormalizeLegacyHeadingAnchors } from './remark-normalize-legacy-heading-anchors';

async function compiled(source: string, region: 'cn' | 'global' = 'cn') {
  const configure = createDocsMdxOptions(region);
  if (typeof configure !== 'function')
    throw new Error('Missing MDX configuration');
  return String(
    await compile(source, { ...(await configure('bundler')), jsx: true }),
  );
}
const table =
  '<ParameterList>\n<Parameter name="value">Value.</Parameter>\n</ParameterList>';

describe('anchor-transparent component boundaries', () => {
  it.each(['cn', 'global'] as const)(
    'keeps prose spacing through empty aliases in %s',
    async (region) => {
      const result = await compiled(
        'First paragraph.\n\n<a id="paragraph-target" />\n\nSecond paragraph.\n\n<a id="list-target" />\n\n- Item\n\n<a id="after-list" />\n\nAfter the list.\n\n## Section\n\n<a id="section-target" />\n\nSection prose.',
        region,
      );
      expect(result).toContain('data-docs-prose-gap="paragraph"');
      expect(result.match(/data-docs-prose-gap="list"/g)).toHaveLength(2);
      expect(result).toContain('data-docs-prose-gap="heading-2"');
      for (const id of [
        'paragraph-target',
        'list-target',
        'after-list',
        'section-target',
      ]) {
        expect(result).toContain(`id="${id}"`);
      }
    },
  );
  it.each(['cn', 'global'] as const)(
    'preserves any number of anchor IDs between native tables in %s',
    async (region) => {
      const anchors = Array.from(
        { length: 7 },
        (_, i) => `<a id="gap-${i}"></a>`,
      ).join('\n\n');
      const result = await compiled(
        `${table}\n\n${anchors}\n\n${table}`,
        region,
      );
      expect(result.match(/data-docs-related-gap="api-table"/g)).toHaveLength(
        7,
      );
      for (let i = 0; i < 7; i++) expect(result).toContain(`id="gap-${i}"`);
      expect(result.match(/name="value"/g)).toHaveLength(2);
    },
  );

  it('does not treat a normal paragraph as part of a component group', async () => {
    const result = await compiled(
      `${table}\n\nOrdinary prose.\n\n<a id="prose-gap"></a>\n\n${table}`,
    );
    expect(result).not.toContain('data-docs-related-gap');
    expect(result).toContain('Ordinary prose.');
    expect(result).toContain('id="prose-gap"');
  });

  it('does not annotate links or nonempty anchors', async () => {
    const result = await compiled(
      `${table}\n\n<a id="linked" href="/related">Related</a>\n\n${table}`,
    );
    expect(result).not.toContain('data-docs-related-gap');
    expect(result).toContain('href="/related"');
    expect(result).toContain('Related');
  });

  it('keeps real links and explicit non-prose headings as prose boundaries', async () => {
    for (const source of [
      'First.\n\n<a id="real-link" href="/related">Related</a>\n\nSecond.',
      '<h2 className="not-prose">Widget</h2>\n\n<a id="widget-alias" />\n\nParagraph.',
    ]) {
      expect(await compiled(source)).not.toContain('data-docs-prose-gap');
    }
  });

  it('classifies an image and table structurally without changing their contents', async () => {
    const result = await compiled(
      '![Diagram](/diagram.svg)\n\n<a id="image-gap"></a>\n\n| Name | Value |\n| --- | --- |\n| a | b |',
    );
    expect(result).toContain('data-docs-related-gap="component"');
    expect(result).toContain('src="/diagram.svg"');
    expect(result).toContain('id="image-gap"');
  });

  it('retains heading anchor normalization', async () => {
    const result = await compiled(
      '<a id="details"></a>\n\n## Details\n\nParagraph.',
    );
    expect(result).toContain('id="details"');
    expect(result).not.toContain('data-docs-related-gap');
  });
});

it('is idempotent and does not duplicate bridge metadata', async () => {
  const first = () => remarkComponentBoundaries();
  const second = () => remarkComponentBoundaries();
  const result = String(
    await compile(`${table}\n\n<a id="once"></a>\n\n${table}`, {
      jsx: true,
      remarkPlugins: [first, second],
    }),
  );
  expect(result.match(/data-docs-related-gap=/g)).toHaveLength(1);
  expect(result).toContain('id="once"');
});

it('preserves normalized Markdown target spans', async () => {
  const result = String(
    await compile(
      '- Item\n\n<a id="old-span"></a>\n\n```ts\nconst x = 1;\n```',
      {
        format: 'md',
        jsx: true,
        remarkPlugins: [
          remarkNormalizeLegacyHeadingAnchors,
          remarkComponentBoundaries,
        ],
      },
    ),
  );
  expect(result).toContain('id="old-span"');
  expect(result).toContain('data-docs-related-gap="component"');
});

it('does not assume a dynamic return description produces a table', async () => {
  const result = await compiled(
    `<ApiReturns>\n<ApiReturnType>void</ApiReturnType>\n{null}\n</ApiReturns>\n\n<a id="dynamic"></a>\n\n${table}`,
  );
  expect(result).toContain('data-docs-related-gap="component"');
  expect(result).not.toContain('data-docs-related-gap="api-table"');
});
