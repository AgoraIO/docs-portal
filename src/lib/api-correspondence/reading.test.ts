import { beforeEach, describe, expect, it } from 'vitest';
import type { DocsReadingFrame } from '../docs-reading';
import { resolveReadingApi } from './reading';
import { correspondenceFixture } from './test-fixtures';

function fixture(tops = [150, 300, 500]) {
  const { context } = correspondenceFixture();
  document.body.innerHTML =
    '<article><div data-static-docs-body><a id="api_engine_score"></a></div></article>';
  const body = document.querySelector<HTMLElement>('[data-static-docs-body]');
  const frame: DocsReadingFrame = {
    body,
    apiRoots: [{ id: 'api_engine_score', top: tops[0] }],
    bodyBottom: 900,
    viewportTop: 0,
    viewportBottom: 800,
    tocBoundary: 96,
    apiBoundary: 100,
    positioning: false,
    headings: context.headings.map((heading, index) => ({
      element: document.createElement(`h${heading.depth}`),
      id: heading.id,
      depth: heading.depth,
      title: heading.id,
      visible: true,
      active: true,
      inBody: true,
      top: tops[index],
      bottom: tops[index] + 24,
    })),
  };
  return { context, frame };
}
describe('actual nullable API reading context', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
  });
  it('keeps introductory and explicit nonmember sections nullable', () => {
    const { context, frame } = fixture();
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: null,
    });
    frame.headings.forEach((h) => {
      h.top -= 450;
    });
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: null,
    });
  });
  it('identifies a member at its real legacy root before the heading block margin', () => {
    const { context, frame } = fixture([128, 300, 500]);
    frame.apiRoots[0].top = 99;
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: 'api_engine_score',
    });
  });
  it('withholds context when the real primary member anchor is missing or ambiguous', () => {
    const { context, frame } = fixture([-100, 300, 500]);
    frame.apiRoots = [];
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'initializing',
    });
    frame.apiRoots = [
      { id: 'api_engine_score', top: 0 },
      { id: 'api_engine_score', top: 10 },
    ];
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'initializing',
    });
  });
  it('does not claim a new SDK member while an older body with identical headings remains visible', () => {
    const { context, frame } = fixture([-200, 50, 400]);
    context.sourcePath =
      'zh-CN/api-reference/rtc/android/(current)/network.mdx';
    frame.contentPath = 'zh-CN/api-reference/rtc/ios/(current)/network.mdx';
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'initializing',
    });
    frame.contentPath = context.sourcePath;
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: 'api_engine_score',
    });
  });
  it('retains the member through parameters and returns without trusting a stale hash', () => {
    const { context, frame } = fixture([-200, 50, 400]);
    window.history.replaceState({}, '', '/#unrelated-old-api');
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: 'api_engine_score',
    });
  });
  it('switches from A to B after scrolling even while hash A remains', () => {
    const { context, frame } = fixture([-400, -200, 80]);
    context.headings[2].member = 'api_engine_other';
    window.history.replaceState({}, '', '/#api_engine_score');
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: 'api_engine_other',
    });
  });
  it.each(['missing', 'duplicate', 'depth', 'positioning', 'body'] as const)(
    'does not guess the first member while %s is unresolved',
    (kind) => {
      const { context, frame } = fixture([-200, -50, 500]);
      if (kind === 'missing') frame.headings.pop();
      if (kind === 'duplicate') frame.headings[1].id = frame.headings[0].id;
      if (kind === 'depth') frame.headings[0].depth++;
      if (kind === 'positioning') frame.positioning = true;
      if (kind === 'body') frame.body = null;
      expect(resolveReadingApi(context, frame)).toEqual({
        status: 'initializing',
      });
    },
  );
  it('clears context after the document body and ignores inactive headings', () => {
    const { context, frame } = fixture([-200, -50, 500]);
    frame.headings[0].active = false;
    frame.headings[1].active = false;
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: null,
    });
    frame.headings[0].active = true;
    frame.bodyBottom = 50;
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: null,
    });
  });
  it('owns standalone parameters/returns using the real unique prototype', () => {
    const { context, frame } = fixture();
    context.singleMember = 'api_engine_score';
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'ready',
      member: 'api_engine_score',
    });
    frame.body?.insertAdjacentHTML(
      'beforeend',
      '<a id="api_engine_score"></a>',
    );
    expect(resolveReadingApi(context, frame)).toEqual({
      status: 'initializing',
    });
  });
});
