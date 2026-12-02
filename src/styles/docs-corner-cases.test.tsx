import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cleanup } from '@testing-library/react';
import postcss from 'postcss';
import { afterEach, describe, expect, it } from 'vitest';
import { renderDocsMdx } from '@/test/render-docs-mdx';

afterEach(cleanup);

describe('documentation layout corner fixtures', () => {
  it('lets prose and mixed image text use their containing block width', async () => {
    const css = postcss.parse(
      await readFile('src/styles/docs-layout.css', 'utf8'),
    );
    const limits: string[] = [];
    css.walkDecls('max-inline-size', (declaration) => {
      limits.push(declaration.value);
    });
    expect(limits).toEqual(['100%', '100%']);
  });

  for (const locale of ['zh-CN', 'en'] as const) {
    // This integration fixture includes cold production MDX/Shiki startup.
    it(`uses the production body and preserves image prose in ${locale}`, async () => {
      const result = await renderDocsMdx(
        await readFile(
          resolve('src/styles/fixtures/docs-corner-cases.mdx'),
          'utf8',
        ),
        locale,
      );
      const output = resolve('.agent/artifacts/docs-corner-audit');
      await mkdir(output, { recursive: true });
      await writeFile(
        resolve(output, `fixture-${locale}.html`),
        `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Corner spacing fixtures · ${locale}</title><link rel="stylesheet" href="/styles/${locale === 'zh-CN' ? 'app.zh-cn.css' : 'app.css'}"><body><header>诊断样例，不是已发布页面</header><article lang="${locale}" style="max-width:960px;margin:20px auto;padding:0 16px"><div class="prose max-w-none">${result.container.innerHTML}</div></article></body></html>`,
      );
      const node = (id: string) => {
        const element = result.container.querySelector(
          `[data-corner-case="${id}"]`,
        );
        if (!element) throw new Error(`Missing corner fixture: ${id}`);
        return element;
      };
      expect(
        result.container.querySelectorAll('[data-corner-case]'),
      ).toHaveLength(13);
      expect(
        node('width-inheritance').querySelector('li li figure.shiki'),
      ).not.toBeNull();
      expect(
        node('width-inheritance').querySelector('li li .docs-callout'),
      ).not.toBeNull();
      expect(
        node('platform-prose').querySelector('[data-platform-panel]'),
      ).toHaveClass('docs-body');
      const runs = node('mixed-image-prose').querySelectorAll(
        '[data-docs-prose-run]',
      );
      expect(runs).toHaveLength(2);
      expect(runs[0]).toHaveTextContent('说明文字');
      expect(runs[0].querySelector('strong')).not.toBeNull();
      expect(runs[0].querySelector('a')).toHaveAttribute(
        'href',
        'https://example.com/guide',
      );
      expect(runs[1].querySelector('code')).toHaveTextContent('inlineCode');
      expect(
        node('mixed-image-prose').querySelector('#inline-image-alias'),
      ).not.toBeNull();
      expect(
        node('mixed-linked-image').querySelectorAll('[data-docs-prose-run]'),
      ).toHaveLength(1);
      expect(
        node('pure-linked-image').querySelector('[data-docs-prose-run]'),
      ).toBeNull();
      expect(node('pure-linked-image').querySelector('a')).toHaveAttribute(
        'href',
        'https://example.com/guide',
      );
      expect(
        node('pure-linked-image').querySelector('img[alt="状态图标"]'),
      ).toHaveClass('inline-block');
      expect(
        node('reference-image-prose').querySelectorAll('[data-docs-prose-run]'),
      ).toHaveLength(2);
      expect(
        node('formatted-image-prose').querySelector(
          '[data-docs-prose-run] strong',
        ),
      ).not.toBeNull();
      expect(node('plain-image-prose').querySelector('p')).toHaveAttribute(
        'data-docs-image-prose',
      );
      expect(
        node('prose-aliases').querySelector('#heading-two-alias'),
      ).toHaveAttribute('data-docs-prose-gap', 'heading-2');
      expect(
        node('prose-aliases').querySelector('#paragraph-span'),
      ).toHaveAttribute('data-docs-prose-gap', 'paragraph');
    }, 20_000);
  }
});
