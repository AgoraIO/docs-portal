import { compile } from '@mdx-js/mdx';
import { remarkLLMs } from 'fumadocs-core/mdx-plugins/remark-llms';
import type { Root } from 'mdast';
import { describe, expect, it } from 'vitest';
import { remarkImageProse } from './remark-image-prose';

describe('mixed image prose', () => {
  it('exports static DocsImage nodes while preserving examples and dynamic sources', async () => {
    const image = '<DocsImage src="/flow.svg" alt="Flow" displayWidth="75%" />';
    const dynamic = '<DocsImage src={url} alt="Example" />';
    const example = `\`\`\`mdx\n${image}\n\`\`\``;
    const file = await compile([image, dynamic, example].join('\n\n'), {
      remarkPlugins: [remarkImageProse, [remarkLLMs, { _data: true }]],
    });
    expect(file.data.markdown).toBe(
      `![Flow](/flow.svg)\n\n${dynamic}\n\n${example}\n`,
    );
  });

  it('preserves all original phrasing nodes and their order, and is idempotent', () => {
    const tree: Root = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'text', value: 'Before ' },
            {
              type: 'strong',
              children: [{ type: 'text', value: 'important' }],
            },
            { type: 'image', url: '/diagram.svg', alt: 'Diagram' },
            { type: 'inlineCode', value: 'after()' },
            {
              type: 'mdxJsxTextElement',
              name: 'a',
              attributes: [
                { type: 'mdxJsxAttribute', name: 'id', value: 'kept' },
              ],
              children: [],
            },
          ],
        },
      ],
    };
    const original = structuredClone(tree);
    const transform = remarkImageProse();
    transform(tree);
    const paragraph = tree.children[0];
    if (paragraph.type !== 'paragraph') throw new Error('Missing paragraph');
    const restored = paragraph.children.flatMap((child) =>
      child.type === 'mdxJsxTextElement' && child.name === 'span'
        ? child.children
        : [child],
    );
    expect(restored).toEqual(
      original.children[0].type === 'paragraph'
        ? original.children[0].children
        : [],
    );
    const once = structuredClone(tree);
    transform(tree);
    expect(tree).toEqual(once);
  });

  it('leaves pure images, image links and explicit inline icons unchanged', () => {
    const tree: Root = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [{ type: 'image', url: '/a.svg', alt: 'Image' }],
        },
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              url: '/guide',
              children: [
                {
                  type: 'imageReference',
                  identifier: 'diagram',
                  referenceType: 'full',
                },
              ],
            },
          ],
        },
        {
          type: 'paragraph',
          children: [
            { type: 'text', value: 'Status ' },
            {
              type: 'mdxJsxTextElement',
              name: 'InlineImage',
              attributes: [],
              children: [],
            },
          ],
        },
      ],
    };
    const original = structuredClone(tree);
    remarkImageProse()(tree);
    expect(tree).toEqual(original);
  });
});
