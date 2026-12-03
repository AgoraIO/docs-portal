import {
  DOCS_HASH_LAYOUT_EVENT,
  getActiveDocsScrollContainer,
  getDocsReadingBoundary,
  isDocsHashLayoutPending,
} from './docs-hash';
import { getDocsHeadingTitle } from './docs-toc';

export type ReadingHeading = {
  element: HTMLElement;
  id: string;
  depth: number;
  title: string;
  visible: boolean;
  hasLayout?: boolean;
  active: boolean;
  inBody: boolean;
  top: number;
  bottom: number;
};
export type DocsReadingFrame = {
  contentPath?: string;
  headings: ReadingHeading[];
  apiRoots: { id: string; top: number }[];
  body: HTMLElement | null;
  bodyBottom: number;
  viewportTop: number;
  viewportBottom: number;
  tocBoundary: number;
  apiBoundary: number;
  positioning: boolean;
};

type Listener = (frame: DocsReadingFrame) => void;
const listeners = new Set<Listener>();
let cleanup: (() => void) | undefined;
let pendingFrame = 0;
let dirty = true;
let nodes: HTMLElement[] = [];
let roots: HTMLElement[] = [];
let article: HTMLElement | null = null;
let body: HTMLElement | null = null;
let activeScroll: HTMLElement | null = null;

function hidden(element: HTMLElement, modalOpen = false) {
  for (
    let current: HTMLElement | null = element;
    current;
    current = current.parentElement
  ) {
    if (
      current.hidden ||
      (current.getAttribute('aria-hidden') === 'true' &&
        !(modalOpen && article && current.contains(article))) ||
      current.getAttribute('data-toc-hidden') === 'true' ||
      current.hasAttribute('inert') ||
      current.getAttribute('data-state') === 'inactive' ||
      ((current.getAttribute('role') === 'region' ||
        current.tagName === 'SECTION') &&
        current.getAttribute('data-state') === 'closed')
    )
      return true;
  }
  return false;
}
function visibleForReading(element: HTMLElement, modalOpen: boolean) {
  if (hidden(element, modalOpen)) return false;
  if (!element.hasAttribute('data-accordion-value')) return true;
  return (
    element.parentElement
      ?.closest('[data-state]')
      ?.getAttribute('data-state') === 'open'
  );
}
const schedule = () => {
  if (!pendingFrame && typeof window !== 'undefined')
    pendingFrame = window.requestAnimationFrame(() => {
      pendingFrame = 0;
      const frame = readDocsReadingFrame();
      for (const listener of listeners) listener(frame);
    });
};

/** One shared geometry pass for the existing TOCs and API context. */
export function readDocsReadingFrame(): DocsReadingFrame {
  if (typeof document === 'undefined')
    return {
      headings: [],
      apiRoots: [],
      body: null,
      bodyBottom: 0,
      viewportTop: 0,
      viewportBottom: 0,
      tocBoundary: 96,
      apiBoundary: 96,
      positioning: false,
    };
  const nextArticle = document.querySelector<HTMLElement>('article');
  if (dirty || nextArticle !== article) {
    article = nextArticle;
    body =
      article?.querySelector<HTMLElement>('[data-static-docs-body]') ??
      (article ?? document).querySelector<HTMLElement>('.prose') ??
      null;
    nodes = [
      ...(article ?? document.body).querySelectorAll<HTMLElement>(
        'h1,h2,h3,h4,h5,h6',
      ),
    ];
    roots = body
      ? [
          ...body.querySelectorAll<HTMLElement>(
            '[id^="api_"],[id^="callback_"]',
          ),
        ].filter(
          (element) =>
            !element.id.includes('__') || element.id.endsWith('__prototype'),
        )
      : [];
    dirty = false;
  }
  const scroll = getActiveDocsScrollContainer();
  if (cleanup && scroll !== activeScroll) {
    activeScroll?.removeEventListener('scroll', schedule);
    activeScroll = scroll;
    activeScroll?.addEventListener('scroll', schedule, { passive: true });
  }
  const viewportTop = scroll?.getBoundingClientRect().top ?? 0;
  const viewportBottom =
    scroll?.getBoundingClientRect().bottom ?? window.innerHeight;
  // A modal hides the background from assistive technology, while its reading
  // position remains valid. Hidden variants inside the article still stay hidden.
  const modalOpen = !!document.querySelector(
    '[role="dialog"][data-state="open"]',
  );
  return {
    contentPath:
      body?.getAttribute('data-docs-content-path') ??
      body?.querySelector<HTMLElement>('[data-docs-content-path]')?.dataset
        .docsContentPath,
    apiRoots: roots.map((element) => ({
      id: element.id,
      top: element.getBoundingClientRect().top,
    })),
    headings: nodes.map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        element,
        id: element.id,
        depth: Number(element.tagName.slice(1)),
        title: getDocsHeadingTitle(element),
        visible: !hidden(element, modalOpen),
        hasLayout: element.getClientRects().length > 0,
        active: visibleForReading(element, modalOpen),
        inBody: !!body?.contains(element),
        top: rect.top,
        bottom: rect.bottom,
      };
    }),
    body,
    bodyBottom: (body ?? article ?? document.body).getBoundingClientRect()
      .bottom,
    viewportTop,
    viewportBottom,
    tocBoundary: viewportTop + 96,
    apiBoundary: getDocsReadingBoundary(),
    positioning: isDocsHashLayoutPending(),
  };
}
export function subscribeDocsReading(listener: Listener) {
  listeners.add(listener);
  if (typeof window === 'undefined') return () => listeners.delete(listener);
  if (!cleanup) {
    dirty = true;
    const observer = new MutationObserver((records) => {
      if (
        !article ||
        records.some(
          (record) =>
            article?.contains(record.target) ||
            [...record.addedNodes, ...record.removedNodes].some(
              (node) =>
                node === article ||
                (node.nodeType === 1 &&
                  ((node as Element).matches('article') ||
                    !!(node as Element).querySelector('article'))),
            ),
        )
      )
        dirty = true;
      schedule();
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'hidden',
        'aria-hidden',
        'data-toc-hidden',
        'data-docs-content-path',
        'data-docs-path',
        'inert',
        'data-state',
        'id',
        'name',
      ],
    });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener(DOCS_HASH_LAYOUT_EVENT, schedule);
    window.addEventListener('hashchange', schedule);
    window.addEventListener('popstate', schedule);
    cleanup = () => {
      observer.disconnect();
      activeScroll?.removeEventListener('scroll', schedule);
      activeScroll = null;
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener(DOCS_HASH_LAYOUT_EVENT, schedule);
      window.removeEventListener('hashchange', schedule);
      window.removeEventListener('popstate', schedule);
      if (pendingFrame) window.cancelAnimationFrame(pendingFrame);
      pendingFrame = 0;
      nodes = [];
      roots = [];
      article = null;
      body = null;
      dirty = true;
    };
  }
  schedule();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      cleanup?.();
      cleanup = undefined;
    }
  };
}
