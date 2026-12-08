import { describe, expect, it } from 'vitest';
import {
  getCnSourceBody,
  hasCnPrerenderedDocsBody,
} from './cn-static-route-body';
import { createStaticRouteHtml } from './static-route-html';
import { createStaticSeoManifest } from './static-seo';

const url = '/zh-CN/api-reference/test';
const spaHtml = '<html><head></head><body><div id="root"></div></body></html>';
const sourceBody = { title: 'SomeType', anchors: ['old-target'] };
function render(body: string, source = true, path = url) {
  const [page] = createStaticSeoManifest({
    pages: [
      {
        url: path,
        title: 'SomeType',
        ...(source ? { cnSourceBody: sourceBody } : {}),
      },
    ],
  });
  return createStaticRouteHtml({
    page,
    spaHtml,
    routeHtml:
      '<html><head></head><body><article><header><h1>SomeType</h1></header><div data-static-docs-body>' +
      body +
      '</div><aside>本页目录</aside></article></body></html>',
  });
}
describe('Chinese prerendered document body', () => {
  it('accepts a rendered MDX declaration with its published anchor', () => {
    expect(
      render('<div class="docs-body"><a id="old-target"></a></div>'),
    ).toContain('id="old-target"');
  });
  it('rejects a declaration that lost its anchor, even with text elsewhere in the article', () => {
    expect(() => render('<div class="docs-body"></div>')).toThrow(
      'Missing prerendered HTML',
    );
  });
  it('rejects missing ordinary body content regardless of sidebar text', () => {
    expect(() => render('<div class="docs-body"></div>', false)).toThrow(
      'Missing prerendered HTML',
    );
  });
  it('preserves the Global validator and excludes Chinese source metadata from Global manifests', () => {
    expect(
      render('<div class="docs-body"></div>', true, '/en/example'),
    ).toContain('本页目录');
    expect(
      createStaticSeoManifest({
        pages: [{ url: '/en/example', cnSourceBody: sourceBody }],
      })[0],
    ).not.toHaveProperty('cnSourceBody');
  });
});

describe('source expectations for Chinese canonical pages', () => {
  const declaration =
    'title: SomeType\n_migration:\n  warnings:\n    - code: empty-source-body';
  const mdx = (frontmatter: string, body: string) =>
    `---\n${frontmatter}\n---\n${body}`;
  it('requires a title and an explicit migration declaration for a textless source', () => {
    expect(getCnSourceBody(mdx(declaration, ''))).toEqual({
      title: 'SomeType',
      anchors: [],
    });
    expect(getCnSourceBody(mdx('title: SomeType', ''))).toBeUndefined();
    expect(
      getCnSourceBody(mdx('description: Only a description', '')),
    ).toBeUndefined();
    expect(
      getCnSourceBody(mdx(declaration, 'A substantive paragraph.')),
    ).toBeUndefined();
  });

  it('derives every literal historical target from the whole source body', () => {
    expect(
      getCnSourceBody(
        mdx(
          'title: SomeType',
          '<a name="first" id="second"/>\n\n<a id="third"></a>',
        ),
      ),
    ).toEqual({ title: 'SomeType', anchors: ['first', 'second', 'third'] });
    for (const body of [
      '<a id="first"></a>\n\nInstructions.',
      '<a href="docs"></a>',
      '<a id="first">Read it</a>',
      '<a id={target} />',
      '<a id="first"><img src="diagram.png"/></a>',
    ]) {
      expect(getCnSourceBody(mdx(declaration, body))).toBeUndefined();
    }
  });

  const page = { title: 'SomeType', anchors: [] };
  const article = (title: string, body: string) =>
    `<article><header><h1>${title}</h1></header><div data-static-docs-body>${body}</div></article>`;
  it('requires the matching heading and a completed MDX render even for declared empty sources', () => {
    expect(
      hasCnPrerenderedDocsBody(
        article('SomeType', '<div class="docs-body"></div>'),
        page,
      ),
    ).toBe(true);
    for (const html of [
      undefined,
      spaHtml,
      article('OtherType', '<div class="docs-body"></div>'),
      article('SomeType', ''),
      article('SomeType', '<div class="docs-body">Render error</div>'),
      article('SomeType', '<div class="docs-body"><svg></svg></div>'),
      article('SomeType', '<div class="docs-body"><iframe></iframe></div>'),
      article('SomeType', '<div class="docs-body"><img src="error.png"></div>'),
      article(
        'SomeType',
        '<div class="docs-body"><div data-testid="docs-content-skeleton"></div></div>',
      ),
    ]) {
      expect(hasCnPrerenderedDocsBody(html, page)).toBe(false);
    }
  });
  it('accepts ordinary rendered prose and media only inside the body', () => {
    expect(
      hasCnPrerenderedDocsBody(article('SomeType', '<p>Use this API.</p>')),
    ).toBe(true);
    expect(
      hasCnPrerenderedDocsBody(article('SomeType', '<img src="diagram.png">')),
    ).toBe(true);
    expect(
      hasCnPrerenderedDocsBody(
        article('SomeType', '<script>"<img>"</script><!-- text -->'),
      ),
    ).toBe(false);
  });
});
