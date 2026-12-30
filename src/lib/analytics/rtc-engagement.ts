import { isRtcFeedbackPage } from '../rtc-feedback';
import { observeVisibilityMutations } from './visibility';

const idleMs = 30_000;

export type ReadingSnapshot = {
  active_ms: number;
  depth_pct: number;
};

type Visit = {
  path: string;
  id: string;
  startedAt?: number;
  activeTime: () => number;
  search?: { session: string; query: string; scope: string };
};
let current: Visit | undefined;

export function rtcVisit(path: string) {
  return current?.path === path ? current : undefined;
}

// Compare consecutive successful attempts within one dialog. Don't store
// queries in browser storage or add a previous query to analytics events.
export function rtcQueryChange(
  path: string,
  session: string | undefined,
  query: string | undefined,
  scope: string,
) {
  const visit = rtcVisit(path);
  const normalized = query?.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!visit || !session || !normalized) return;
  const previous = visit.search;
  visit.search = { session, query: normalized, scope };
  if (previous?.session !== session) return 'first';
  if (previous.query !== normalized) return 'reformulated';
  return previous.scope === scope ? 'repeat' : 'filter_change';
}

// A snapshot is cumulative per view. Use maxima, never sum snapshots.
// React resets this observer for each RTC pathname, including platform switches.
export function observeRtcReading(
  main: HTMLElement,
  path: string,
  id: string,
  emit: (snapshot: ReadingSnapshot) => void,
) {
  if (!isRtcFeedbackPage('en', path)) return;
  let activeMs = 0;
  let depth = 0;
  let runningSince: number | undefined;
  let lastActivity = performance.now();
  let lastReported = -1;
  let frame: number | undefined;
  let idleTimer: number | undefined;
  let layoutTimer: number | undefined;
  let measuredHeight = 0;

  const activeTime = (now = performance.now()) =>
    activeMs +
    (runningSince === undefined
      ? 0
      : Math.max(0, Math.min(now, lastActivity + idleMs) - runningSince));
  const visit: Visit = { path, id, activeTime };
  current = visit;

  const report = (advance = false) => {
    if (visit.startedAt === undefined) return;
    const rounded = Math.round(activeMs);
    if (!advance && rounded === lastReported) return;
    lastReported = rounded;
    emit({ active_ms: rounded, depth_pct: depth });
  };
  const pause = () => {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    frame = undefined;
    window.clearTimeout(layoutTimer);
    layoutTimer = undefined;
    measuredHeight = 0;
    activeMs = activeTime();
    runningSince = undefined;
    window.clearTimeout(idleTimer);
    report();
  };
  const sample = () => {
    frame = undefined;
    if (document.visibilityState === 'hidden' || location.pathname !== path)
      return pause();
    const body = main.querySelector<HTMLElement>(
      'article [data-static-docs-body]',
    );
    if (
      !body ||
      body.querySelector('[data-testid="docs-content-skeleton"]') ||
      body.closest('[hidden], [inert], [aria-hidden="true"]') ||
      document.querySelector('[role="dialog"][data-state="open"],dialog[open]')
    )
      return pause();
    const rect = body.getBoundingClientRect();
    if (
      rect.height <= 0 ||
      rect.width <= 0 ||
      rect.bottom <= 0 ||
      rect.top >= window.innerHeight
    )
      return pause();

    const now = performance.now();
    if (visit.startedAt === undefined) {
      visit.startedAt = now;
      lastActivity = now;
    }
    activeMs = activeTime(now);
    runningSince = undefined;
    // Lazy panels can briefly fit in the viewport before the real guide
    // expands. Count the exposure now but wait for a stable article height.
    if (lastReported < 0) report();
    if (measuredHeight !== rect.height) {
      measuredHeight = rect.height;
      window.clearTimeout(layoutTimer);
      layoutTimer = window.setTimeout(() => {
        layoutTimer = undefined;
        schedule();
      }, 750);
    } else if (layoutTimer === undefined) {
      const fraction = Math.min(
        1,
        (window.innerHeight - rect.top) / rect.height,
      );
      const reached = Math.floor(4 * fraction) * 25;
      if (reached > depth) {
        depth = reached;
        report(true);
      }
    }
    const remaining = lastActivity + idleMs - now;
    if (remaining > 0) {
      runningSince = now;
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(pause, remaining);
    }
  };
  const schedule = () => {
    if (frame === undefined) frame = window.requestAnimationFrame(sample);
  };
  const activity = () => {
    if (document.visibilityState === 'hidden') return;
    const now = performance.now();
    activeMs = activeTime(now);
    if (runningSince !== undefined) runningSince = now;
    lastActivity = now;
    schedule();
  };
  const visibility = () =>
    document.visibilityState === 'hidden' ? pause() : activity();
  const resize =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(schedule);
  resize?.observe(main);
  const mutations = observeVisibilityMutations(main, schedule);
  window.addEventListener('scroll', activity, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', activity);
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('pointerdown', activity, true);
  document.addEventListener('keydown', activity, true);
  schedule();
  return () => {
    mutations?.disconnect();
    resize?.disconnect();
    window.removeEventListener('scroll', activity);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('pagehide', pause);
    window.removeEventListener('pageshow', activity);
    document.removeEventListener('visibilitychange', visibility);
    document.removeEventListener('pointerdown', activity, true);
    document.removeEventListener('keydown', activity, true);
    pause();
    if (current === visit) current = undefined;
  };
}
