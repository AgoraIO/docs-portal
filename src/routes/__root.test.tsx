import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RootDocument } from './__root';

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const router =
    await importOriginal<typeof import('@tanstack/react-router')>();

  return {
    ...router,
    HeadContent: () => <meta data-testid="head-content" />,
    Scripts: () => <script data-testid="app-scripts" />,
  };
});

describe('RootDocument', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GTM_ID', 'GTM-TKTWGML');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('places the entry guard before the module only for versioned Global static HTML', () => {
    const render = () => renderToStaticMarkup(<RootDocument />);
    vi.stubEnv('SSR', true);
    vi.stubEnv('VITE_TSS_SPA_STATIC_EXPERIMENT', 'true');
    vi.stubEnv('VITE_DEPLOY_ENVIRONMENT', 'production');
    vi.stubEnv('VITE_DEPLOY_VERSION', 'a'.repeat(40));
    expect(render()).toMatch(
      /<script data-docs-build="\d{13}-a{40}">.*docs-portal:entry-reload.*<script data-testid="app-scripts"/s,
    );
    for (const [key, value] of [
      ['VITE_DEPLOY_VERSION', 'unknown'],
      ['VITE_DEPLOY_ENVIRONMENT', 'preview'],
      ['VITE_TSS_SPA_STATIC_EXPERIMENT', 'false'],
    ]) {
      const previous = import.meta.env[key];
      vi.stubEnv(key, value);
      expect(render()).not.toContain('data-docs-build');
      vi.stubEnv(key, previous);
    }
    vi.stubEnv('SSR', false);
    expect(render()).not.toContain('data-docs-build');
  });

  it('omits entry recovery in Chinese static HTML', async () => {
    vi.stubEnv('SSR', true);
    vi.stubEnv('VITE_DOCS_REGION', 'cn');
    vi.stubEnv('VITE_TSS_SPA_STATIC_EXPERIMENT', 'true');
    vi.stubEnv('VITE_DEPLOY_ENVIRONMENT', 'production');
    vi.stubEnv('VITE_DEPLOY_VERSION', 'a'.repeat(40));
    vi.resetModules();
    const { RootDocument: ChineseDocument } = await import('./__root');
    const html = renderToStaticMarkup(<ChineseDocument />);
    expect(html).toContain('lang="zh-CN"');
    expect(html).not.toContain('data-docs-build');
    vi.resetModules();
  });

  it('renders the Google Tag Manager loader in head', () => {
    const html = renderToStaticMarkup(
      <RootDocument>
        <main>Docs</main>
      </RootDocument>,
    );

    const head = html.match(/<head>(.*?)<\/head>/s)?.[1] ?? '';

    expect(head).toMatch(
      /<script>.*googletagmanager\.com\/gtm\.js\?id=.*GTM-TKTWGML.*<\/script>/s,
    );
  });

  it('places the Google Tag Manager fallback first in body', () => {
    const html = renderToStaticMarkup(
      <RootDocument>
        <main>Docs</main>
      </RootDocument>,
    );

    const body = html.match(/<body[^>]*>(.*?)<\/body>/s)?.[1] ?? '';

    expect(body).toMatch(
      /^<noscript><iframe src="https:\/\/www\.googletagmanager\.com\/ns\.html\?id=GTM-TKTWGML" title="Google Tag Manager" height="0" width="0" style="display:none;visibility:hidden"><\/iframe><\/noscript><main>Docs<\/main><script data-testid="app-scripts"><\/script>$/,
    );
  });

  it('does not load Google Tag Manager when no container is configured', () => {
    vi.stubEnv('VITE_GTM_ID', '');

    const html = renderToStaticMarkup(
      <RootDocument>
        <main>Docs</main>
      </RootDocument>,
    );

    expect(html).not.toContain('googletagmanager.com');
    expect(html).not.toContain('<noscript>');
  });
});
