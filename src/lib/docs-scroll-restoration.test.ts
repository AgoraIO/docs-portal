import { createMemoryHistory } from '@tanstack/react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  scrollDocsHashTarget,
  syncDocsHashTargetFromLocation,
} from './docs-hash';
import {
  installDocsScrollRestoration,
  restoreDocsHistoryScrollAfterLayout,
  resumeDocsHistoryScrollAfterRender,
} from './docs-scroll-restoration';

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});
function body(path = 'cpp-all-platforms', lazy = false) {
  document.body.innerHTML = `<article data-docs-path="/zh-CN/api-reference/rtc/${path}/network" data-docs-expected-content-path="${path}.mdx"><div data-docs-content-path="${lazy ? 'older' : path}.mdx"><h2 id="old">Old hash</h2></div></article>`;
}
function fixture() {
  vi.useFakeTimers();
  const source = '/api-reference/rtc/cpp-all-platforms/network#old';
  const target = '/api-reference/rtc/android/network';
  const history = createMemoryHistory({ initialEntries: [source] });
  window.history.replaceState(history.location.state, '', source);
  body();
  const scroll = vi.fn();
  vi.spyOn(window, 'scrollTo').mockImplementation(scroll);
  vi.spyOn(window, 'scrollY', 'get').mockReturnValue(950);
  cleanup = installDocsScrollRestoration(history, vi.fn());
  return { source, target, history, scroll };
}
function back(f: ReturnType<typeof fixture>, lazy = false) {
  f.history.push(f.target);
  window.history.replaceState(f.history.location.state, '', f.target);
  body('android');
  f.history.back();
  window.history.replaceState(f.history.location.state, '', f.source);
  body('cpp-all-platforms', lazy);
}
it('restores the actual reading position rather than a stale hash on Back', () => {
  const f = fixture();
  back(f);
  expect(syncDocsHashTargetFromLocation()).toBe(true);
  vi.advanceTimersByTime(160);
  expect(f.scroll).toHaveBeenCalledWith({
    top: 950,
    left: 0,
    behavior: 'auto',
  });
  f.scroll.mockClear();
  syncDocsHashTargetFromLocation();
  vi.advanceTimersByTime(80);
  expect(f.scroll).not.toHaveBeenCalled();
});
it('waits for the actual lazy body before restoring and lets reader input cancel', async () => {
  const f = fixture();
  back(f, true);
  restoreDocsHistoryScrollAfterLayout();
  vi.advanceTimersByTime(80);
  expect(f.scroll).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('wheel'));
  document
    .querySelector('[data-docs-content-path]')
    ?.setAttribute('data-docs-content-path', 'cpp-all-platforms.mdx');
  await Promise.resolve();
  syncDocsHashTargetFromLocation();
  vi.advanceTimersByTime(160);
  expect(f.scroll).not.toHaveBeenCalled();
});
it('does not apply history restoration to a fresh navigation', () => {
  const f = fixture();
  back(f);
  f.history.push('/api-reference/rtc/ios/network#old');
  window.history.replaceState(
    f.history.location.state,
    '',
    '/api-reference/rtc/ios/network#old',
  );
  expect(restoreDocsHistoryScrollAfterLayout()).toBe(false);
});
it('does not snapshot an older body for a rapidly requested intermediate page', () => {
  const f = fixture();
  f.history.push(f.target);
  window.history.replaceState(f.history.location.state, '', f.target);
  // The first requested page has not rendered yet; DOM still belongs to C++.
  f.history.push('/api-reference/rtc/ios/network');
  window.history.replaceState(
    f.history.location.state,
    '',
    '/api-reference/rtc/ios/network',
  );
  body('ios');
  f.history.back();
  window.history.replaceState(f.history.location.state, '', f.target);
  body('android');
  expect(restoreDocsHistoryScrollAfterLayout()).toBe(false);
});
it('preserves router history state when updating a document hash', () => {
  fixture();
  const state = { __TSR_key: 'reader-key', __TSR_index: 8, custom: 'retained' };
  window.history.replaceState(
    state,
    '',
    '/api-reference/rtc/cpp-all-platforms/network',
  );
  scrollDocsHashTarget('#old');
  expect(window.history.state).toEqual(state);
});

it('restores an initial entry even if POP regenerates its router key', () => {
  const f = fixture();
  const initial = f.history.location;
  f.history.push(f.target);
  window.history.replaceState(f.history.location.state, '', f.target);
  body('android');
  // Browser history may supply no native state for its initial entry; parsing
  // recreates the random key while retaining the default initial stack index.
  initial.state.__TSR_key = 'regenerated-initial-key';
  initial.state.key = 'regenerated-initial-key';
  f.history.back();
  window.history.replaceState(f.history.location.state, '', f.source);
  body();
  syncDocsHashTargetFromLocation();
  vi.advanceTimersByTime(160);
  expect(f.scroll).toHaveBeenCalledWith({
    top: 950,
    left: 0,
    behavior: 'auto',
  });
});

