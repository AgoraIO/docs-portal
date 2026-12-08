import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';

const css = readFileSync(
  resolve(process.cwd(), 'src/styles/image-spacing.css'),
  'utf8',
);
const root = postcss.parse(css);
function legacyRule(part: string, media?: string) {
  const matches: postcss.Rule[] = [];
  root.walkRules((candidate) => {
    const parent = candidate.parent;
    if (
      !/data-docs-(prose-run|image-prose)/.test(candidate.selector) &&
      candidate.selector.replace(/\s+/g, ' ').includes(part) &&
      (media
        ? parent?.type === 'atrule' &&
          (parent as postcss.AtRule).params === media
        : parent?.type === 'root')
    ) {
      matches.push(candidate);
    }
  });
  expect(matches).toHaveLength(1);
  return matches[0];
}
function declaration(rule: postcss.Rule, name: string) {
  return rule.nodes
    .filter((node): node is postcss.Declaration => node.type === 'decl')
    .find((node) => node.prop === name)?.value;
}

describe('documentation image spacing', () => {
  it('loads the shared image spacing from the application stylesheet', () => {
    const app = readFileSync(
      resolve(process.cwd(), 'src/styles/app.zh-cn.css'),
      'utf8',
    );
    expect(app).toContain('@import "./image-spacing.css"');
  });
  it('uses desktop20/28 and phone20/20 margins, excluding table images', () => {
    const spacing = readFileSync(
      resolve(process.cwd(), 'src/styles/docs-spacing.css'),
      'utf8',
    );
    const tokens = postcss.parse(spacing);
    const values = new Map<string, string>();
    tokens.walkDecls((node) => {
      values.set(node.prop, node.value);
    });
    expect(values.get('--docs-space-block')).toBe('1.25rem');
    expect(values.get('--docs-space-media-after')).toBe('1.75rem');
    const desktop = legacyRule(':where(');
    expect(declaration(desktop, 'margin-block')).toBe(
      'var(--docs-space-block) var(--docs-space-media-after)',
    );
    expect(desktop.selector).toContain('table *');
    expect(desktop.selector).toContain(
      'p:has(> [data-docs-image], > a > [data-docs-image])',
    );
    expect(
      declaration(legacyRule(':where(', '(max-width: 767px)'), 'margin-bottom'),
    ).toBe('var(--docs-space-block)');
  });
  it('removes nested and adjacent prose margins so the image block owns the gap', () => {
    const inner = legacyRule('.prose [data-docs-image] > img');
    expect(declaration(inner, 'margin-block')).toBe('0');
    expect(inner.selector).toContain('p > a:only-child > [data-docs-image]');
    expect(inner.selector).toContain('[data-docs-image]:only-of-type');
    expect(
      declaration(
        legacyRule(':is(p, ul, ol):not(p:has([data-docs-image])):has('),
        'margin-bottom',
      ),
    ).toBe('0');
    expect(
      declaration(
        legacyRule('+ :is(p, ul, ol):not(p:has([data-docs-image]))'),
        'margin-top',
      ),
    ).toBe('0');
  });
  it('keeps compiler-created text runs transparent to native image spacing', () => {
    const blocks: postcss.Rule[] = [];
    const unspaced: postcss.Rule[] = [];
    root.walkRules((candidate) => {
      if (candidate.selector.includes('data-docs-prose-run'))
        blocks.push(candidate);
      if (candidate.selector.includes('data-docs-image-prose'))
        unspaced.push(candidate);
    });
    const desktop = blocks.find((candidate) =>
      declaration(candidate, 'margin-block'),
    );
    expect(desktop).toBeDefined();
    expect(desktop?.selector).toContain('table *');
    expect(declaration(desktop as postcss.Rule, 'margin-block')).toBe(
      'var(--docs-space-block) var(--docs-space-media-after)',
    );
    expect(
      blocks.some(
        (candidate) =>
          candidate.parent?.type === 'atrule' &&
          declaration(candidate, 'margin-bottom') === 'var(--docs-space-block)',
      ),
    ).toBe(true);
    expect(unspaced).toHaveLength(1);
    expect(declaration(unspaced[0], 'margin-block')).toBe('0');
  });
});
