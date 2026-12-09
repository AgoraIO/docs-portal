import { createMemoryHistory } from '@tanstack/react-router';
import { afterEach, expect, it, vi } from 'vitest';
import {
  scrollDocsHashTarget,
  syncDocsHashTargetFromLocation,
} from './docs-hash';
import {
  installDocsScrollRestoration,
  restoreDocsHistoryScrollAfterLayout,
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
