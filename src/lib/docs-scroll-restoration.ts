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

type Position = {
  top: number;
  left: number;
  nested: boolean;
  docsPath: string;
  contentPath?: string;
};
type Restoration = {
  href: string;
  position: Position;
  status: 'waiting' | 'done' | 'cancelled';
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
  const unsubscribe = history.subscribe(({ location, action }) => {
    const { article, contentPath } = documentState();
    const docsPath = article?.dataset.docsPath;
    const expected = article?.dataset.docsExpectedContentPath;
    // A rapid second navigation can precede the first body's arrival. Do not
    // save that older body as the reading position of an unseen intermediate page.
    if (
      docsPath &&
      publicPath(docsPath).includes('/api-reference/') &&
      expected &&
      publicPath(docsPath) === publicPath(previous.pathname) &&
      expected === contentPath
    ) {
      const container = getActiveDocsScrollContainer();
      positions.set(key(previous), {
        docsPath,
        contentPath,
        nested: !!container,
        top: container?.scrollTop ?? window.scrollY,
        left: container?.scrollLeft ?? window.scrollX,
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
    for (const event of DOCS_SCROLL_CANCEL_EVENTS)
      window.removeEventListener(event, interrupt);
    if (cancel === interrupt) cancel = undefined;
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
  cancel = interrupt;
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
  for (const event of DOCS_SCROLL_CANCEL_EVENTS)
    window.addEventListener(event, interrupt, { passive: true });
  frame = requestAnimationFrame(measure);
  return true;
}

export function resumeDocsHistoryScrollAfterRender() {
  if (
    !pending ||
    pending.href !== window.location.href ||
    pending.status === 'cancelled'
  )
    return;
  if (pending.status === 'done') pending.status = 'waiting';
  restoreDocsHistoryScrollAfterLayout();
}
