import type { RouterHistory } from '@tanstack/react-router';

export const DOCS_MAIN_SCROLL_RESTORATION_ID = 'docs-main-content';
export const DOCS_MAIN_SCROLL_RESTORATION_SELECTOR = `[data-scroll-restoration-id="${DOCS_MAIN_SCROLL_RESTORATION_ID}"]`;
export const DOCS_SCROLL_CANCEL_EVENTS = [
  'wheel',
  'touchstart',
  'pointerdown',
  'keydown',
  'pagehide',
] as const;

type ScrollPosition = {
  top: number;
  left: number;
  nested: boolean;
};
type Position = ScrollPosition & {
  docsPath: string;
  contentPath?: string;
};
type Restoration = {
  entryKey: string;
  href: string;
  position: Position;
  status:
    | 'waiting'
    | 'done'
    | 'interrupted'
    | 'reader-controlled'
    | 'cancelled';
  readerStart?: ScrollPosition;
};
let pending: Restoration | undefined;
let cancel: (() => void) | undefined;
let disconnect: (() => void) | undefined;

export function getActiveDocsScrollContainer() {
  const element = document.querySelector<HTMLElement>(
    '[data-testid="docs-main-desktop-scroll"]',
  );
  if (!element) return null;
  const styles = window.getComputedStyle(element);
  const overflow =
    styles.overflowY ||
    styles.overflow ||
    element.style.overflowY ||
    element.style.overflow;
  return styles.display !== 'none' &&
    styles.visibility !== 'hidden' &&
    ['auto', 'scroll', 'overlay'].includes(overflow)
    ? element
    : null;
}
function documentState() {
  const article = document.querySelector<HTMLElement>(
    'article[data-docs-path]',
  );
  const roots = [
    ...(article?.querySelectorAll<HTMLElement>('[data-docs-content-path]') ??
      []),
  ];
  const body =
    roots.find((root) => root.getClientRects().length > 0) ?? roots[0];
  return { article, contentPath: body?.dataset.docsContentPath };
}
const publicPath = (value: string) => value.replace(/^\/zh-CN(?=\/)/, '');
// An initial entry with absent native state may get a new random key on POP.
// Other entries retain their unique key so a truncated forward branch cannot
// donate its saved position to a newly pushed entry at the same stack index.
const key = (location: RouterHistory['location']) =>
  location.state.__TSR_index === 0
    ? `initial:${location.href}`
    : (location.state.__TSR_key ?? location.state.key ?? location.href);

function readScrollPosition(): ScrollPosition {
  const container = getActiveDocsScrollContainer();
  return {
    top: container?.scrollTop ?? window.scrollY,
    left: container?.scrollLeft ?? window.scrollX,
    nested: !!container,
  };
}

