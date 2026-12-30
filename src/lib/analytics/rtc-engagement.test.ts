import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  observeRtcReading,
  type ReadingSnapshot,
  rtcQueryChange,
  rtcVisit,
} from './rtc-engagement';

const path = '/en/realtime-media/rtc/get-started-sdk/android';
let main: HTMLElement;
let body: HTMLElement;
let hidden = false;
let top = 0;
let stop: (() => void) | undefined;
const reports: ReadingSnapshot[] = [];
const frame = () => vi.advanceTimersByTime(20);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('VITE_DOCS_REGION', 'global');
  window.history.replaceState({}, '', path);
  top = 0;
  hidden = false;
  reports.length = 0;
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() =>
    hidden ? 'hidden' : 'visible',
  );
  vi.stubGlobal('innerHeight', 1000);
  main = document.createElement('main');
  main.innerHTML = '<article><div data-static-docs-body>RTC</div></article>';
  document.body.append(main);
  body = main.getElementsByTagName('div')[0];
  vi.spyOn(body, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, top, 400, 4000),
  );
  stop = observeRtcReading(main, path, 'visit', (s) => reports.push(s));
});
afterEach(() => {
  stop?.();
  main.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('measures the visible body only, coalescing jumps and never summing repeated scrolls', () => {
  body.innerHTML = '<div data-testid="docs-content-skeleton"></div>';
  frame();
  expect(reports).toEqual([]);
  body.textContent = 'Content';
  window.dispatchEvent(new Event('resize'));
  frame();
  expect(reports).toEqual([{ depth_pct: 0, active_ms: 0 }]);
  vi.advanceTimersByTime(800);
  for (top of [-1000, -1000, 0, -2000, -3000]) {
    window.dispatchEvent(new Event('scroll'));
    frame();
  }
  expect(reports.map((r) => r.depth_pct)).toEqual([0, 25, 50, 75, 100]);
  expect(reports.at(-1)?.active_ms).toBeGreaterThanOrEqual(890);
  top = -4200;
  window.dispatchEvent(new Event('scroll'));
  frame();
  const last = reports.at(-1);
  vi.advanceTimersByTime(10000);
  stop?.();
  expect(reports.at(-1)).toEqual(last);
  expect(rtcVisit(path)).toBeUndefined();
});
it('excludes background time, clamps idle time and flushes only changed snapshots', () => {
  hidden = true;
  frame();
  expect(reports.length).toBe(0);
  hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  frame();
  vi.advanceTimersByTime(1000);
  hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  const elapsed = reports[reports.length - 1].active_ms;
  expect(elapsed).toBeGreaterThanOrEqual(1000);
  vi.advanceTimersByTime(60000);
  window.dispatchEvent(new Event('pagehide'));
  expect(reports).toHaveLength(3);
  hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  frame();
  vi.advanceTimersByTime(60000);
  expect(reports[reports.length - 1].active_ms - elapsed).toBeLessThanOrEqual(
    30000,
  );
  expect(reports[reports.length - 1].active_ms - elapsed).toBeGreaterThan(
    29900,
  );
  const previous = reports[reports.length - 1].active_ms;
  document.dispatchEvent(new Event('keydown'));
  frame();
  vi.advanceTimersByTime(200);
  stop?.();
  expect(reports[reports.length - 1].active_ms - previous).toBeLessThan(225);
  const count = reports.length;
  window.dispatchEvent(new Event('scroll'));
  frame();
  expect(reports).toHaveLength(count);
});
it('does not mix queries between dialogs, routes or regions', () => {
  const change = (q: string, scope = 'all', session = 's1') =>
    rtcQueryChange(path, session, q, scope);
  expect(change(' Join   Channel ')).toBe('first');
  expect(change('join channel')).toBe('repeat');
  expect(change('join channel', 'ios')).toBe('filter_change');
  expect(change('leave channel', 'ios')).toBe('reformulated');
  expect(change('leave channel', 'ios', 's2')).toBe('first');
  expect(rtcQueryChange('/en/ai', 's2', 'query', 'all')).toBeUndefined();
  stop?.();
  expect(change('join channel')).toBeUndefined();
  expect(observeRtcReading(main, '/en/ai', 'id', vi.fn())).toBeUndefined();
  vi.stubEnv('VITE_DOCS_REGION', 'cn');
  expect(observeRtcReading(main, path, 'id', vi.fn())).toBeUndefined();
});

it('does not record the bottom of a short placeholder as full article reach', () => {
  const heights = vi.spyOn(body, 'getBoundingClientRect');
  heights.mockReturnValue(new DOMRect(0, 0, 500, 200));
  frame();
  vi.advanceTimersByTime(400);
  heights.mockReturnValue(new DOMRect(0, 0, 500, 4000));
  window.dispatchEvent(new Event('resize'));
  vi.advanceTimersByTime(850);
  expect(reports.map((s) => s.depth_pct)).toEqual([0, 25]);
});

it('pauses for a delayed dialog opening and resumes on close without another input', async () => {
  frame();
  vi.advanceTimersByTime(1000);
  document.dispatchEvent(new Event('pointerdown'));
  vi.advanceTimersByTime(160);
  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.dataset.state = 'open';
  document.body.append(dialog);
  try {
    await Promise.resolve();
    frame();
    const paused = rtcVisit(path)?.activeTime() ?? 0;
    vi.advanceTimersByTime(2600);
    expect(rtcVisit(path)?.activeTime()).toBe(paused);
    dialog.remove();
    await Promise.resolve();
    frame();
    vi.advanceTimersByTime(200);
    expect(rtcVisit(path)?.activeTime()).toBeGreaterThanOrEqual(paused + 200);
  } finally {
    dialog.remove();
  }
});