it('never reuses a discarded forward entry for a new route whose body has not arrived', () => {
  const f = fixture();
  const ios = '/api-reference/rtc/ios/network';
  const sync = () =>
    window.history.replaceState(
      f.history.location.state,
      '',
      f.history.location.href,
    );
  f.history.push(f.target);
  sync();
  body('android');
  f.history.push(ios);
  sync();
  body('ios');
  const discardedKey = f.history.location.state.__TSR_key;
  f.history.back();
  sync();
  body('android');
  f.history.push(ios);
  sync();
  expect(f.history.location.state.__TSR_key).not.toBe(discardedKey);
  // Leave the new iOS entry while its lazy body is still the Android body.
  f.history.push('/api-reference/rtc/macos/network');
  sync();
  body('macos');
  f.history.back();
  sync();
  body('ios');
  expect(restoreDocsHistoryScrollAfterLayout()).toBe(false);
  vi.advanceTimersByTime(160);
  expect(f.scroll).not.toHaveBeenCalled();
});

function navigationFixture(source: string, target: string, nested = false) {
  vi.useFakeTimers();
  const history = createMemoryHistory({ initialEntries: [source] });
  document.body.innerHTML = nested
    ? '<div data-testid="docs-main-desktop-scroll" style="overflow-y:auto"></div>'
    : '';
  const container = document.querySelector<HTMLElement>(
    '[data-testid="docs-main-desktop-scroll"]',
  );
  let windowTop = 950;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => windowTop);
  const scroll = vi.fn(
    (optionsOrLeft?: ScrollToOptions | number, top?: number) => {
      const nextTop =
        typeof optionsOrLeft === 'number'
          ? (top ?? 0)
          : (optionsOrLeft?.top ?? 0);
      if (container) container.scrollTop = nextTop;
      else windowTop = nextTop;
    },
  );
  vi.spyOn(window, 'scrollTo').mockImplementation(scroll);
  if (container) {
    container.scrollTop = 950;
    vi.spyOn(container, 'scrollTo').mockImplementation(scroll);
  }
  const setTop = (top: number) => {
    if (container) container.scrollTop = top;
    else windowTop = top;
  };
  const renderBody = () => {
    window.history.replaceState(
      history.location.state,
      '',
      history.location.href,
    );
    const path = history.location.pathname;
    (container ?? document.body).innerHTML =
      `<article data-docs-path="/zh-CN${path}" data-docs-expected-content-path="${path}.mdx"><div data-docs-content-path="${path}.mdx"></div></article>`;
  };
  renderBody();
  cleanup = installDocsScrollRestoration(history, vi.fn());
  const returnToSource = (start = true) => {
    history.back();
    renderBody();
    setTop(0);
    if (start) restoreDocsHistoryScrollAfterLayout();
  };
  const forward = () => {
    history.forward();
    renderBody();
    setTop(0);
  };
  history.push(target);
  renderBody();
  setTop(200);
  return { history, renderBody, setTop, scroll, returnToSource, forward };
}

const navigationCases = [
  ['/api-reference/rtc/ios/network', '/api-reference/rtc/android/network'],
  [
    '/api-reference/cloud-recording/go/structures',
    '/api-reference/cloud-recording/java/structures',
  ],
  [
    '/api-reference/common?apiCatalog=one#section',
    '/api-reference/common?apiCatalog=two#section',
  ],
  ['/api-reference/common#section', '/api-reference/common#section'],
] as const;

