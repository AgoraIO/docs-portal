import { isKnownPlatform } from './platforms/registry';
import { buildPlatformPathname } from './platforms/route';

const DESKTOP_SCROLL_SELECTOR = '[data-testid="docs-main-desktop-scroll"]';
const DOCS_HEADER_SELECTOR = '[data-testid="docs-shell-header"]';
const HASH_SCROLL_OFFSET = 24;
const WINDOW_SCROLL_OFFSET = 96;
const SCROLLABLE_OVERFLOW_VALUES = new Set(['auto', 'scroll', 'overlay']);
const STICKY_POSITION_VALUES = new Set(['fixed', 'sticky']);
const HASH_LAYOUT_TIMEOUT_MS = 30_000;
const HASH_SCROLL_CANCEL_EVENTS = [
  'wheel',
  'touchstart',
  'pointerdown',
  'keydown',
  'pagehide',
] as const;
let cancelPendingHashScroll: (() => void) | undefined;
export const DOCS_HASH_TARGET_EVENT = 'docs-portal:hash-target';
export const DOCS_HASH_LAYOUT_EVENT = 'docs-portal:hash-layout';

export function isDocsHashLayoutPending() {
  return cancelPendingHashScroll !== undefined;
}

export function getDocsReadingBoundary() {
  const container = getActiveDocsScrollContainer();
  return (
    (container
      ? container.getBoundingClientRect().top + HASH_SCROLL_OFFSET
      : getWindowScrollOffset()) + 1
  );
}

/** Keep a heading's platform explicit when sharing a preference-driven page. */
export function getDocsHashHref(hash: string) {
  if (typeof window === 'undefined' || !hash.startsWith('#')) return hash;

  const platform = getHeadingForUrl(hash)
    ?.closest<HTMLElement>('[data-platform-panel]')
    ?.getAttribute('data-platform-panel');
  if (!platform || !isKnownPlatform(platform)) return hash;

  const url = new URL(window.location.href);
  url.pathname = buildPlatformPathname(url.pathname, platform);
  url.searchParams.delete('platform');
  url.hash = hash;
  return `${url.pathname}${url.search}${url.hash}`;
}

export function scrollDocsHashTarget(
  url: string,
  options: {
    behavior?: ScrollBehavior;
    updateHistory?: boolean;
  } = {},
) {
  if (typeof window === 'undefined' || !url.startsWith('#')) {
    return false;
  }

  const heading = getHeadingForUrl(url);

  if (!heading) {
    return false;
  }

  const behavior = options.behavior ?? 'smooth';
  const scrollContainer = getActiveDocsScrollContainer();
  const headingRect = heading.getBoundingClientRect();

  if (options.updateHistory !== false) {
    updateHash(url);
  }

  if (scrollContainer) {
    const containerRect = scrollContainer.getBoundingClientRect();

    scrollContainer.scrollTo({
      behavior,
      top:
        scrollContainer.scrollTop +
        headingRect.top -
        containerRect.top -
        HASH_SCROLL_OFFSET,
    });

    return true;
  }

  window.scrollTo({
    behavior,
    top: window.scrollY + headingRect.top - getWindowScrollOffset(),
  });

  return true;
}

/**
 * Wait for lazy content, ancestor tabs and accordion layout to settle before
 * the final scroll. Stop waiting when the reader takes control or navigates.
 */
export function scrollDocsHashTargetAfterLayout(
  url: string,
  options: {
    locale?: string;
    shouldScroll?: (target: HTMLElement) => boolean;
    behavior?: ScrollBehavior;
    updateHistory?: boolean;
  } = {},
) {
  if (typeof window === 'undefined' || !url.startsWith('#')) {
    return false;
  }

  cancelPendingHashScroll?.();

  if (options.updateHistory !== false) {
    updateHash(url);
  }

  notifyDocsHashTarget(url);

  if (
    options.locale === 'en' ||
    (options.locale === undefined &&
      window.location.pathname.startsWith('/en/'))
  ) {
    const didScroll = scrollDocsHashTarget(url, {
      behavior: options.behavior ?? 'smooth',
      updateHistory: false,
    });

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        scrollDocsHashTarget(url, {
          behavior: options.behavior ?? 'smooth',
          updateHistory: false,
        });
      });
    });

    return didScroll;
  }

  const location = window.location.href;
  const initialHeading = getHeadingForUrl(url);
  let frame = 0;
  let timeout = 0;
  let previousLayout = '';
  let stableFrames = 0;
  const observer = new MutationObserver(() => {
    if (!frame) frame = window.requestAnimationFrame(waitForLayout);
  });

  const cancel = () => {
    window.cancelAnimationFrame(frame);
    window.clearTimeout(timeout);
    observer.disconnect();
    for (const event of HASH_SCROLL_CANCEL_EVENTS) {
      window.removeEventListener(event, cancel);
    }
    if (cancelPendingHashScroll === cancel) {
      cancelPendingHashScroll = undefined;
      window.dispatchEvent(new Event(DOCS_HASH_LAYOUT_EVENT));
    }
  };
  const waitForLayout = () => {
    frame = 0;
    if (window.location.href !== location) {
      cancel();
      return;
    }

    const heading = getHeadingForUrl(url);
    if (!heading || isHiddenFromDocs(heading)) {
      previousLayout = '';
      stableFrames = 0;
      // Hydration may finish well after the shell mounts. Wake on content
      // or visibility changes instead of polling while the target is hidden.
      return;
    } else {
      const container = getActiveDocsScrollContainer();
      const viewport = container ?? document.documentElement;
      const rect = heading.getBoundingClientRect();
      const position = container
        ? rect.top - container.getBoundingClientRect().top + container.scrollTop
        : rect.top + window.scrollY;
      // Scroll height matters too: an expanding region can clamp scrolling
      // even when the subsection already has its final document position.
      const layout = [
        position,
        rect.height,
        viewport.scrollHeight,
        viewport.clientHeight,
        getWindowScrollOffset(),
      ].join(':');
      stableFrames = layout === previousLayout ? stableFrames + 1 : 0;
      previousLayout = layout;

      if (stableFrames >= 2) {
        cancel();
        if (options.shouldScroll?.(heading) === false) return;
        scrollDocsHashTarget(url, {
          behavior: options.behavior ?? 'smooth',
          updateHistory: false,
        });
        return;
      }
    }

    frame = window.requestAnimationFrame(waitForLayout);
  };

  cancelPendingHashScroll = cancel;
  window.dispatchEvent(new Event(DOCS_HASH_LAYOUT_EVENT));
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: [
      'hidden',
      'aria-hidden',
      'inert',
      'data-state',
      'id',
      'name',
    ],
    childList: true,
    subtree: true,
  });
  for (const event of HASH_SCROLL_CANCEL_EVENTS) {
    window.addEventListener(event, cancel, { passive: true });
  }
  timeout = window.setTimeout(cancel, HASH_LAYOUT_TIMEOUT_MS);
  frame = window.requestAnimationFrame(waitForLayout);

  return initialHeading !== null;
}

