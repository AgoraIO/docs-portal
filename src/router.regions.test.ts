import { beforeEach, expect, it, vi } from 'vitest';
import { getRouter } from './router';

const state = vi.hoisted(() => ({
  region: 'cn',
  history: {},
  subscribe: vi.fn(),
  install: vi.fn(),
  resume: vi.fn(),
  cancelHash: vi.fn(),
}));
vi.mock('@tanstack/react-router', () => ({
  createRouter: vi.fn(() => ({
    history: state.history,
    subscribe: state.subscribe,
  })),
}));
vi.mock('./routeTree.gen', () => ({ routeTree: {} }));
vi.mock('@/components/not-found', () => ({ NotFound: () => null }));
vi.mock('@/lib/site-region', () => ({
  get DOCS_REGION() {
    return state.region;
  },
}));
vi.mock('@/lib/docs-hash', () => ({ cancelDocsHashScroll: state.cancelHash }));
vi.mock('@/lib/docs-scroll-restoration', () => ({
  DOCS_MAIN_SCROLL_RESTORATION_SELECTOR:
    '[data-scroll-restoration-id="docs-main-content"]',
  installDocsScrollRestoration: state.install,
  resumeDocsHistoryScrollAfterRender: state.resume,
}));
vi.mock('@/lib/vite-preload-error', () => ({
  installVitePreloadErrorHandler: vi.fn(),
}));
beforeEach(() => {
  vi.clearAllMocks();
});

it.each(['cn', 'global'])(
  'installs custom history restoration only in the CN client (%s)',
  (region) => {
    state.region = region;
    getRouter();
    if (region === 'cn') {
      expect(state.install).toHaveBeenCalledWith(
        state.history,
        state.cancelHash,
      );
      expect(state.subscribe).toHaveBeenCalledWith('onRendered', state.resume);
    } else {
      expect(state.install).not.toHaveBeenCalled();
      expect(state.subscribe).not.toHaveBeenCalled();
    }
  },
);
