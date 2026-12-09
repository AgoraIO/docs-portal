import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiPageNavigationContext } from '@/lib/api-correspondence/page-navigation';
import { zhCNApiReferenceCards } from '@/lib/api-reference-cards-data.zh-cn';
import { ApiSwitchFeedbackContext } from '@/lib/api-reference-context.react';
import { resolveApiReferenceContext } from '@/lib/api-reference-context.zh-cn';
import { ApiPlatformList } from './ApiPlatformList';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    params: _params,
    search: _search,
    hash: _hash,
    preload: _preload,
    resetScroll: _resetScroll,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    params?: object;
    search?: object;
    hash?: string;
    preload?: unknown;
    resetScroll?: boolean;
  }) => <a {...props} href={to} />,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const entries = zhCNApiReferenceCards.all.filter((e) => e.productId === 'rtc');
const get = (platform: string) => {
  const entry = entries.find((e) => e.platform === platform);
  if (!entry) throw Error('Missing platform');
  return entry;
};
const mac = get('macOS');
const web = get('Web');
const ios = get('iOS');
const source =
  '/zh-CN/api-reference/rtc/macos/audio/audio-prenpost/spatial-audio';
const pageNavigation: ApiPageNavigationContext = {
  schemaVersion: 1,
  contentRevision: 'test',
  sourceUrl: source,
  sourceFingerprint: 'test',
  state: 'ready',
  targets: {
    [ios.href]: {
      url: '/zh-CN/api-reference/rtc/ios/audio/audio-prenpost/spatial-audio',
      title: '空间音频',
    },
  },
  overviews: {},
};
function renderList(
  overrides: Partial<ComponentProps<typeof ApiPlatformList>> = {},
) {
  const feedback = vi.fn();
  const select = vi.fn();
  const result = render(
    <ApiSwitchFeedbackContext.Provider value={feedback}>
      <ApiPlatformList
        platforms={[mac, web, ios]}
        currentCatalogHref={mac.href}
        navigationContext={resolveApiReferenceContext(source)}
        pageNavigation={pageNavigation}
        mode="desktop"
        onSelect={select}
        {...overrides}
      />
    </ApiSwitchFeedbackContext.Provider>,
  );
  return { ...result, feedback, select };
}

describe('platform choice intent', () => {
  it('queues only overview fallback feedback, leaving verified counterpart choices quiet', () => {
    const { feedback, select } = renderList();
    fireEvent.click(screen.getByRole('link', { name: /Web/ }));
    expect(feedback).toHaveBeenCalledWith({
      kind: 'overview',
      catalog: web,
      targetUrl: web.href,
      correspondenceReady: true,
    });
    feedback.mockClear();
    fireEvent.click(screen.getByRole('link', { name: /iOS/ }));
    expect(feedback).not.toHaveBeenCalled();
    expect(select).toHaveBeenCalledTimes(2);
  });

  it.each([
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ])('does not announce modified/new-tab navigation %j', (event) => {
    const { feedback } = renderList();
    fireEvent.click(screen.getByRole('link', { name: /Web/ }), event);
    expect(feedback).not.toHaveBeenCalled();
  });

  it('ignores prevented clicks and current-row dismissal', () => {
    const { feedback } = renderList();
    const link = screen.getByRole('link', { name: /Web/ });
    const event = createEvent.click(link);
    event.preventDefault();
    fireEvent(link, event);
    fireEvent.click(screen.getByRole('button', { name: /macOS/ }));
    expect(feedback).not.toHaveBeenCalled();
  });

  it('records shared-document intent without pretending the body changes', () => {
    const catalogs = zhCNApiReferenceCards.all.filter(
      (e) =>
        e.productId === 'online-ktv' &&
        e.solutionId === 'scenario-api' &&
        e.apiType === 'client-api',
    );
    const android = catalogs.find((e) => e.platformId === 'android');
    const current = catalogs.find((e) => e.platformId === 'ios');
    if (!android || !current) throw Error('Missing KTV SDK');
    const common =
      '/zh-CN/api-reference/online-ktv/android/ktv-scenario/api/music-content-center';
    const navigationContext = resolveApiReferenceContext(common, {
      sharedPages: [
        {
          url: common,
          title: 'Service',
          catalogHrefs: catalogs.map((c) => c.href),
        },
      ],
      search: `?apiCatalog=${encodeURIComponent(current.href)}`,
    });
    const { feedback } = renderList({
      platforms: catalogs,
      currentCatalogHref: current.href,
      navigationContext,
    });
    fireEvent.click(screen.getByRole('link', { name: /Android/ }));
    expect(feedback).toHaveBeenCalledWith({
      kind: 'shared',
      catalog: android,
      targetUrl: common,
      correspondenceReady: true,
    });
  });
});

describe('current selection reveal', () => {
  it('reveals the choice again when a closing overlay is reopened without remounting', () => {
    const nativeRect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.dataset.testid === 'api-platform-scroll')
          return new DOMRect(0, 250, 250, 500);
        const viewport = this.closest<HTMLElement>(
          '[data-testid="api-platform-scroll"]',
        );
        if (this.getAttribute('aria-current') === 'true' && viewport)
          return new DOMRect(0, 880 - viewport.scrollTop, 250, 40);
        return nativeRect.call(this);
      },
    );
    const current = get('Electron for 统信 OS');
    const view = (open: boolean) => (
      <ApiPlatformList
        open={open}
        platforms={entries}
        currentCatalogHref={current.href}
        mode="desktop"
        onSelect={() => {}}
      />
    );
    const { rerender } = render(view(false));
    const viewport = screen.getByTestId('api-platform-scroll');
    expect(viewport.scrollTop).toBe(0);
    rerender(view(true));
    expect(viewport.scrollTop).toBe(400);
    viewport.scrollTop = 0;
    rerender(view(false));
    expect(viewport.scrollTop).toBe(0);
    rerender(view(true));
    expect(viewport.scrollTop).toBe(400);
  });

  it('scrolls only the menu viewport and lets the reader scroll afterwards', async () => {
    const nativeRect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.dataset.testid === 'api-platform-scroll')
          return new DOMRect(0, 250, 250, 500);
        if (this.getAttribute('aria-current') === 'true') {
          const container = this.closest<HTMLElement>(
            '[data-testid="api-platform-scroll"]',
          );
          if (container)
            return new DOMRect(0, 880 - container.scrollTop, 250, 40);
        }
        return nativeRect.call(this);
      },
    );
    const pageScroll = vi.spyOn(window, 'scrollTo');
    const current = get('Electron for 统信 OS');
    renderList({ platforms: entries, currentCatalogHref: current.href });
    const viewport = screen.getByTestId('api-platform-scroll');
    await waitFor(() => expect(viewport.scrollTop).toBe(400));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    viewport.scrollTop = 100;
    fireEvent.scroll(viewport);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(viewport.scrollTop).toBe(100);
    expect(pageScroll).not.toHaveBeenCalled();
  });

  it('leaves an already visible current entry in place', () => {
    const nativeRect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.dataset.testid === 'api-platform-scroll')
          return new DOMRect(0, 250, 250, 500);
        if (this.getAttribute('aria-current') === 'true')
          return new DOMRect(0, 300, 250, 40);
        return nativeRect.call(this);
      },
    );
    renderList();
    expect(screen.getByTestId('api-platform-scroll').scrollTop).toBe(0);
  });
});