export function syncDocsHashTargetFromLocation(
  behavior: ScrollBehavior = 'auto',
  shouldScroll?: (target: HTMLElement) => boolean,
) {
  if (typeof window === 'undefined' || !window.location.hash) {
    return false;
  }

  return scrollDocsHashTargetAfterLayout(window.location.hash, {
    behavior,
    shouldScroll,
    updateHistory: false,
  });
}

export function findDocsHeadingForHash(url: string) {
  if (!url.startsWith('#')) {
    return null;
  }

  return getHeadingForUrl(url);
}

export function getActiveDocsScrollContainer() {
  const scrollContainer = document.querySelector<HTMLElement>(
    DESKTOP_SCROLL_SELECTOR,
  );

  if (!scrollContainer) {
    return null;
  }

  const styles = window.getComputedStyle(scrollContainer);
  const overflowY =
    styles.overflowY ||
    styles.overflow ||
    scrollContainer.style.overflowY ||
    scrollContainer.style.overflow;

  if (
    styles.display === 'none' ||
    styles.visibility === 'hidden' ||
    !SCROLLABLE_OVERFLOW_VALUES.has(overflowY)
  ) {
    return null;
  }

  return scrollContainer;
}

// The shell header is sticky, so a heading parked at a fixed offset from the
// top of the viewport hides behind it whenever the header grows: the legacy
// docs banner alone adds ~38px on top of the logo row and the tab strip.
function getWindowScrollOffset() {
  const header = document.querySelector<HTMLElement>(DOCS_HEADER_SELECTOR);

  if (!header) {
    return WINDOW_SCROLL_OFFSET;
  }

  const { position } = window.getComputedStyle(header);

  if (!STICKY_POSITION_VALUES.has(position)) {
    return WINDOW_SCROLL_OFFSET;
  }

  return Math.max(
    WINDOW_SCROLL_OFFSET,
    Math.ceil(header.getBoundingClientRect().height) + HASH_SCROLL_OFFSET,
  );
}

function getHeadingForUrl(url: string) {
  const id = decodeURIComponent(url.slice(1));

  if (!id) {
    return null;
  }

  const selector = `[id="${escapeCssIdentifier(id)}"]`;
  const headings = [
    ...document.querySelectorAll<HTMLElement>(selector),
    ...Array.from(document.getElementsByName(id)).filter(
      (element) => element.tagName === 'A',
    ),
  ];
  const visibleHeading = Array.from(headings).find(
    (heading) =>
      !isHiddenFromDocs(heading) && heading.getClientRects().length > 0,
  );
  const renderedHeading = Array.from(headings).find(
    (heading) => !isHiddenFromDocs(heading),
  );

  // A repeated release-note ID may be inside a closed accordion on every
  // platform. Keep the selected platform before asking the accordion to open.
  const activePlatformHeading = headings.find((heading) => {
    const panel = heading.closest<HTMLElement>('[data-platform-panel]');
    return panel && !isHiddenFromDocs(panel);
  });

  return (
    visibleHeading ??
    renderedHeading ??
    activePlatformHeading ??
    headings[0] ??
    null
  );
}

function isHiddenFromDocs(element: HTMLElement) {
  for (
    let current: HTMLElement | null = element;
    current;
    current = current.parentElement
  ) {
    if (
      current.hidden ||
      current.getAttribute('aria-hidden') === 'true' ||
      current.hasAttribute('inert') ||
      (current.getAttribute('role') === 'tabpanel' &&
        current.getAttribute('data-state') === 'inactive') ||
      (current.getAttribute('role') === 'region' &&
        current.getAttribute('data-state') === 'closed')
    ) {
      return true;
    }
  }

  return false;
}

function escapeCssIdentifier(value: string) {
  if (typeof CSS !== 'undefined' && CSS.escape) {
    return CSS.escape(value);
  }

  return value.replace(/["\\#.:,[\]=>+~*^$|()\s]/g, '\\$&');
}

function updateHash(url: string) {
  const href = getDocsHashHref(url);
  window.history.replaceState(
    null,
    '',
    href.startsWith('#')
      ? `${window.location.pathname}${window.location.search}${href}`
      : href,
  );
}

function notifyDocsHashTarget(url: string) {
  window.dispatchEvent(
    new CustomEvent(DOCS_HASH_TARGET_EVENT, {
      detail: url,
    }),
  );
}
