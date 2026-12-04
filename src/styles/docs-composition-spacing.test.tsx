import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cleanup } from '@testing-library/react';
import { load } from 'cheerio';
import postcss from 'postcss';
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
      expect(cases).toHaveLength(45);
      const node = (id: string) => {
        const element = rendered.container.querySelector(
          `[data-spacing-case="${id}"]`,
        );
        if (!element) throw new Error(`Missing spacing fixture: ${id}`);
        return element;
      };
      expect(node('prose-pairs').querySelectorAll('p')).toHaveLength(3);
      for (const id of [
        'anchored-prose-paragraphs',
        'anchored-list-paragraphs',
      ]) {
        expect(
          node(id).querySelectorAll('[data-docs-prose-gap="paragraph"]'),
        ).toHaveLength(2);
      }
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
        node('nested-not-prose').querySelectorAll('.not-prose p'),
      ).toHaveLength(9);
      expect(
        node('nested-not-prose-edges').querySelector('.not-prose td > ul'),
      ).not.toBeNull();
      expect(
        node('direct-not-prose-paragraphs').querySelectorAll('p.not-prose'),
      ).toHaveLength(6);
      expect(
        node('nested-not-prose-image').querySelectorAll(
          '.docs-callout .not-prose [data-review-image]',
        ),
      ).toHaveLength(2);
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

// Match the real selectors with Cheerio: happy-dom cannot parse these
// relational selectors. Chrome QA additionally checks computed margins.
it('keeps nested not-prose content outside composition margin rules', async () => {
  const $ = load(`<div class="docs-body">
    <div class="not-prose"><table><tbody><tr><td>
      <p>First</p><p>Middle</p><p>Last</p><ul><li>First</li><li>Last</li></ul>
      <p><img data-docs-image src="/sample.svg" alt="Custom image"></p>
    </td></tr></tbody></table></div>
    <table><tbody><tr><td class="not-prose">
      <p>First</p><p>Middle</p><p>Last</p>
    </td><td><div class="prose-no-margin not-prose">
      <p>First</p><p>Middle</p><p>Last</p>
    </div></td></tr></tbody></table>
    <div class="not-prose"><div class="fd-step"><p>Custom step</p></div>
      <div data-parameter-description><p>Custom parameter</p></div>
      <div data-api-return-description><p>Custom return</p></div>
      <div data-mdx-tabs-root><div role="tabpanel"><p>Custom tab</p></div></div>
      <div class="docs-callout"><div><div><p>Custom callout</p></div></div></div>
      <div role="region"><div class="prose-no-margin"><p>Custom accordion</p></div></div>
    </div>
    <table><tbody><tr><td data-prose-control><p>First</p><p>Middle</p><p>Last</p></td></tr></tbody></table>
  </div>`);
  const css = postcss.parse(
    await readFile('src/styles/docs-composition-spacing.css', 'utf8'),
  );
  const protectedNodes = $(
    '.not-prose p, .not-prose ul, .not-prose li, .not-prose img',
  );
  const matchingRules: string[] = [];
  css.walkRules((rule) => {
    if (
      !rule.nodes.some(
        (node) => node.type === 'decl' && node.prop.startsWith('margin-block'),
      )
    )
      return;
    if (protectedNodes.filter(rule.selector).length > 0)
      matchingRules.push(rule.selector);
  });
  expect(matchingRules).toEqual([]);
  const control = $('[data-prose-control] > p:nth-child(2)');
  let contained = false;
  css.walkRules((rule) => {
    if (
      control.is(rule.selector) &&
      rule.nodes.some(
        (node) =>
          node.type === 'decl' &&
          node.prop === 'margin-block' &&
          node.value === 'var(--docs-space-contained)',
      )
    )
      contained = true;
  });
  expect(contained).toBe(true);
});

for (const { name, html, selector } of [
  {
    name: 'preserves paragraph-level not-prose resets in tables and lists',
    html: `<div class="docs-body"><table><tbody><tr><td>
      <p class="not-prose">First</p><p class="not-prose">Middle</p><p class="not-prose">Last</p>
    </td></tr></tbody></table><ul><li>
      <p class="not-prose">First</p><p class="not-prose">Middle</p><p class="not-prose">Last</p>
    </li></ul></div>`,
    selector: 'p.not-prose',
  },
  {
    name: 'keeps callout image resets outside nested not-prose subtrees',
    html: `<div class="docs-body"><div class="docs-callout"><div><div>
      <div class="not-prose"><p><span>Custom UI</span>
        <img data-docs-image src="sample.svg" />
        <button data-docs-image><img src="sample.svg" /></button>
      </p></div>
      <p><button data-docs-image data-image-control><img src="sample.svg" /></button></p>
    </div></div></div></div>`,
    selector: '.not-prose [data-docs-image], .not-prose img',
  },
]) {
  it(name, async () => {
    const $ = load(html);
    const css = postcss.parse(
      await readFile('src/styles/docs-composition-spacing.css', 'utf8'),
    );
    const leaks: string[] = [];
    const controlRules: string[] = [];
    css.walkRules((rule) => {
      const margins = rule.nodes.filter(
        (node) => node.type === 'decl' && node.prop.startsWith('margin-block'),
      );
      if (!margins.length) return;
      if ($(selector).filter(rule.selector).length) leaks.push(rule.selector);
      if ($('[data-image-control]').is(rule.selector))
        controlRules.push(rule.selector);
    });
    expect(leaks).toEqual([]);
    if ($('[data-image-control]').length)
      expect(controlRules).not.toHaveLength(0);
  });
}
