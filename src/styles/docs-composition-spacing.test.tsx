import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderDocsMdx } from '@/test/render-docs-mdx';

const output = resolve('.agent/artifacts/docs-spacing-v2');
const fixture = resolve('src/styles/fixtures/docs-composition-spacing.mdx');

afterEach(cleanup);

describe('composition spacing production-registry fixture', () => {
  for (const locale of ['zh-CN', 'en'] as const) {
    // This integration fixture includes cold production MDX/Shiki startup.
    it(`preserves semantic containers for ${locale}`, async () => {
      const rendered = await renderDocsMdx(
        await readFile(fixture, 'utf8'),
        locale,
      );
      const cases = rendered.container.querySelectorAll('[data-spacing-case]');
      expect(cases).toHaveLength(39);
      const node = (id: string) => {
        const element = rendered.container.querySelector(
          `[data-spacing-case="${id}"]`,
        );
        if (!element) throw new Error(`Missing spacing fixture: ${id}`);
        return element;
      };
      expect(node('prose-pairs').querySelectorAll('p')).toHaveLength(3);
      expect(
        node('section-rhythm').querySelectorAll('h2, h3, h4'),
      ).toHaveLength(3);
      expect(
        node('leading-prose-alias').querySelector('#prose-alias'),
      ).not.toBeNull();
      expect(node('leading-section').querySelectorAll('h2')).toHaveLength(2);
      expect(node('nested-table').querySelector('li table')).not.toBeNull();
      expect(node('rich-cell').querySelector('td ul')).not.toBeNull();
      expect(
        node('rich-cell').querySelector('td [data-docs-image]'),
      ).not.toBeNull();
      expect(
        node('parameter').querySelector('[data-parameter-description] > ul'),
      ).not.toBeNull();
      expect(
        node('returns').querySelector('[data-api-return-description] > ul'),
      ).not.toBeNull();
      expect(
        node('callout').querySelector('.docs-callout figure'),
      ).not.toBeNull();
      expect(
        node('tabs').querySelector('[role="tabpanel"] table'),
      ).not.toBeNull();
      expect(
        node('accordion').querySelector('[role="region"][data-state="open"]'),
      ).not.toBeNull();
      expect(node('steps').querySelectorAll('.fd-step')).toHaveLength(2);
      expect(
        node('nested-parameters').querySelector(
          '[data-parameter-nested="true"] li',
        ),
      ).not.toBeNull();
      expect(
        node('anchored-tabs').querySelector('#spacing-legacy-first'),
      ).not.toBeNull();
      expect(
        node('anchored-tabs').querySelector('#spacing-legacy-last'),
      ).not.toBeNull();
      expect(
        node('type-only-return').querySelector(
          '[data-api-return-layout="type"]',
        ),
      ).not.toBeNull();
      expect(
        node('anchored-components').querySelectorAll(
          '[data-docs-related-gap="api-table"]',
        ),
      ).toHaveLength(3);
      await mkdir(output, { recursive: true });
      await writeFile(
        resolve(output, 'sample.svg'),
        '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="100"><rect width="240" height="100" rx="8" fill="#b7cfdf"/><path d="M20 70h200M20 30h110" stroke="#33556f" stroke-width="6"/></svg>',
      );
      const css = locale === 'zh-CN' ? 'app.zh-cn.css' : 'app.css';
      await writeFile(
        resolve(output, `fixture-${locale}.html`),
        `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>组合间距契约样例 · ${locale}</title><link rel="stylesheet" href="/src/styles/${css}?direct"><body style="margin:0"><header style="padding:16px;background:var(--background);color:var(--foreground)">组合间距契约样例（不是已发布文档） · ${locale}</header><article lang="${locale}" style="max-width:800px;margin:24px auto;padding:0 20px"><div class="prose max-w-none"><div class="docs-body">${rendered.container.innerHTML}</div></div></article></body></html>`,
      );
    }, 20_000);
  }
});