describe.each([false, true])(
  'history position ownership (nested=%s)',
  (nested) => {
    it.each(navigationCases)(
      'keeps the saved position during unfinished POPs from %s',
      (source, target) => {
        const f = navigationFixture(source, target, nested);
        f.returnToSource();
        // Body identity already matches; layout restoration has not committed yet.
        f.forward();
        f.returnToSource();
        vi.advanceTimersByTime(160);
        expect(f.scroll).toHaveBeenLastCalledWith({
          top: 950,
          left: 0,
          behavior: 'auto',
        });
        f.scroll.mockClear();
        f.forward();
        restoreDocsHistoryScrollAfterLayout();
        vi.advanceTimersByTime(160);
        expect(f.scroll).toHaveBeenLastCalledWith({
          top: 200,
          left: 0,
          behavior: 'auto',
        });
      },
    );

    it('keeps confirmed positions when GO skips entries or PUSH abandons a pending POP', () => {
      const f = navigationFixture(...navigationCases[0], nested);
      f.history.push('/api-reference/another-product/api');
      f.renderBody();
      f.setTop(450);
      f.history.go(-2);
      f.renderBody();
      f.setTop(0);
      restoreDocsHistoryScrollAfterLayout();
      f.history.go(2);
      f.renderBody();
      f.setTop(0);
      restoreDocsHistoryScrollAfterLayout();
      f.history.go(-2);
      f.renderBody();
      f.setTop(0);
      restoreDocsHistoryScrollAfterLayout();
      f.history.push('/api-reference/new-product/api');
      f.renderBody();
      f.setTop(100);
      f.returnToSource();
      vi.advanceTimersByTime(160);
      expect(f.scroll).toHaveBeenLastCalledWith({
        top: 950,
        left: 0,
        behavior: 'auto',
      });
    });

    it('does not treat a restoration timeout as a newly read position', () => {
      const f = navigationFixture(...navigationCases[0], nested);
      f.returnToSource(false);
      document
        .querySelector('[data-docs-content-path]')
        ?.setAttribute('data-docs-content-path', 'not-ready.mdx');
      restoreDocsHistoryScrollAfterLayout();
      vi.advanceTimersByTime(30_001);
      f.renderBody();
      f.forward();
      f.returnToSource();
      vi.advanceTimersByTime(160);
      expect(f.scroll).toHaveBeenLastCalledWith({
        top: 950,
        left: 0,
        behavior: 'auto',
      });
    });

    it.each([false, true])(
      'accepts actual reader control before/after scheduling restoration (scheduled=%s)',
      (scheduled) => {
        const f = navigationFixture(...navigationCases[0], nested);
        f.returnToSource(scheduled);
        window.dispatchEvent(new Event('wheel'));
        f.setTop(1200);
        f.forward();
        f.returnToSource();
        vi.advanceTimersByTime(160);
        expect(f.scroll).toHaveBeenLastCalledWith({
          top: 1200,
          left: 0,
          behavior: 'auto',
        });
      },
    );

    it('accepts reader control after a timed-out restoration', () => {
      const f = navigationFixture(...navigationCases[0], nested);
      f.returnToSource(false);
      document
        .querySelector('[data-docs-content-path]')
        ?.setAttribute('data-docs-content-path', 'not-ready.mdx');
      restoreDocsHistoryScrollAfterLayout();
      vi.advanceTimersByTime(30_001);
      f.renderBody();
      window.dispatchEvent(new Event('wheel'));
      f.setTop(1200);
      f.forward();
      f.returnToSource();
      vi.advanceTimersByTime(160);
      expect(f.scroll).toHaveBeenLastCalledWith({
        top: 1200,
        left: 0,
        behavior: 'auto',
      });
    });

    it('keeps browser history shortcuts from claiming the temporary position', () => {
      const f = navigationFixture(...navigationCases[0], nested);
      f.returnToSource();
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true }),
      );
      f.forward();
      f.returnToSource();
      vi.advanceTimersByTime(160);
      expect(f.scroll).toHaveBeenLastCalledWith({
        top: 950,
        left: 0,
        behavior: 'auto',
      });
    });

    it('does not mistake input without viewport movement for a new reading position', () => {
      const f = navigationFixture(...navigationCases[0], nested);
      f.returnToSource();
      window.dispatchEvent(new Event('pointerdown'));
      f.forward();
      f.returnToSource();
      vi.advanceTimersByTime(160);
      expect(f.scroll).toHaveBeenLastCalledWith({
        top: 950,
        left: 0,
        behavior: 'auto',
      });
    });

    it('retains reader ownership after scrolling away and back to the interruption point', () => {
      const f = navigationFixture(...navigationCases[0], nested);
      f.returnToSource();
      window.dispatchEvent(new Event('wheel'));
      f.setTop(1200);
      const viewport =
        document.querySelector('[data-testid="docs-main-desktop-scroll"]') ??
        window;
      viewport.dispatchEvent(new Event('scroll'));
      f.setTop(0);
      viewport.dispatchEvent(new Event('scroll'));
      f.forward();
      f.returnToSource();
      vi.advanceTimersByTime(160);
      expect(f.scroll).toHaveBeenLastCalledWith({
        top: 0,
        left: 0,
        behavior: 'auto',
      });
    });

    it('does not reapply a completed restoration after the reader takes control', () => {
      const f = navigationFixture(...navigationCases[0], nested);
      f.returnToSource();
      vi.advanceTimersByTime(160);
      f.scroll.mockClear();
      window.dispatchEvent(new Event('wheel'));
      f.setTop(1200);
      resumeDocsHistoryScrollAfterRender();
      vi.advanceTimersByTime(160);
      expect(f.scroll).not.toHaveBeenCalled();
    });
  },
);