/** Keep real reading positions on POP; a stale URL hash must not override them. */
export function installDocsScrollRestoration(
  history: RouterHistory,
  onNavigate: () => void,
) {
  if (typeof window === 'undefined') return () => {};
  disconnect?.();
  pending = undefined;
  const positions = new Map<string, Position>();
  let previous = history.location;
  const confirmReaderPosition = (entryKey: string) => {
    if (
      !pending ||
      pending.entryKey !== entryKey ||
      pending.status !== 'interrupted' ||
      !pending.readerStart
    )
      return;
    const { article, contentPath } = documentState();
    if (
      article?.dataset.docsPath !== pending.position.docsPath ||
      contentPath !== pending.position.contentPath
    )
      return;
    const current = readScrollPosition();
    const start = pending.readerStart;
    if (
      current.top !== start.top ||
      current.left !== start.left ||
      current.nested !== start.nested
    )
      pending.status = 'reader-controlled';
  };
  const onReaderScroll = () => confirmReaderPosition(key(history.location));
  // Reader ownership outlives the layout observer, including after a timeout.
  const onReaderInput = (event: Event) => {
    if (!pending || pending.entryKey !== key(history.location)) return;
    if (event.type === 'pagehide') {
      if (pending.status === 'waiting') pending.status = 'cancelled';
    } else {
      onReaderScroll();
      const { article, contentPath } = documentState();
      if (
        article?.dataset.docsPath !== pending.position.docsPath ||
        contentPath !== pending.position.contentPath
      )
        pending.status = 'cancelled';
      else if (pending.status === 'done') pending.status = 'reader-controlled';
      else if (
        pending.status !== 'interrupted' &&
        pending.status !== 'reader-controlled'
      ) {
        pending.readerStart = readScrollPosition();
        pending.status = 'interrupted';
      }
    }
    cancel?.();
  };
  for (const event of DOCS_SCROLL_CANCEL_EVENTS)
    window.addEventListener(event, onReaderInput, { passive: true });
  window.addEventListener('scroll', onReaderScroll, {
    capture: true,
    passive: true,
  });
  const unsubscribe = history.subscribe(({ location, action }) => {
    // A scroll event may still be queued when navigation starts.
    confirmReaderPosition(key(previous));
    const { article, contentPath } = documentState();
    const docsPath = article?.dataset.docsPath;
    const expected = article?.dataset.docsExpectedContentPath;
    const previousKey = key(previous);
    const unsettled =
      pending?.entryKey === previousKey &&
      pending.status !== 'done' &&
      pending.status !== 'reader-controlled';
    // A rapid second navigation can precede the first body's arrival. Do not
    // save that older body as the reading position of an unseen intermediate page.
    if (
      !unsettled &&
      docsPath &&
      publicPath(docsPath).includes('/api-reference/') &&
      expected &&
      publicPath(docsPath) === publicPath(previous.pathname) &&
      expected === contentPath
    ) {
      positions.set(previousKey, {
        docsPath,
        contentPath,
        ...readScrollPosition(),
      });
    }
    cancel?.();
    onNavigate();
    const isPop =
      action.type === 'BACK' ||
      action.type === 'FORWARD' ||
      (action.type === 'GO' &&
        Number.isFinite(action.index) &&
        action.index !== 0);
    const position = isPop ? positions.get(key(location)) : undefined;
    pending = position
      ? {
          entryKey: key(location),
          href: new URL(location.href, window.location.origin).href,
          position,
          status: 'waiting',
        }
      : undefined;
    previous = location;
  });
  const cleanup = () => {
    unsubscribe();
    cancel?.();
    for (const event of DOCS_SCROLL_CANCEL_EVENTS)
      window.removeEventListener(event, onReaderInput);
    window.removeEventListener('scroll', onReaderScroll, true);
    pending = undefined;
    if (disconnect === cleanup) disconnect = undefined;
  };
  disconnect = cleanup;
  return cleanup;
}

/** Called after the router's own restoration and again after lazy body commits. */
export function restoreDocsHistoryScrollAfterLayout() {
  if (
    typeof window === 'undefined' ||
    !pending ||
    pending.href !== window.location.href
  )
    return false;
  if (pending.status !== 'waiting' || cancel) return true;
  const restoration = pending;
  let frame = 0,
    stable = 0,
    previous = '';
  const observer = new MutationObserver(() => {
    if (!frame) frame = requestAnimationFrame(measure);
  });
  const cleanup = () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    if (cancel === cleanup) cancel = undefined;
  };
  const interrupt = () => {
    restoration.status = 'cancelled';
    cleanup();
  };
  const measure = () => {
    frame = 0;
    if (pending !== restoration || window.location.href !== restoration.href) {
      interrupt();
      return;
    }
    const { article, contentPath } = documentState();
    const position = restoration.position;
    if (
      article?.dataset.docsPath !== position.docsPath ||
      (position.contentPath && contentPath !== position.contentPath)
    ) {
      stable = 0;
      return;
    }
    const container = getActiveDocsScrollContainer();
    const viewport = container ?? document.documentElement;
    const layout = `${viewport.scrollHeight}:${viewport.clientHeight}:${article.getBoundingClientRect().height}`;
    stable = layout === previous ? stable + 1 : 0;
    previous = layout;
    if (stable < 2) {
      frame = requestAnimationFrame(measure);
      return;
    }
    cleanup();
    restoration.status = 'done';
    if (position.nested && container)
      container.scrollTo({
        top: position.top,
        left: position.left,
        behavior: 'auto',
      });
    else
      window.scrollTo({
        top: position.top,
        left: position.left,
        behavior: 'auto',
      });
  };
  cancel = cleanup;
  const timeout = setTimeout(interrupt, 30_000);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      'data-docs-path',
      'data-docs-content-path',
      'data-state',
      'hidden',
    ],
  });
  frame = requestAnimationFrame(measure);
  return true;
}

export function resumeDocsHistoryScrollAfterRender() {
  if (
    !pending ||
    pending.href !== window.location.href ||
    pending.status === 'cancelled' ||
    pending.status === 'interrupted' ||
    pending.status === 'reader-controlled'
  )
    return;
  if (pending.status === 'done') pending.status = 'waiting';
  restoreDocsHistoryScrollAfterLayout();
}
