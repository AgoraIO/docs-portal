import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inspectReference } from './lib/api-reference-quality/probe.mjs';

beforeEach(() => {
  document.body.innerHTML = '<article><h1>Reference</h1></article>';
  vi.spyOn(Element.prototype, 'checkVisibility').mockReturnValue(true);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ width: 300, height: 100 }),
  );
  Object.defineProperty(document, 'fonts', { configurable: true, value: [] });
});
afterEach(() => vi.restoreAllMocks());
const inspect = (html: string) => {
  document.querySelector('article')!.insertAdjacentHTML('beforeend', html);
  return inspectReference().issues.map((issue: { rule: string }) => issue.rule);
};

it('rejects empty return descriptions and keeps informative type-only returns', () => {
  expect(
    inspect(
      '<section data-api-returns><table><tbody><tr><td data-api-return-type>void</td><td data-api-return-description></td></tr></tbody></table></section>',
    ),
  ).toContain('empty-api-return-description');
  document.body.innerHTML = '<article><h1>Reference</h1></article>';
  expect(
    inspect(
      '<section data-api-returns data-api-return-layout="type"><p>Returns</p><div data-api-return-type>Promise&lt;void&gt;</div></section>',
    ),
  ).not.toContain('nonstandard-api-table');
});

it('rejects a type-only return marker that hides a rich description', () => {
  expect(
    inspect(
      '<section data-api-returns data-api-return-layout="type"><div data-api-return-description>Keep this contract.</div></section>',
    ),
  ).toContain('invalid-api-return-layout');
});

it('detects signature links that look identical to the surrounding code', () => {
  expect(
    inspect(
      '<figure class="shiki" data-api-signature><pre><code style="color:black"><span class="line">open(<a href="#type" style="color:black;text-decoration:none;font-family:inherit">Options</a>)</span></code></pre></figure>',
    ),
  ).toContain('indistinguishable-api-type-link');
});

it('detects destination anchors that add leading space to parameter descriptions', () => {
  expect(
    inspect(
      '<div data-parameter-description><a id="old-parameter"></a><p style="margin-top:19px">Path to the image.</p></div>',
    ),
  ).toContain('parameter-anchor-spacing');
});

it('detects parameter row headings with a different surface from their descriptions', () => {
  expect(
    inspect(
      '<section data-parameter-list><table><tbody><tr><th scope="row" style="background:beige">uid</th><td style="background:white">User identifier.</td></tr></tbody></table></section>',
    ),
  ).toContain('inconsistent-parameter-row-surface');
});

describe('API presentation regression detection', () => {
  it('compares the outer tab frame with signatures and still detects a different surface', () => {
    const frame = 'background:white;border:1px solid black;border-radius:12px';
    expect(
      inspect(
        `<div class="docs-code-tabs" style="${frame}"><figure class="shiki" data-code-language="text" data-code-tabbed style="border:0;border-radius:0"><pre><code><span class="line">example</span></code></pre></figure></div><figure class="shiki" data-api-signature style="${frame}"><pre><code><span class="line">run()</span></code></pre></figure>`,
      ),
    ).not.toContain('inconsistent-code-frame');
    expect(inspectReference().codeFrames.ordinary[0].borderRadius).toBe('12px');
    (
      document.querySelector('.docs-code-tabs') as HTMLElement
    ).style.background = 'red';
    expect(inspect('')).toContain('inconsistent-code-frame');
  });

  it('rejects nested parameter cards and accepts native lists inside the parent table', () => {
    expect(
      inspect(
        '<div data-parameter-list data-parameter-nested="true"><div data-parameter-item>flag</div></div>',
      ),
    ).toContain('nonstandard-nested-parameters');
    document.querySelector('article')!.innerHTML = '<h1>Reference</h1>';
    expect(
      inspect(
        '<table><tr><td><ul data-parameter-list data-parameter-nested="true"><li data-parameter-item>flag</li></ul></td></tr></table>',
      ),
    ).not.toContain('nonstandard-nested-parameters');
  });
  it('rejects overflowing return types and accepts types that fit their cell', () => {
    const type = document.createElement('div');
    type.dataset.apiReturnType = '';
    type.textContent = 'Promise<VideoTrack, AudioTrack>';
    document.querySelector('article')!.append(type);
    Object.defineProperty(type, 'clientWidth', {
      configurable: true,
      value: 100,
    });
    Object.defineProperty(type, 'scrollWidth', {
      configurable: true,
      value: 300,
    });
    expect(inspect('')).toContain('overflowing-api-type');
    Object.defineProperty(type, 'scrollWidth', {
      configurable: true,
      value: 100,
    });
    expect(inspect('')).not.toContain('overflowing-api-type');
  });
  it('fails missing highlighting for a declared programming language', () => {
    expect(
      inspect(
        '<figure data-code-language="cpp"><pre><code>int value = 1;</code></pre></figure>',
      ),
    ).toContain('missing-syntax-highlight');
  });
  it('preserves plain output and accepts actual highlighted tokens', () => {
    const rules = inspect(
      '<figure data-code-language="text"><pre><code>plain output</code></pre></figure><figure data-code-language="cpp"><pre><code><span style="--shiki-light:red;--shiki-dark:blue">int</span> value;</code></pre></figure>',
    );
    expect(rules).not.toContain('missing-syntax-highlight');
  });
  it('rejects private signature frames and parameter grids', () => {
    const rules = inspect(
      '<div data-api-signature>void f();</div><section data-parameter-list><div>uid</div></section>',
    );
    expect(rules).toContain('nonstandard-api-signature');
    expect(rules).toContain('nonstandard-api-table');
  });
  it('accepts native shared frames and table wrappers, including nested fields', () => {
    const rules = inspect(
      '<figure class="shiki" data-api-signature><pre><code><span class="line">void f();</span></code></pre></figure><section data-parameter-list><div class="docs-table-container"><section><table><tbody><tr><td><div data-parameter-list data-parameter-nested="true">nested</div></td></tr></tbody></table></section></div></section>',
    );
    expect(rules).not.toContain('nonstandard-api-signature');
    expect(rules).not.toContain('nonstandard-api-table');
  });
  it('detects signature frames with divergent surfaces', () => {
    expect(
      inspect(
        '<figure class="shiki" style="background:white;border-radius:12px"><pre><code>example</code></pre></figure><figure class="shiki" data-api-signature style="background:red;border-radius:24px"><pre><code><span class="line">void f();</span></code></pre></figure>',
      ),
    ).toContain('inconsistent-code-frame');
  });
});

