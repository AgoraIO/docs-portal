import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cleanup } from '@testing-library/react';
import postcss from 'postcss';
import { afterEach, expect, it } from 'vitest';
import { renderDocsMdx } from '@/test/render-docs-mdx';

afterEach(cleanup);
for (const locale of ['zh-CN', 'en'] as const) {
  it(`renders platform boundary fixtures in ${locale}`, async () => {
    const r = await renderDocsMdx(
      await readFile('src/styles/fixtures/docs-platform-boundary.mdx', 'utf8'),
      locale,
    );
    expect(r.container.querySelectorAll('[data-card-case]')).toHaveLength(6);
    const css = postcss.parse(
      await readFile('src/styles/docs-prose-spacing.css', 'utf8'),
    );
    const rules: postcss.Rule[] = [];
    css.walkRules((rule) => {
      if (rule.selector.includes('[data-platform-group="structured"]'))
        rules.push(rule);
    });
    expect(rules).toHaveLength(1);
    const rule = rules[0];
    // Real-browser geometry covers the relational selector; happy-dom does
    // not implement its nested :not/:where branches. Keep the native panel
    // structure and alias controls in the production-registry fixture here.
    expect(
      r.container.querySelectorAll(
        '[data-platform-group="structured"] > [data-platform-panel] > h2',
      ),
    ).toHaveLength(3);
    expect(r.container.querySelector('#leading-platform-alias')).not.toBeNull();
    expect(r.container.querySelector('#platform-heading-alias')).not.toBeNull();
    expect(
      rule.nodes.some(
        (node) =>
          node.type === 'decl' &&
          node.prop === 'margin-block-start' &&
          node.value === '2rem',
      ),
    ).toBe(true);
    await mkdir('.agent/artifacts/docs-cards-spacing', { recursive: true });
    await writeFile(
      `.agent/artifacts/docs-cards-spacing/fixture-${locale}.html`,
      `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>平台区块边界回归</title><link rel="stylesheet" href="/styles/${locale === 'en' ? 'app.css' : 'app.zh-cn.css'}"><body><article style="max-width:960px;margin:24px auto;padding:0 16px"><div class="prose max-w-none">${r.container.innerHTML}</div></article></body></html>`,
    );
  }, 20000);
}