it('detects syntax tokens flattened to one color by CSS', () => {
  const rules = inspect(
    '<figure data-code-language="cpp"><pre><code><span style="--shiki-light:red;--shiki-dark:red;color:black">int</span><span style="--shiki-light:blue;--shiki-dark:blue;color:black">callback</span></code></pre></figure>',
  );
  expect(rules).toContain('flattened-syntax-highlight');
});

it('rejects independently skinned return-value grids too', () => {
  expect(
    inspect('<section data-api-returns><div>Return value</div></section>'),
  ).toContain('nonstandard-api-table');
});

import { sharedCodeFrameFindings } from './lib/api-reference-quality/policy.mjs';

it('compares signature styles with ordinary code across pages and refuses missing references', () => {
  const frame = {
    backgroundColor: 'rgb(255,255,255)',
    borderRadius: '12px',
    borderWidth: '1px',
    fontFamily: 'monospace',
    fontSize: '14px',
  };
  const signature = {
    url: '/signature',
    states: [
      { viewport: 'phone', theme: 'dark', codeFrames: { signatures: [frame] } },
    ],
  };
  const ordinary = {
    url: '/example',
    states: [
      { viewport: 'phone', theme: 'dark', codeFrames: { ordinary: [frame] } },
    ],
  };
  expect(sharedCodeFrameFindings([signature])).toHaveLength(1);
  expect(sharedCodeFrameFindings([signature, ordinary])).toEqual([]);
  expect(
    sharedCodeFrameFindings([
      signature,
      {
        ...ordinary,
        states: [
          {
            ...ordinary.states[0],
            codeFrames: { ordinary: [{ ...frame, borderRadius: '24px' }] },
          },
        ],
      },
    ]),
  ).toHaveLength(1);
});

it('rejects signature fragments that become separate flex rows and mixed type fonts', () => {
  expect(
    inspect(
      '<figure class="shiki" data-api-signature><pre><code>void f(<a href="#type">Type</a>);</code></pre></figure>',
    ),
  ).toContain('nonstandard-api-signature');
  expect(
    inspect(
      '<figure class="shiki"><pre><code style="font-family:monospace"><span class="line"><a href="#type" style="font-family:serif">Type</a></span></code></pre></figure>',
    ),
  ).toContain('inconsistent-code-typography');
});

describe('document column geometry regression detection', () => {
  function fixture() {
    document.body.innerHTML = `<div data-testid="docs-body-shell" data-docs-layout="article" style="display:grid;grid-template-columns:256px 880px 220px;max-width:1388px;padding:0 16px;--content-max:800px"><aside>Navigation</aside><main style="padding:0 40px"><article><h1>Short reference article</h1></article></main><aside data-testid="docs-toc-rail">On this page</aside></div>`;
    const geometry = (selector: string, x: number, width: number) => {
      const node = document.querySelector(selector);
      if (!node) throw new Error('Missing layout fixture element');
      Object.defineProperty(node, 'getBoundingClientRect', {
        configurable: true,
        value: () => DOMRect.fromRect({ x, width, height: 100 }),
      });
    };
    geometry('[data-testid="docs-body-shell"]', 62, 1388);
    geometry('main', 334, 880);
    geometry('article', 374, 800);
    geometry('[data-testid="docs-toc-rail"]', 1214, 220);
    return geometry;
  }
  const rules = () =>
    inspectReference().issues.map((issue: { rule: string }) => issue.rule);
  it('accepts an aligned document layout', () => {
    fixture();
    expect(
      rules().filter((rule: string) => rule.startsWith('docs-layout-')),
    ).toEqual([]);
  });
  it('rejects short content that shrinks the middle column and pulls the rail inward', () => {
    const geometry = fixture();
    geometry('main', 334, 576.828125);
    geometry('article', 374, 496.828125);
    geometry('[data-testid="docs-toc-rail"]', 910.828125, 220);
    expect(rules()).toContain('docs-layout-unused-space');
  });
  it('rejects a three-column article that loses the right rail', () => {
    fixture();
    document.querySelector('[data-testid="docs-toc-rail"]')?.remove();
    expect(rules()).toContain('docs-layout-missing-region');
  });
  it('rejects removing the shared outer reading footprint', () => {
    fixture();
    (
      document.querySelector('[data-testid="docs-body-shell"]') as HTMLElement
    ).style.maxWidth = 'none';
    expect(rules()).toContain('docs-layout-unbounded-shell');
  });
  it('rejects a narrow article inside an otherwise aligned grid', () => {
    const geometry = fixture();
    geometry('article', 374, 500);
    expect(rules()).toContain('docs-layout-reading-width');
  });
});
