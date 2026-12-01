import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocsHeading } from '@/components/mdx/DocsHeading';
import { AppProviders } from '@/components/providers/AppProviders';
import { DOCS_MAIN_SCROLL_RESTORATION_ID } from '@/lib/docs-scroll-restoration';
import { DocsContent, DocsTableOfContents } from './DocsContent';
import { DocsMainColumn } from './DocsMainColumn';
import { DocsTocRail } from './DocsTocRail';
import { DocsCopyMenu } from './docs-copy-menu';

const clipboardWriteText = vi.fn();
const fetchMock = vi.fn();
const {
  captureDocsLinkClickedMock,
  captureDocsPageFeedbackMock,
  registerDocsPageContextMock,
  searchLandingEngagementMock,
} = vi.hoisted(() => ({
  captureDocsLinkClickedMock: vi.fn(),
  captureDocsPageFeedbackMock: vi.fn(),
  registerDocsPageContextMock: vi.fn(),
  searchLandingEngagementMock: vi.fn(),
}));

vi.mock('@/lib/analytics/posthog', () => ({
  captureDocsCodeCopied: vi.fn(),
  captureDocsFeedbackIssueClicked: vi.fn(),
  captureDocsFeedbackOpened: vi.fn(),
  captureDocsFeedbackPrompted: vi.fn(),
  captureDocsLinkClicked: captureDocsLinkClickedMock,
  captureDocsPageFeedback: captureDocsPageFeedbackMock,
  captureDocsFeedbackSubmission: vi.fn().mockResolvedValue(true),
  captureDocsTocClicked: vi.fn(),
  initializePostHog: vi.fn(),
  queueDocsPageView: vi.fn(),
  registerDocsPageContext: registerDocsPageContextMock,
}));

vi.mock('./DocsContentBody', () => ({
  DocsContentBody: ({ contentPath }: { contentPath: string }) => {
    if (contentPath === 'pending.mdx') throw new Promise(() => {});
    const articleLink =
      contentPath === 'en/introduction/source-with-docs-link.mdx'
        ? {
            href: '/en/api-reference/recipes',
            label: 'Open recipes from article',
          }
        : contentPath === 'en/introduction/source-with-openapi-link.mdx'
          ? {
              href: '/en/api-reference/rtc',
              label: 'Open RTC API from article',
            }
          : undefined;

    return (
      <div data-testid="docs-content-body">
        {contentPath}
        {articleLink ? (
          <a href={articleLink.href}>{articleLink.label}</a>
        ) : null}
      </div>
    );
  },
}));

vi.mock('./DocsSearchLandingEngagement', () => ({
  DocsSearchLandingEngagement: searchLandingEngagementMock,
}));

vi.mock('@/components/mdx/PlatformTabsGroup', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/components/mdx/PlatformTabsGroup')>();

  return {
    ...actual,
    PlatformHeaderTabs: ({
      defaultPlatform,
      initialPlatform,
      platforms,
    }: {
      defaultPlatform?: string;
      initialPlatform?: string;
      platforms?: string;
    }) => (
      <div
        data-default-platform={defaultPlatform}
        data-initial-platform={initialPlatform}
        data-testid="platform-header-tabs"
      >
        {platforms}
      </div>
    ),
  };
});

vi.mock('../openapi/FumadocsOpenApiContent', () => ({
  FumadocsOpenApiContent: ({
    locale,
    pageProps,
  }: {
    locale?: string;
    pageProps: { operations?: { path: string }[] };
  }) => (
    <div data-locale={locale} data-testid="fumadocs-openapi-content">
      {pageProps.operations?.[0]?.path}
    </div>
  ),
}));

function renderWithRouter(
  children: ReactNode,
  initialEntry = `${window.location.pathname}${window.location.search}${window.location.hash}`,
) {
  window.history.replaceState(null, '', initialEntry);

  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const component = () => <AppProviders>{children}</AppProviders>;
  const docsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/$locale/$tab/$slug',
    component,
  });
  const docsIndexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/$locale/$tab',
    component,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([docsRoute, docsIndexRoute]),
    history: createMemoryHistory({
      initialEntries: [initialEntry],
    }),
  });

  return render(<RouterProvider router={router} />);
}

describe('DocsContent', () => {
  Object.defineProperty(window.navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: clipboardWriteText,
    },
  });

  beforeEach(() => {
    captureDocsLinkClickedMock.mockReset();
    fetchMock.mockReset();
    registerDocsPageContextMock.mockReset();
    searchLandingEngagementMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/en/introduction/about-agora');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hides a single-item breadcrumb that just repeats the page title', async () => {
    renderWithRouter(
      <DocsContent
        breadcrumb={[{ title: 'SDKs', url: '/en/api-reference/sdks' }]}
        contentPath="en/api-reference/sdks/index.mdx"
        slug="sdks"
        title="SDKs"
        toc={[]}
      />,
    );

    await screen.findByRole('heading', { level: 1, name: 'SDKs' });
    expect(screen.queryByLabelText('Breadcrumb')).not.toBeInTheDocument();
  });

  it('keeps version selection out of the article and shows only the legacy notice below its header', async () => {
    renderWithRouter(
      <DocsContent
        activePath="/en/api-reference/api-ref/conversational-ai/v2/authentication"
        breadcrumb={[]}
        contentPath="en/api-reference/api-ref/conversational-ai/authentication.mdx"
        markdownUrl="/en/api-reference/api-ref/conversational-ai/v2/authentication.md"
        slug="api-ref/conversational-ai/authentication"
        title="RESTful authentication"
        toc={[]}
      />,
      '/en/api-reference/widgets',
    );

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'RESTful authentication',
    });
    const header = heading.closest('header');
    expect(
      screen.queryByRole('button', { name: /^Documentation:/ }),
    ).not.toBeInTheDocument();
    const note = screen.getByRole('note', { name: 'Legacy documentation' });
    expect(header?.nextElementSibling).toBe(note);
    expect(note.nextElementSibling).toHaveAttribute('data-static-docs-body');
    expect(within(note).getByRole('link')).toHaveAttribute(
      'href',
      '/en/api-reference/api-ref/conversational-ai/authentication',
    );
  });

  it('registers canonical server context for the active docs page', async () => {
    renderWithRouter(
      <DocsContent
        activePath="/en/realtime-media/video/get-started-sdk"
        activeTab="realtime-media"
        analyticsPageContext={{
          contentId: 'realtime-media/video/get-started-sdk',
          journeyStage: 'get-started',
          navSection: 'get-started',
          navSectionTitle: 'Get started',
          pageType: 'task-guide',
          pathname: '/en/realtime-media/video/get-started-sdk',
          product: 'video',
          title: 'Quickstart',
          version: 'current',
        }}
        analyticsPageType="task-guide"
        contentPath="en/realtime-media/video/get-started-sdk.mdx"
        slug="get-started-sdk"
        title="Quickstart"
        toc={[]}
      />,
      '/en/realtime-media/quickstart',
    );

    await waitFor(() => {
      expect(registerDocsPageContextMock).toHaveBeenCalledWith({
        canonicalProduct: 'video',
        contentId: 'realtime-media/video/get-started-sdk',
        contentKind: 'mdx',
        journeyStage: 'get-started',
        locale: 'en',
        navSection: 'get-started',
        navSectionTitle: 'Get started',
        pageType: 'task-guide',
        pathname: '/en/realtime-media/video/get-started-sdk',
        tab: 'realtime-media',
        title: 'Quickstart',
        version: 'current',
      });
    });
  });

  it('mounts search landing engagement with the canonical page pathname', async () => {
    renderWithRouter(
      <DocsContent
        activePath="/en/realtime-media/video/get-started-sdk"
        analyticsPageContext={{
          contentId: 'realtime-media/video/get-started-sdk',
          journeyStage: 'get-started',
          navSection: 'get-started',
          navSectionTitle: 'Get started',
          pageType: 'task-guide',
          pathname: '/en/realtime-media/video/get-started-sdk',
          product: 'video',
          title: 'Quickstart',
          version: 'current',
        }}
        contentPath="en/realtime-media/video/get-started-sdk.mdx"
        locale="en"
        toc={[]}
      />,
    );

    await waitFor(() => {
      expect(searchLandingEngagementMock).toHaveBeenCalledWith(
        {
          locale: 'en',
          pathname: '/en/realtime-media/video/get-started-sdk',
        },
        undefined,
      );
    });
  });

  it('keeps a single-item breadcrumb that differs from the page title', async () => {
    renderWithRouter(
      <DocsContent
        breadcrumb={[{ title: 'API Reference', url: '/en/api-reference' }]}
        contentPath="en/api-reference/sdks/index.mdx"
        slug="sdks"
        title="SDKs"
        toc={[]}
      />,
    );

    expect(await screen.findByLabelText('Breadcrumb')).toBeInTheDocument();
  });

  it('renders page breadcrumb, LLM markdown link, title, and description', async () => {
    renderWithRouter(
      <DocsContent
        breadcrumb={[
          {
            title: 'Introduction',
            url: '/en/introduction',
          },
          {
            title: 'About Agora',
            url: '/en/introduction/about-agora',
          },
        ]}
        contentPath="en/introduction/about-agora.md"
        description="Learn the platform basics."
        markdownUrl="/en/introduction/about-agora.md"
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
    );

    const title = await screen.findByRole('heading', { name: 'About Agora' });
    const copyButton = screen.getByRole('button', { name: 'Copy Page' });
    const copyMenuButton = screen.getByRole('button', {
      name: 'Copy Page more actions',
    });

    expect(title).toBeInTheDocument();
    expect(screen.getByText('Learn the platform basics.')).toBeInTheDocument();
    expect(copyButton).toBeInTheDocument();
    expect(copyMenuButton).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Copy Page' })).toHaveLength(
      1,
    );
    expect(
      title.compareDocumentPosition(copyButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText(/Reading time/)).not.toBeInTheDocument();

    const breadcrumb = screen.getByLabelText('Breadcrumb');
    expect(
      within(breadcrumb).getByRole('link', { name: 'Introduction' }),
    ).toHaveAttribute('href', '/en/introduction');
    expect(within(breadcrumb).getByText('About Agora')).toBeInTheDocument();
  });

  it('renders breadcrumb links for navigation', async () => {
    renderWithRouter(
      <DocsContent
        breadcrumb={[
          {
            title: 'Introduction',
            url: '/en/introduction',
          },
          {
            title: 'About Agora',
            url: '/en/introduction/about-agora',
          },
        ]}
        contentPath="en/introduction/about-agora.md"
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
    );

    const breadcrumb = await screen.findByLabelText('Breadcrumb');
    expect(
      within(breadcrumb).getByRole('link', { name: 'Introduction' }),
    ).toHaveAttribute('href', '/en/introduction');
  });

  it('renders English last updated metadata below the page title', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="en/introduction/about-agora.md"
        lastUpdated={{
          formatted: '2026/07/06 13:32:13',
          iso: '2026-07-06T13:32:13.000Z',
          source: 'git',
        }}
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
    );

    const title = await screen.findByRole('heading', { name: 'About Agora' });
    const lastUpdated = screen.getByTestId('docs-last-updated');
    const timestamp = within(lastUpdated).getByText('2026/07/06 13:32:13');

    expect(lastUpdated).toHaveTextContent('Updated 2026/07/06 13:32:13');
    expect(
      within(lastUpdated).getByTestId('docs-last-updated-icon'),
    ).toBeInTheDocument();
    expect(timestamp).toHaveAttribute('datetime', '2026-07-06T13:32:13.000Z');
    expect(
      title.compareDocumentPosition(lastUpdated) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('renders Chinese last updated metadata with the localized label', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="zh-CN/introduction/about-agora.md"
        lastUpdated={{
          formatted: '2026/07/06 13:32:13',
          iso: '2026-07-06T13:32:13.000Z',
          source: 'git',
        }}
        locale="zh-CN"
        slug="about-agora"
        title="关于 Agora"
        toc={[]}
      />,
      '/zh-CN/introduction/about-agora',
    );

    expect(await screen.findByTestId('docs-last-updated')).toHaveTextContent(
      '更新时间 2026/07/06 13:32:13',
    );
  });

  it.each(['en', 'zh-CN'] as const)(
    'hides unavailable update metadata in %s',
    async (locale) => {
      renderWithRouter(
        <DocsContent
          contentPath={`${locale}/introduction/about-agora.md`}
          locale={locale}
          slug="about-agora"
          title="About Agora"
          toc={[]}
        />,
        `/${locale}/introduction/about-agora`,
      );

      await screen.findByRole('heading', { name: 'About Agora' });
      expect(screen.queryByTestId('docs-last-updated')).toBeNull();
      expect(screen.queryByTestId('docs-last-updated-icon')).toBeNull();
      expect(
        screen.queryByText(/Last update unavailable|更新时间不可用/),
      ).toBeNull();
    },
  );

  it.each([
    {
      formatted: '1970/01/01 00:00:00',
      iso: '1970-01-01T00:00:00.000Z',
      source: 'fallback' as const,
    },
    { formatted: 'Invalid date', iso: 'not-a-date', source: 'git' as const },
  ])('hides fallback or invalid dates: $iso', async (lastUpdated) => {
    renderWithRouter(
      <DocsContent
        contentPath="en/introduction/about-agora.md"
        lastUpdated={lastUpdated}
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
    );

    await screen.findByRole('heading', { name: 'About Agora' });
    expect(screen.queryByTestId('docs-last-updated')).toBeNull();
    expect(screen.queryByText('1970/01/01 00:00:00')).toBeNull();
  });

  it('does not render the copy page action when the locale has no public markdown content', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="zh-CN/introduction/about-agora.md"
        locale="zh-CN"
        markdownUrl="/zh-CN/introduction/about-agora.md"
        slug="introduction/about-agora"
        title="About Agora"
        toc={[]}
      />,
      '/zh-CN/introduction/about-agora',
    );

    expect(
      await screen.findByRole('heading', { name: 'About Agora' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Copy Page' }),
    ).not.toBeInTheDocument();
  });

  it('announces loading while document content is pending', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="pending.mdx"
        slug="pending"
        title="Release notes"
        toc={[]}
      />,
      '/en/realtime-media/pending',
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Loading content',
    );
  });

  it('renders MDX content in the server output without a skeleton', () => {
    const html = renderToString(
      <AppProviders>
        <DocsContent
          contentPath="en/introduction/about-agora.md"
          slug="about-agora"
          title="About Agora"
          toc={[]}
        />
      </AppProviders>,
    );

    expect(html).toContain('data-testid="docs-content-body"');
    expect(html).toContain('en/introduction/about-agora.md');
    expect(html).not.toContain('data-agent-docs-directive="true"');
    expect(html).not.toContain('data-testid="docs-content-skeleton"');
  });

  it('renders OpenAPI content through the Fumadocs content component', async () => {
    renderWithRouter(
      <DocsContent
        body={{
          kind: 'openapi',
          pageProps: {
            operations: [
              {
                method: 'post',
                path: '/v2/projects/{appid}/join',
              },
            ],
            payload: {
              bundled: {
                info: {
                  title: 'Conversational AI Agent API Overview',
                },
                openapi: '3.2.0',
                paths: {},
              },
            },
          },
        }}
        locale="zh-CN"
        slug="join"
        title="Start a conversational AI agent"
        toc={[]}
      />,
    );

    const openApiContent = await screen.findByTestId(
      'fumadocs-openapi-content',
    );
    expect(openApiContent).toHaveTextContent('/v2/projects/{appid}/join');
    expect(openApiContent).toHaveAttribute('data-locale', 'zh-CN');
  });

  it('renders the generic header description for OpenAPI bodies', async () => {
    renderWithRouter(
      <DocsContent
        body={{
          kind: 'openapi',
          pageProps: {
            operations: [
              {
                method: 'post',
                path: '/v2/projects/{appid}/agents/{agentId}/instructions',
              },
            ],
            payload: {
              bundled: {
                info: {
                  title: 'Conversational AI Agent API Overview',
                },
                openapi: '3.2.0',
                paths: {},
              },
            },
          },
        }}
        description="Use this endpoint for the following scenarios: - **Implicit instruction injection**"
        slug="send-instruction"
        title="Send a custom instruction"
        toc={[]}
      />,
    );

    expect(
      await screen.findByRole('heading', { name: 'Send a custom instruction' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByTestId('fumadocs-openapi-content'),
    ).toHaveTextContent('/v2/projects/{appid}/agents/{agentId}/instructions');
    expect(
      screen.getByText(
        'Use this endpoint for the following scenarios: - **Implicit instruction injection**',
      ),
    ).toBeInTheDocument();
  });

  it('renders the generic header description for MDX-authored pages', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="en/introduction/about-agora.md"
        description="Learn the platform basics."
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
    );

    expect(
      await screen.findByRole('heading', { name: 'About Agora' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Learn the platform basics.')).toBeInTheDocument();
  });

  it('uses a tight header-to-body gap on non-platform-tabs pages', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="en/introduction/about-agora.md"
        description="Learn the platform basics."
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
    );

    const article = await screen.findByRole('article');
    expect(article).toHaveClass('gap-4');
    expect(article).not.toHaveClass('gap-9');

    const header = article.querySelector('header');
    expect(header).toHaveClass('pb-4');
    expect(header).not.toHaveClass('pb-7');
  });

  it('keeps the compact table of contents in the page header, before a long body', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="en/introduction/about-agora.md"
        locale="en"
        title="About Agora"
        toc={[{ depth: 2, title: 'Setup', url: '#setup' }]}
      />,
    );
    const article = await screen.findByRole('article');
    const toggle = await screen.findByRole('button', { name: 'On this page' });
    expect(article.querySelector('header')).toContainElement(toggle);
    expect(
      toggle.compareDocumentPosition(screen.getByTestId('docs-content-body')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('renders split-file platform group pages with tabbed panels', async () => {
    renderWithRouter(
      <DocsContent
        body={{
          canonicalPlatform: 'ios',
          contentPath: 'en/ai/get-started/platform-split/index.mdx',
          kind: 'platform-group',
          panels: [
            {
              contentPath: 'en/ai/get-started/platform-split/ios.mdx',
              platform: 'ios',
            },
            {
              contentPath: 'en/ai/get-started/platform-split/android.mdx',
              platform: 'android',
            },
          ],
          platformTabs: {
            canonicalPlatform: 'ios',
            platforms: '["ios","android"]',
          },
          platforms: ['ios', 'android'],
        }}
        locale="en"
        slug="platform-split"
        title="Split platform page"
        toc={[]}
      />,
    );

    expect(
      await screen.findByRole('heading', { name: 'Split platform page' }),
    ).toBeInTheDocument();
    expect(await screen.findByTestId('platform-header-tabs')).toHaveTextContent(
      '["ios","android"]',
    );
    expect(screen.getByText('en/ai/get-started/platform-split/index.mdx'));
    expect(screen.getByText('en/ai/get-started/platform-split/ios.mdx'));
  });

  it('renders openapi-layout content without the article max-width or mobile TOC', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="en/api-reference/recipes/index.mdx"
        layoutMode="openapi"
        slug="recipes"
        title="Recipes"
        toc={[{ depth: 2, title: 'Browse all recipes', url: '#browse' }]}
      />,
    );

    const article = await screen.findByRole('article');

    expect(article).toHaveClass('max-w-none');
    expect(article).not.toHaveClass('max-w-[var(--docs-content-max)]');
    expect(screen.queryByText('On this page')).not.toBeInTheDocument();
  });

  it('drops the article max-width and mobile TOC when hideToc is set in docs layout', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="en/api-reference/recipes/index.mdx"
        hideToc
        layoutMode="docs"
        slug="recipes"
        title="Recipes"
        toc={[{ depth: 2, title: 'Browse all recipes', url: '#browse' }]}
      />,
    );

    const article = await screen.findByRole('article');

    expect(article).toHaveClass('max-w-none');
    expect(article).not.toHaveClass('max-w-[var(--docs-content-max)]');
    expect(screen.queryByText('On this page')).not.toBeInTheDocument();
  });

  it('derives TOC items from rendered headings when the payload TOC is empty', async () => {
    renderWithRouter(
      <AppProviders>
        <article>
          <section hidden>
            <h2 id="android-only">Android only</h2>
          </section>
          <section>
            <h2 id="web-only">Web only</h2>
            <h3 id="web-details">Web details</h3>
          </section>
          <DocsTableOfContents toc={[]} />
        </article>
      </AppProviders>,
    );

    expect(
      await screen.findByRole('link', { name: 'Web only' }),
    ).toHaveAttribute('href', '#web-only');
    expect(screen.getByRole('link', { name: 'Web details' })).toHaveAttribute(
      'href',
      '#web-details',
    );
    expect(
      screen.queryByRole('link', { name: 'Android only' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('No headings on this page.'),
    ).not.toBeInTheDocument();
  });

  it.each(['rail', 'mobile'] as const)(
    'keeps copy-anchor announcements out of the derived %s TOC',
    async (variant) => {
      renderWithRouter(
        <article>
          <DocsHeading as="h2" id="rtc-sdk">
            RTC <code>SDK</code>
            <span className="sr-only"> (Android)</span>
          </DocsHeading>
          <h3 data-accordion-value="v470" id="v470">
            <button type="button">v4.7.0</button>
          </h3>
          <DocsTableOfContents toc={[]} variant={variant} />
        </article>,
      );

      if (variant === 'mobile') {
        fireEvent.click(
          await screen.findByRole('button', { name: 'On this page' }),
        );
      }

      const toc = await screen.findByRole('navigation');
      expect(
        await within(toc).findByRole('link', { name: 'RTC SDK (Android)' }),
      ).toHaveAttribute('href', '#rtc-sdk');
      expect(within(toc).getByRole('link', { name: 'v4.7.0' })).toHaveAttribute(
        'href',
        '#v470',
      );
      expect(toc).not.toHaveTextContent('Copy Anchor Link');

      fireEvent.click(screen.getByRole('button', { name: 'Copy Anchor Link' }));
      await screen.findByRole('button', { name: 'Copied Anchor Link' });

      await waitFor(() => {
        expect(
          within(toc).getByRole('link', { name: 'RTC SDK (Android)' }),
        ).toHaveAttribute('href', '#rtc-sdk');
        expect(toc).not.toHaveTextContent('Copied Anchor Link');
      });
      expect(clipboardWriteText).toHaveBeenLastCalledWith(
        'http://localhost:3000/en/introduction/about-agora#rtc-sdk',
      );
    },
  );

  it('uses rendered headings when the payload TOC is incomplete', async () => {
    renderWithRouter(
      <AppProviders>
        <article>
          <h2 id="overview">Overview</h2>
          <h2 id="guide">Guide</h2>
          <h3 id="late-section">Late section</h3>
          <h4 data-toc-hidden="true" id="parameter-details">
            Parameter details
          </h4>
          <DocsTableOfContents
            toc={[
              { depth: 2, title: 'Overview', url: '#overview' },
              { depth: 2, title: 'Guide', url: '#guide' },
            ]}
          />
        </article>
      </AppProviders>,
    );

    expect(
      await screen.findByRole('link', { name: 'Late section' }),
    ).toHaveAttribute('href', '#late-section');
    expect(
      screen.queryByRole('link', { name: 'Parameter details' }),
    ).not.toBeInTheDocument();
  });

  it('keeps navigable subsections under known issues in the TOC', async () => {
    renderWithRouter(
      <AppProviders>
        <article>
          <h3 id="known-issues">Known issues</h3>
          <p>Included known-issue content.</p>
          <h4 id="bluetooth-issue">Bluetooth issue</h4>
          <h3 id="versions">Versions</h3>
          <h3 data-accordion-value="v462" id="v462">
            v4.6.2
          </h3>
          <DocsTableOfContents toc={[]} />
        </article>
      </AppProviders>,
    );

    expect(
      await screen.findByRole('link', { name: 'Known issues' }),
    ).toHaveAttribute('href', '#known-issues');
    expect(
      await screen.findByRole('link', { name: 'Bluetooth issue' }),
    ).toHaveAttribute('href', '#bluetooth-issue');
  });

  it('retains deep headings from the page TOC after deriving rendered order', async () => {
    renderWithRouter(
      <AppProviders>
        <article>
          <h2 id="build-dependencies">Build dependencies</h2>
          <h3 id="generated-section">Generated section</h3>
          <h5 id="fix-mbedtls">Fix for linking mbedtls on Windows</h5>
          <DocsTableOfContents
            toc={[
              {
                depth: 2,
                title: 'Build dependencies',
                url: '#build-dependencies',
              },
              {
                depth: 5,
                title: 'Fix for linking mbedtls on Windows',
                url: '#fix-mbedtls',
              },
            ]}
          />
        </article>
      </AppProviders>,
    );

    await screen.findByRole('link', { name: 'Generated section' });
    expect(
      screen.getByRole('link', {
        name: 'Fix for linking mbedtls on Windows',
      }),
    ).toHaveAttribute('href', '#fix-mbedtls');
  });

  it('places version accordion headings one level below Versions', async () => {
    renderWithRouter(
      <AppProviders>
        <article>
          <h3 id="versions">Versions</h3>
          <h3 data-accordion-value="v462" id="v462">
            v4.6.2
          </h3>
          <DocsTableOfContents toc={[]} />
        </article>
      </AppProviders>,
    );

    const versionLink = await screen.findByRole('link', { name: 'v4.6.2' });

    expect(versionLink).toHaveClass('pl-8');
  });

  it('keeps platform and version headings in article order when the payload omits them', async () => {
    render(
      <AppProviders>
        <article>
          <h2 id="video-sdk-6">Video SDK</h2>
          <h3 id="known-issues-6">Known issues</h3>
          <h4 id="flutter-sdk-v632">Flutter SDK v6.3.2</h4>
          <h3 id="v662">v6.6.2</h3>
          <h3 id="v652">v6.5.2</h3>
          <h3 id="v651">v6.5.1</h3>
          <h2 id="extensions">Extensions</h2>
          <h2 id="notifications">Notifications</h2>
          <DocsTableOfContents
            toc={[
              { depth: 2, title: 'Video SDK', url: '#video-sdk' },
              { depth: 3, title: 'Known issues', url: '#known-issues' },
              {
                depth: 4,
                title: 'Flutter SDK v6.3.2',
                url: '#flutter-sdk-v632',
              },
              { depth: 3, title: 'v6.6.2', url: '#v662' },
              { depth: 2, title: 'Extensions', url: '#extensions' },
              { depth: 2, title: 'Notifications', url: '#notifications' },
            ]}
          />
        </article>
      </AppProviders>,
    );

    await waitFor(() => {
      expect(
        screen.getAllByRole('link').map((link) => link.getAttribute('href')),
      ).toEqual([
        '#video-sdk-6',
        '#known-issues-6',
        '#flutter-sdk-v632',
        '#v662',
        '#v652',
        '#v651',
        '#extensions',
        '#notifications',
      ]);
    });
  });

  it('filters payload TOC entries that are inside closed accordion regions', async () => {
    render(
      <AppProviders>
        <article>
          <h2 id="video-sdk">Video SDK</h2>
          <h3 data-accordion-value="v462" id="v462">
            v4.6.2
          </h3>
          <section aria-label="Version content" data-state="closed">
            <h4 id="issues-fixed">Issues fixed</h4>
          </section>
          <DocsTableOfContents
            toc={[
              { depth: 2, title: 'Video SDK', url: '#video-sdk' },
              { depth: 3, title: 'v4.6.2', url: '#v462' },
              { depth: 4, title: 'Issues fixed', url: '#issues-fixed' },
            ]}
          />
        </article>
      </AppProviders>,
    );

    expect(await screen.findByRole('link', { name: 'v4.6.2' })).toHaveAttribute(
      'href',
      '#v462',
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('link', { name: 'Issues fixed' }),
      ).not.toBeInTheDocument();
    });
  });

  it('places the client API version dropdown after the platform badge in the title row', async () => {
    renderWithRouter(
      <DocsContent
        locale="zh-CN"
        title="API 概览"
        titlePlatforms={['android']}
        titleVersionSwitcher={{
          currentId: 'current',
          versions: [{ id: 'current', label: 'v2.11.0', href: '/overview' }],
        }}
        toc={[]}
      />,
    );
    const title = await screen.findByRole('heading', { name: 'API 概览' });
    const platforms = screen.getByRole('list', { name: '适用平台' });
    const button = screen.getByRole('button', { name: '选择文档版本' });
    expect(title.nextElementSibling).toBe(platforms);
    expect(platforms.nextElementSibling).toBe(button);
    expect(button).toHaveTextContent('v2.11.0');
  });

  it('renders scope tabs in the content header when the sidebar header requests tabs presentation', async () => {
    renderWithRouter(
      <DocsContent
        contentPath="en/realtime-media/rtc/quick-start/android/integrate-with-ai-tools.md"
        description="Prototype page."
        sidebarHeader={{
          backHref: '/en/realtime-media/rtc',
          backLabel: 'Voice & Video',
          title: 'Quick Start',
          versionSwitcher: {
            currentId: 'android',
            presentation: 'tabs',
            versions: [
              {
                href: '/en/realtime-media/rtc/quick-start/android/integrate-with-ai-tools',
                id: 'android',
                label: 'Android',
              },
              {
                href: '/en/realtime-media/rtc/quick-start/ios/integrate-with-ai-tools',
                id: 'ios',
                label: 'iOS',
              },
            ],
          },
        }}
        markdownUrl="/en/realtime-media/rtc/android/quick-start/integrate-with-ai-tools.md"
        slug="integrate-with-ai-tools"
        title="Integrate with AI tools"
        toc={[]}
      />,
    );

    const androidTab = await screen.findByRole('tab', { name: 'Android' });
    const copyMenuButton = await screen.findByRole('button', {
      name: 'Copy Page more actions',
    });

    expect(androidTab).toHaveAttribute(
      'href',
      '/en/realtime-media/rtc/quick-start/android/integrate-with-ai-tools',
    );
    expect(screen.getByRole('tab', { name: 'iOS' })).toHaveAttribute(
      'href',
      '/en/realtime-media/rtc/quick-start/ios/integrate-with-ai-tools',
    );
    expect(
      copyMenuButton.compareDocumentPosition(androidTab) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('renders page-level platform tabs in the content header before MDX body content', async () => {
    renderWithRouter(
      <DocsContent
        body={{
          contentPath: 'en/realtime-media/voice/quickstart.mdx',
          kind: 'mdx',
          platformTabs: {
            canonicalPlatform: 'web',
            defaultPlatform: 'android',
            initialPlatform: 'android',
            platforms: '["web","android"]',
          },
        }}
        description="Build a voice calling app."
        slug="quickstart"
        title="Quickstart"
        toc={[]}
      />,
    );

    const title = await screen.findByRole('heading', { name: 'Quickstart' });
    const tabs = await screen.findByTestId('platform-header-tabs');
    const body = await screen.findByTestId('docs-content-body');

    expect(tabs).toHaveTextContent('["web","android"]');
    expect(tabs).toHaveAttribute('data-default-platform', 'android');
    expect(tabs).toHaveAttribute('data-initial-platform', 'android');
    expect(
      title.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      tabs.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('hides page-level platform tabs when the page opts out of platform labels', async () => {
    renderWithRouter(
      <DocsContent
        body={{
          contentPath: 'en/realtime-media/voice/quickstart.mdx',
          hidePlatformTabs: true,
          kind: 'mdx',
          platformTabs: {
            canonicalPlatform: 'web',
            initialPlatform: 'android',
            platforms: '["web","android"]',
          },
        }}
        description="Build a voice calling app."
        slug="quickstart"
        title="Quickstart"
        toc={[]}
      />,
    );

    await screen.findByRole('heading', { name: 'Quickstart' });
    await screen.findByTestId('docs-content-body');

    expect(
      screen.queryByTestId('platform-header-tabs'),
    ).not.toBeInTheDocument();
  });

  it('shows a return path on a docs page reached from a docs body link', async () => {
    const source = renderWithRouter(
      <DocsContent
        contentPath="en/introduction/source-with-docs-link.mdx"
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
      '/en/introduction/about-agora',
    );

    fireEvent.click(
      await screen.findByRole('link', {
        name: 'Open recipes from article',
      }),
    );
    source.unmount();

    renderWithRouter(
      <DocsContent
        contentPath="en/api-reference/recipes/index.mdx"
        slug="recipes"
        title="Recipes"
        toc={[]}
      />,
      '/en/api-reference/recipes',
    );

    const returnLink = await screen.findByRole('link', {
      name: 'Back to About Agora',
    });

    expect(returnLink).toHaveAttribute('href', '/en/introduction/about-agora');
    expect(
      await screen.findByRole('heading', { name: 'Recipes' }),
    ).toBeInTheDocument();
  });

  it('shows a return path on an OpenAPI page reached from a docs body link', async () => {
    const source = renderWithRouter(
      <DocsContent
        contentPath="en/introduction/source-with-openapi-link.mdx"
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
      '/en/introduction/about-agora',
    );

    fireEvent.click(
      await screen.findByRole('link', {
        name: 'Open RTC API from article',
      }),
    );
    source.unmount();

    renderWithRouter(
      <DocsContent
        body={{
          kind: 'openapi',
          pageProps: {
            operations: [
              {
                method: 'post',
                path: '/v1/rtc/channel',
              },
            ],
            payload: {
              bundled: {
                info: {
                  title: 'RTC REST API',
                },
                openapi: '3.2.0',
                paths: {},
              },
            },
          },
        }}
        slug="rtc"
        title="RTC REST API"
        toc={[]}
      />,
      '/en/api-reference/rtc',
    );

    expect(
      await screen.findByTestId('fumadocs-openapi-content'),
    ).toHaveTextContent('/v1/rtc/channel');
    expect(
      await screen.findByRole('link', { name: 'Back to About Agora' }),
    ).toHaveAttribute('href', '/en/introduction/about-agora');
  });

  it('does not render a stored return path when the source href is not an internal docs path', async () => {
    window.sessionStorage.setItem(
      'docs-portal:article-return:v1',
      JSON.stringify({
        createdAt: Date.now(),
        source: {
          href: 'javascript:alert(1)',
          title: 'Unsafe source',
        },
        targetPage: '/en/api-reference/recipes',
      }),
    );

    renderWithRouter(
      <DocsContent
        contentPath="en/api-reference/recipes/index.mdx"
        slug="recipes"
        title="Recipes"
        toc={[]}
      />,
      '/en/api-reference/recipes',
    );

    expect(
      await screen.findByRole('heading', { name: 'Recipes' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Back to Unsafe source' }),
    ).not.toBeInTheDocument();
  });

  it('does not show a return path after clicking a header breadcrumb link', async () => {
    const source = renderWithRouter(
      <DocsContent
        breadcrumb={[
          {
            title: 'API Reference',
            url: '/en/api-reference/recipes',
          },
          {
            title: 'About Agora',
            url: '/en/introduction/about-agora',
          },
        ]}
        contentPath="en/introduction/source-with-docs-link.mdx"
        slug="about-agora"
        title="About Agora"
        toc={[]}
      />,
      '/en/introduction/about-agora',
    );

    fireEvent.click(
      within(await screen.findByLabelText('Breadcrumb')).getByRole('link', {
        name: 'API Reference',
      }),
    );
    source.unmount();

    renderWithRouter(
      <DocsContent
        contentPath="en/api-reference/recipes/index.mdx"
        slug="recipes"
        title="Recipes"
        toc={[]}
      />,
      '/en/api-reference/recipes',
    );

    expect(
      await screen.findByRole('heading', { name: 'Recipes' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Back to About Agora' }),
    ).not.toBeInTheDocument();
  });

  it('renders copy page menu actions as a compact ordered list', async () => {
    renderWithRouter(
      <DocsCopyMenu
        locale="en"
        markdownUrl="/en/introduction/about-agora.md"
        slug="introduction/about-agora"
        title="About Agora"
      />,
    );

    fireEvent.pointerDown(
      await screen.findByRole('button', { name: 'Copy Page more actions' }),
      { button: 0 },
    );

    expect(await screen.findByRole('menu')).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('menuitem')
        .map((item) => item.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      'Download Page',
      'View Markdown',
      'Open in ChatGPT',
      'Open in Claude',
    ]);

    expect(
      screen.queryByRole('menuitem', { name: 'Copy Page' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Download Page' }),
    ).toHaveAttribute('href', '/en/introduction/about-agora.md');
    expect(
      screen.getByRole('menuitem', { name: 'Download Page' }),
    ).toHaveAttribute('download', 'introduction-about-agora.md');
    expect(
      screen.getByRole('menuitem', { name: 'View Markdown' }),
    ).toHaveAttribute('href', '/en/introduction/about-agora.md');
    expect(
      screen.getByRole('menuitem', { name: 'Open in ChatGPT' }),
    ).toHaveAttribute(
      'href',
      expect.stringContaining('https://chatgpt.com/?q='),
    );
    expect(
      screen.getByRole('menuitem', { name: 'Open in Claude' }),
    ).toHaveAttribute(
      'href',
      expect.stringContaining('https://claude.ai/new?q='),
    );
    expect(screen.queryByText('AI tools')).not.toBeInTheDocument();
    expect(screen.queryByText('MCP')).not.toBeInTheDocument();
    expect(screen.queryByText('Other')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Connect to Cursor' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Connect to VS Code' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Copy MCP config' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Copy MCP command' }),
    ).not.toBeInTheDocument();
  });

  it('does not lock page scrolling when opening the copy page menu', async () => {
    renderWithRouter(
      <DocsCopyMenu
        locale="en"
        markdownUrl="/en/introduction/about-agora.md"
        slug="introduction/about-agora"
        title="About Agora"
      />,
    );

    fireEvent.pointerDown(
      await screen.findByRole('button', { name: 'Copy Page more actions' }),
      { button: 0 },
    );

    expect(await screen.findByRole('menu')).toBeInTheDocument();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
  });

  it('closes the copy page menu when the page scrolls', async () => {
    renderWithRouter(
      <DocsCopyMenu
        locale="en"
        markdownUrl="/en/introduction/about-agora.md"
        slug="introduction/about-agora"
        title="About Agora"
      />,
    );

    fireEvent.pointerDown(
      await screen.findByRole('button', { name: 'Copy Page more actions' }),
      { button: 0 },
    );

    expect(await screen.findByRole('menu')).toBeInTheDocument();

    fireEvent.scroll(window);

    await waitFor(() => {
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
  });

  it('copies the markdown content from the primary copy button', async () => {
    const markdown =
      '# About Agora\n\nAgora is a real-time engagement platform.';

    fetchMock.mockResolvedValueOnce({
      ok: true,
      text: vi.fn().mockResolvedValue(markdown),
    });
    clipboardWriteText.mockReset();
    clipboardWriteText.mockResolvedValue(undefined);

    renderWithRouter(
      <DocsCopyMenu
        locale="en"
        markdownUrl="/en/introduction/about-agora.md"
        slug="introduction/about-agora"
        title="About Agora"
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Copy Page' }));

    await waitFor(() => {
      expect(clipboardWriteText).toHaveBeenCalledWith(markdown);
    });
    expect(fetchMock).toHaveBeenCalledWith('/en/introduction/about-agora.md', {
      credentials: 'same-origin',
    });
  });

  it('does not mark the page copied when markdown content cannot be fetched', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      text: vi.fn().mockResolvedValue('<h1>Not Found</h1>'),
    });
    clipboardWriteText.mockReset();
    clipboardWriteText.mockResolvedValue(undefined);

    renderWithRouter(
      <DocsCopyMenu
        locale="en"
        markdownUrl="/en/introduction/about-agora.md"
        slug="introduction/about-agora"
        title="About Agora"
      />,
    );

    const copyButton = await screen.findByRole('button', { name: 'Copy Page' });
    fireEvent.click(copyButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/en/introduction/about-agora.md',
        {
          credentials: 'same-origin',
        },
      );
    });
    expect(clipboardWriteText).not.toHaveBeenCalled();
    expect(copyButton).not.toHaveAttribute('data-copied');
  });

  it('uses a more visible success state after copying the page link', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      text: vi.fn().mockResolvedValue('# About Agora'),
    });
    clipboardWriteText.mockReset();
    clipboardWriteText.mockResolvedValue(undefined);

    renderWithRouter(
      <DocsCopyMenu
        locale="en"
        markdownUrl="/en/introduction/about-agora.md"
        slug="introduction/about-agora"
        title="About Agora"
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Copy Page' }));

    const copyButton = await screen.findByRole('button', { name: 'Copy Page' });

    await waitFor(() => {
      expect(copyButton).toHaveAttribute('data-copied', 'true');
    });
    expect(
      within(copyButton).getByText('Copied', {
        selector: 'span:not([aria-hidden])',
      }),
    ).toBeVisible();
    expect(copyButton).toHaveAttribute('aria-live', 'polite');
    expect(copyButton).toHaveClass('bg-emerald-500/12');
    expect(copyButton).toHaveClass('ring-emerald-500/35');
  });
});

describe('DocsTableOfContents', () => {
  it('does not highlight a closed accordion heading', async () => {
    render(
      <AppProviders>
        <div data-testid="docs-main-desktop-scroll">
          <div className="prose">
            <div data-state="closed">
              <h3 data-accordion-value="v2022" id="v2022">
                2022
              </h3>
            </div>
            <div data-state="open">
              <h3 data-accordion-value="v2025" id="v2025">
                2025
              </h3>
            </div>
          </div>
        </div>
        <DocsTableOfContents
          toc={[
            { depth: 3, title: '2022', url: '#v2022' },
            { depth: 3, title: '2025', url: '#v2025' },
          ]}
        />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: '2025' })).toHaveAttribute(
        'aria-current',
        'location',
      );
    });

    expect(screen.getByRole('link', { name: '2022' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('highlights the open accordion heading reached by scrolling', async () => {
    render(
      <AppProviders>
        <div
          data-testid="docs-main-desktop-scroll"
          style={{ height: 400, overflow: 'auto' }}
        >
          <div data-state="open">
            <h3 data-accordion-value="v4-5-0" id="v4-5-0">
              v4.5.0
            </h3>
          </div>
          <div data-state="open">
            <h3 data-accordion-value="v4-4-0" id="v4-4-0">
              v4.4.0
            </h3>
          </div>
        </div>
        <DocsTableOfContents
          toc={[
            { depth: 3, title: 'v4.5.0', url: '#v4-5-0' },
            { depth: 3, title: 'v4.4.0', url: '#v4-4-0' },
          ]}
        />
      </AppProviders>,
    );

    const scrollContainer = screen.getByTestId('docs-main-desktop-scroll');
    const latestHeading = document.getElementById('v4-5-0');
    const olderHeading = document.getElementById('v4-4-0');

    expect(latestHeading).toBeInstanceOf(HTMLElement);
    expect(olderHeading).toBeInstanceOf(HTMLElement);
    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
      bottom: 500,
      height: 400,
      left: 0,
      right: 800,
      top: 100,
      width: 800,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    vi.spyOn(
      latestHeading as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue({
      bottom: 80,
      height: 28,
      left: 0,
      right: 800,
      top: 50,
      width: 800,
      x: 0,
      y: 50,
      toJSON: () => ({}),
    });
    vi.spyOn(
      olderHeading as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue({
      bottom: 180,
      height: 28,
      left: 0,
      right: 800,
      top: 150,
      width: 800,
      x: 0,
      y: 150,
      toJSON: () => ({}),
    });

    fireEvent.scroll(scrollContainer);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'v4.4.0' })).toHaveAttribute(
        'aria-current',
        'location',
      );
    });
    expect(screen.getByRole('link', { name: 'v4.5.0' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('scrolls the desktop content container and marks the clicked item active', async () => {
    render(
      <AppProviders>
        <div
          data-testid="docs-main-desktop-scroll"
          style={{ height: 200, overflow: 'auto' }}
        >
          <h2 id="target-heading">Target heading</h2>
        </div>
        <DocsTableOfContents
          toc={[{ depth: 2, title: 'Target heading', url: '#target-heading' }]}
        />
      </AppProviders>,
    );

    const scrollContainer = screen.getByTestId('docs-main-desktop-scroll');
    const heading = document.getElementById('target-heading');
    const scrollTo = vi.fn();

    expect(heading).toBeInstanceOf(HTMLElement);
    Object.defineProperty(scrollContainer, 'scrollTop', {
      configurable: true,
      value: 10,
      writable: true,
    });
    Object.defineProperty(scrollContainer, 'scrollTo', {
      configurable: true,
      value: scrollTo,
    });
    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
      bottom: 300,
      height: 200,
      left: 0,
      right: 800,
      top: 100,
      width: 800,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    vi.spyOn(heading as HTMLElement, 'getBoundingClientRect').mockReturnValue({
      bottom: 260,
      height: 28,
      left: 0,
      right: 800,
      top: 240,
      width: 800,
      x: 0,
      y: 240,
      toJSON: () => ({}),
    });

    const link = screen.getByRole('link', { name: 'Target heading' });

    fireEvent.click(link);

    expect(scrollTo).toHaveBeenCalledWith({ behavior: 'auto', top: 126 });
    expect(link).toHaveAttribute('aria-current', 'location');
  });

  it('renders the mobile table of contents as a collapsed disclosure by default', async () => {
    render(
      <AppProviders>
        <div
          data-testid="docs-main-desktop-scroll"
          style={{ height: 200, overflow: 'auto' }}
        >
          <h2 id="overview">Overview</h2>
          <h3 id="details">Details</h3>
        </div>
        <DocsTableOfContents
          sourceLinks={{
            editUrl:
              'https://github.com/AgoraIO/docs-portal/edit/main/content/docs/en/introduction/about-agora.md',
            viewUrl:
              'https://github.com/AgoraIO/docs-portal/blob/main/content/docs/en/introduction/about-agora.md',
          }}
          toc={[
            { depth: 2, title: 'Overview', url: '#overview' },
            { depth: 3, title: 'Details', url: '#details' },
          ]}
          variant="mobile"
        />
      </AppProviders>,
    );

    const toggle = await screen.findByRole('button', {
      name: 'On this page',
    });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Overview' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Edit this page' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'View on GitHub' })).toBeNull();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'href',
      '#overview',
    );
    expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute(
      'href',
      '#details',
    );
    expect(
      screen.getByRole('link', { name: 'Edit this page' }),
    ).toHaveAttribute(
      'href',
      'https://github.com/AgoraIO/docs-portal/edit/main/content/docs/en/introduction/about-agora.md',
    );
    expect(
      screen.getByRole('link', { name: 'View on GitHub' }),
    ).toHaveAttribute(
      'href',
      'https://github.com/AgoraIO/docs-portal/blob/main/content/docs/en/introduction/about-agora.md',
    );
  });

  it('uses localized docs source links for the table of contents actions', async () => {
    render(
      <AppProviders>
        <div
          data-testid="docs-main-desktop-scroll"
          style={{ height: 200, overflow: 'auto' }}
        >
          <h2 id="overview">概览</h2>
        </div>
        <DocsTableOfContents
          locale="zh-CN"
          sourceLinks={{
            editUrl:
              'https://github.com/AgoraIO/docs-portal/edit/main/content/docs/zh-CN/introduction/about-agora.md',
            viewUrl:
              'https://github.com/AgoraIO/docs-portal/blob/main/content/docs/zh-CN/introduction/about-agora.md',
          }}
          toc={[{ depth: 2, title: '概览', url: '#overview' }]}
          variant="mobile"
        />
      </AppProviders>,
    );

    fireEvent.click(await screen.findByRole('button', { name: '本页目录' }));

    expect(screen.getByRole('link', { name: '编辑此页' })).toHaveAttribute(
      'href',
      'https://github.com/AgoraIO/docs-portal/edit/main/content/docs/zh-CN/introduction/about-agora.md',
    );
    expect(
      screen.getByRole('link', { name: '在 GitHub 查看' }),
    ).toHaveAttribute(
      'href',
      'https://github.com/AgoraIO/docs-portal/blob/main/content/docs/zh-CN/introduction/about-agora.md',
    );
  });

  it.each(['mobile', 'menu'] as const)(
    'keeps %s heading links interactive and collapses after a selection',
    async (variant) => {
      render(
        <AppProviders>
          <div
            data-testid="docs-main-desktop-scroll"
            style={{ height: 200, overflow: 'auto' }}
          >
            <h2 id="target-heading">Target heading</h2>
          </div>
          <DocsTableOfContents
            toc={[
              { depth: 2, title: 'Target heading', url: '#target-heading' },
            ]}
            variant={variant}
          />
        </AppProviders>,
      );

      const scrollContainer = screen.getByTestId('docs-main-desktop-scroll');
      const heading = document.getElementById('target-heading');
      const scrollTo = vi.fn();

      expect(heading).toBeInstanceOf(HTMLElement);
      Object.defineProperty(scrollContainer, 'scrollTop', {
        configurable: true,
        value: 10,
        writable: true,
      });
      Object.defineProperty(scrollContainer, 'scrollTo', {
        configurable: true,
        value: scrollTo,
      });
      vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
        bottom: 300,
        height: 200,
        left: 0,
        right: 800,
        top: 100,
        width: 800,
        x: 0,
        y: 100,
        toJSON: () => ({}),
      });
      vi.spyOn(heading as HTMLElement, 'getBoundingClientRect').mockReturnValue(
        {
          bottom: 260,
          height: 28,
          left: 0,
          right: 800,
          top: 240,
          width: 800,
          x: 0,
          y: 240,
          toJSON: () => ({}),
        },
      );

      const toggle = await screen.findByRole('button', {
        name: 'On this page',
      });

      fireEvent.click(toggle);
      fireEvent.click(
        await screen.findByRole('link', { name: 'Target heading' }),
      );

      expect(scrollTo).toHaveBeenCalledWith({ behavior: 'auto', top: 126 });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await waitFor(() =>
        expect(
          screen.queryByRole('link', { name: 'Target heading' }),
        ).toBeNull(),
      );
    },
  );

  it('closes a compact menu when its fixed desktop rail becomes available', async () => {
    let desktop = false;
    const query = new EventTarget() as MediaQueryList;
    Object.defineProperty(query, 'matches', { get: () => desktop });
    const original = window.matchMedia.bind(window);
    const spy = vi
      .spyOn(window, 'matchMedia')
      .mockImplementation((value) =>
        value === '(min-width: 87.5rem)' ? query : original(value),
      );
    try {
      render(
        <AppProviders>
          <DocsTableOfContents
            variant="menu"
            toc={[
              { depth: 2, title: 'Target heading', url: '#target-heading' },
            ]}
          />
        </AppProviders>,
      );
      const toggle = await screen.findByRole('button', {
        name: 'On this page',
      });
      fireEvent.click(toggle);
      expect(
        await screen.findByRole('link', { name: 'Target heading' }),
      ).toBeInTheDocument();
      act(() => {
        desktop = true;
        query.dispatchEvent(new Event('change'));
      });
      await waitFor(() =>
        expect(
          screen.queryByRole('link', { name: 'Target heading' }),
        ).toBeNull(),
      );
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
    } finally {
      spy.mockRestore();
    }
  });

  it('updates the active item from the desktop container scroll position', async () => {
    render(
      <AppProviders>
        <div
          data-testid="docs-main-desktop-scroll"
          style={{ height: 400, overflow: 'auto' }}
        >
          <h2 id="first-heading">First heading</h2>
          <h2 id="second-heading">Second heading</h2>
        </div>
        <DocsTableOfContents
          toc={[
            { depth: 2, title: 'First heading', url: '#first-heading' },
            { depth: 2, title: 'Second heading', url: '#second-heading' },
          ]}
        />
      </AppProviders>,
    );

    const scrollContainer = screen.getByTestId('docs-main-desktop-scroll');
    const firstHeading = document.getElementById('first-heading');
    const secondHeading = document.getElementById('second-heading');

    expect(firstHeading).toBeInstanceOf(HTMLElement);
    expect(secondHeading).toBeInstanceOf(HTMLElement);
    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
      bottom: 500,
      height: 400,
      left: 0,
      right: 800,
      top: 100,
      width: 800,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    vi.spyOn(
      firstHeading as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue({
      bottom: 80,
      height: 28,
      left: 0,
      right: 800,
      top: 50,
      width: 800,
      x: 0,
      y: 50,
      toJSON: () => ({}),
    });
    vi.spyOn(
      secondHeading as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue({
      bottom: 180,
      height: 28,
      left: 0,
      right: 800,
      top: 150,
      width: 800,
      x: 0,
      y: 150,
      toJSON: () => ({}),
    });

    fireEvent.scroll(scrollContainer);

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: 'Second heading' }),
      ).toHaveAttribute('aria-current', 'location');
    });
    expect(
      screen.getByRole('link', { name: 'Second heading' }),
    ).toHaveAttribute('data-primary', 'true');
  });

  it('keeps the active rail item visible inside long table of contents lists', async () => {
    const longToc = Array.from({ length: 24 }, (_, index) => ({
      depth: index % 4 === 0 ? 3 : 2,
      title: `Heading ${index + 1}`,
      url: `#heading-${index + 1}`,
    }));

    render(
      <AppProviders>
        <div
          data-testid="docs-main-desktop-scroll"
          style={{ height: 400, overflow: 'auto' }}
        >
          {longToc.map((item) => (
            <h2 id={item.url.slice(1)} key={item.url}>
              {item.title}
            </h2>
          ))}
        </div>
        <div style={{ height: 240, overflow: 'auto' }}>
          <DocsTableOfContents toc={longToc} />
        </div>
      </AppProviders>,
    );

    const scrollContainer = screen.getByTestId('docs-main-desktop-scroll');
    const scrollIntoView = vi.fn();
    const activeHeading = document.getElementById('heading-24');
    const activeLink = screen.getByRole('link', { name: 'Heading 24' });

    expect(activeHeading).toBeInstanceOf(HTMLElement);
    expect(screen.getAllByRole('link')).toHaveLength(24);
    Object.defineProperty(activeLink, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
      bottom: 500,
      height: 400,
      left: 0,
      right: 800,
      top: 100,
      width: 800,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });

    for (const item of longToc) {
      const heading = document.getElementById(item.url.slice(1));
      expect(heading).toBeInstanceOf(HTMLElement);
      vi.spyOn(heading as HTMLElement, 'getBoundingClientRect').mockReturnValue(
        {
          bottom: item.url === '#heading-24' ? 180 : 80,
          height: 28,
          left: 0,
          right: 800,
          top: item.url === '#heading-24' ? 150 : 50,
          width: 800,
          x: 0,
          y: item.url === '#heading-24' ? 150 : 50,
          toJSON: () => ({}),
        },
      );
    }

    fireEvent.scroll(scrollContainer);

    await waitFor(() => {
      expect(activeLink).toHaveAttribute('aria-current', 'location');
      expect(scrollIntoView).toHaveBeenCalledWith({
        block: 'nearest',
        inline: 'nearest',
      });
    });

    scrollIntoView.mockClear();
    fireEvent.resize(window);

    await waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalledWith({
        block: 'nearest',
        inline: 'nearest',
      });
    });
  });

  it('marks every visible content section while keeping one primary aria-current item', async () => {
    render(
      <AppProviders>
        <div
          data-testid="docs-main-desktop-scroll"
          style={{ height: 400, overflow: 'auto' }}
        >
          <div className="prose" data-testid="article-body">
            <h2 id="first-heading">First heading</h2>
            <p>First content</p>
            <h2 id="second-heading">Second heading</h2>
            <p>Second content</p>
            <h2 id="third-heading">Third heading</h2>
          </div>
        </div>
        <DocsTableOfContents
          toc={[
            { depth: 2, title: 'First heading', url: '#first-heading' },
            { depth: 2, title: 'Second heading', url: '#second-heading' },
            { depth: 2, title: 'Third heading', url: '#third-heading' },
          ]}
        />
      </AppProviders>,
    );

    const scrollContainer = screen.getByTestId('docs-main-desktop-scroll');
    const article = screen.getByTestId('article-body');
    const firstHeading = document.getElementById('first-heading');
    const secondHeading = document.getElementById('second-heading');
    const thirdHeading = document.getElementById('third-heading');

    expect(firstHeading).toBeInstanceOf(HTMLElement);
    expect(secondHeading).toBeInstanceOf(HTMLElement);
    expect(thirdHeading).toBeInstanceOf(HTMLElement);

    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
      bottom: 500,
      height: 400,
      left: 0,
      right: 800,
      top: 100,
      width: 800,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    vi.spyOn(article, 'getBoundingClientRect').mockReturnValue({
      bottom: 900,
      height: 800,
      left: 0,
      right: 800,
      top: 100,
      width: 800,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    vi.spyOn(
      firstHeading as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue({
      bottom: 80,
      height: 28,
      left: 0,
      right: 800,
      top: 50,
      width: 800,
      x: 0,
      y: 50,
      toJSON: () => ({}),
    });
    vi.spyOn(
      secondHeading as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue({
      bottom: 180,
      height: 28,
      left: 0,
      right: 800,
      top: 150,
      width: 800,
      x: 0,
      y: 150,
      toJSON: () => ({}),
    });
    vi.spyOn(
      thirdHeading as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue({
      bottom: 620,
      height: 28,
      left: 0,
      right: 800,
      top: 590,
      width: 800,
      x: 0,
      y: 590,
      toJSON: () => ({}),
    });

    fireEvent.scroll(scrollContainer);

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: 'First heading' }),
      ).toHaveAttribute('data-visible', 'true');
      expect(
        screen.getByRole('link', { name: 'Second heading' }),
      ).toHaveAttribute('data-visible', 'true');
    });
    expect(
      screen.getByRole('link', { name: 'Second heading' }),
    ).toHaveAttribute('aria-current', 'location');
    expect(
      screen.getByRole('link', { name: 'First heading' }),
    ).not.toHaveAttribute('aria-current');
    expect(
      screen.getByRole('link', { name: 'First heading' }),
    ).not.toHaveAttribute('data-primary', 'true');
    expect(
      screen.getByRole('link', { name: 'Third heading' }),
    ).not.toHaveAttribute('data-visible', 'true');
  });

  it.each(['semantic', 'css'] as const)(
    'ignores %s hidden duplicate headings when tracking visible sections',
    async (mode) => {
      render(
        <AppProviders>
          <div
            aria-hidden={mode === 'semantic' ? true : undefined}
            style={mode === 'css' ? { display: 'none' } : undefined}
          >
            <h2 id="first-heading">First heading</h2>
            <h2 id="second-heading">Second heading</h2>
          </div>
          <div
            data-testid="docs-main-desktop-scroll"
            style={{ height: 400, overflow: 'auto' }}
          >
            <div className="prose" data-testid="article-body">
              <h2 id="first-heading">First heading</h2>
              <h2 id="second-heading">Second heading</h2>
            </div>
          </div>
          <DocsTableOfContents
            toc={[
              { depth: 2, title: 'First heading', url: '#first-heading' },
              { depth: 2, title: 'Second heading', url: '#second-heading' },
            ]}
          />
        </AppProviders>,
      );

      const scrollContainer = screen.getByTestId('docs-main-desktop-scroll');
      const article = screen.getByTestId('article-body');
      const firstHeadingCandidates =
        document.querySelectorAll<HTMLElement>('#first-heading');
      const secondHeadingCandidates =
        document.querySelectorAll<HTMLElement>('#second-heading');
      const [hiddenFirstHeading, visibleFirstHeading] = firstHeadingCandidates;
      const [hiddenSecondHeading, visibleSecondHeading] =
        secondHeadingCandidates;

      vi.spyOn(hiddenFirstHeading, 'getClientRects').mockReturnValue({
        length: 0,
      } as DOMRectList);
      vi.spyOn(hiddenSecondHeading, 'getClientRects').mockReturnValue({
        length: 0,
      } as DOMRectList);
      vi.spyOn(visibleFirstHeading, 'getClientRects').mockReturnValue({
        length: 1,
      } as DOMRectList);
      vi.spyOn(visibleSecondHeading, 'getClientRects').mockReturnValue({
        length: 1,
      } as DOMRectList);
      vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
        bottom: 500,
        height: 400,
        left: 0,
        right: 800,
        top: 100,
        width: 800,
        x: 0,
        y: 100,
        toJSON: () => ({}),
      });
      vi.spyOn(article, 'getBoundingClientRect').mockReturnValue({
        bottom: 600,
        height: 500,
        left: 0,
        right: 800,
        top: 100,
        width: 800,
        x: 0,
        y: 100,
        toJSON: () => ({}),
      });
      vi.spyOn(hiddenFirstHeading, 'getBoundingClientRect').mockReturnValue({
        bottom: 0,
        height: 0,
        left: 0,
        right: 0,
        top: 0,
        width: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });
      vi.spyOn(hiddenSecondHeading, 'getBoundingClientRect').mockReturnValue({
        bottom: 0,
        height: 0,
        left: 0,
        right: 0,
        top: 0,
        width: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });
      vi.spyOn(visibleFirstHeading, 'getBoundingClientRect').mockReturnValue({
        bottom: 140,
        height: 28,
        left: 0,
        right: 800,
        top: 112,
        width: 800,
        x: 0,
        y: 112,
        toJSON: () => ({}),
      });
      vi.spyOn(visibleSecondHeading, 'getBoundingClientRect').mockReturnValue({
        bottom: 320,
        height: 28,
        left: 0,
        right: 800,
        top: 292,
        width: 800,
        x: 0,
        y: 292,
        toJSON: () => ({}),
      });

      fireEvent.scroll(scrollContainer);

      await waitFor(() => {
        expect(
          screen.getByRole('link', { name: 'First heading' }),
        ).toHaveAttribute('data-visible', 'true');
        expect(
          screen.getByRole('link', { name: 'Second heading' }),
        ).toHaveAttribute('data-visible', 'true');
      });
    },
  );
});

describe('DocsMainColumn', () => {
  it.each(['en', 'zh-CN'] as const)(
    'keeps the %s page footer on the same responsive canvas as its article',
    async (locale) => {
      renderWithRouter(
        <DocsMainColumn
          locale={locale}
          next={{
            title: 'Next Page',
            url: `/${locale}/introduction/next-page`,
          }}
        >
          <DocsContent locale={locale} title="Overview" toc={[]} />
        </DocsMainColumn>,
        `/${locale}/introduction/overview`,
      );

      const mainColumn = await screen.findByTestId('docs-main-column');
      const article = within(mainColumn).getByRole('article');
      const footer = within(mainColumn).getByTestId('docs-page-footer');
      const canvasWidth =
        Array.from(article.classList).find((name) =>
          name.startsWith('max-w-'),
        ) ?? '';

      expect(canvasWidth).toBe('max-w-[var(--docs-content-max)]');
      expect(article).toHaveClass('mx-auto');
      expect(footer).toHaveClass(canvasWidth, 'mx-auto', 'w-full');
      expect(within(footer).getByTestId('docs-feedback')).toBeInTheDocument();
      expect(within(footer).getByTestId('docs-pager')).toBeInTheDocument();
    },
  );

  it('keeps desktop content in normal page flow instead of a nested scroll viewport', async () => {
    renderWithRouter(
      <DocsMainColumn>
        <article>Body</article>
      </DocsMainColumn>,
    );

    const mainColumn = await screen.findByTestId('docs-main-column');
    const desktopContent = screen.getByTestId('docs-main-desktop-scroll');

    expect(mainColumn).toHaveClass('min-w-0', 'bg-background');
    expect(mainColumn).not.toHaveClass('h-full', 'min-h-0', 'overflow-hidden');
    expect(desktopContent).not.toHaveClass('hidden', 'lg:block');
    expect(desktopContent).not.toHaveClass(
      'docs-scrollbar',
      'h-full',
      'min-h-0',
      'overflow-y-auto',
    );
  });

  it('renders reference-style pager cards in the footer', async () => {
    renderWithRouter(
      <DocsMainColumn
        next={{ title: 'Next Page', url: '/en/introduction/next-page' }}
        previous={{
          title: 'Previous Page',
          url: '/en/introduction/previous-page',
        }}
      >
        <article>Body</article>
      </DocsMainColumn>,
    );

    const desktopScroll = await screen.findByTestId('docs-main-desktop-scroll');
    const footer = within(desktopScroll).getByTestId('docs-page-footer');
    expect(
      within(footer).getByRole('link', { name: /Previous Previous Page/i }),
    ).toHaveAttribute('href', '/en/introduction/previous-page');
    expect(
      within(footer).getByRole('link', { name: /Next Next Page/i }),
    ).toHaveAttribute('href', '/en/introduction/next-page');
  });

  it('does not reserve an empty pager column when only one page link exists', async () => {
    renderWithRouter(
      <DocsMainColumn
        next={{ title: 'Next Page', url: '/en/introduction/next-page' }}
      >
        <article>Body</article>
      </DocsMainColumn>,
    );

    const desktopScroll = await screen.findByTestId('docs-main-desktop-scroll');
    const footer = within(desktopScroll).getByTestId('docs-page-footer');
    const pager = within(footer).getByTestId('docs-pager');

    expect(
      within(pager).getByRole('link', { name: /Next Next Page/i }),
    ).toHaveAttribute('href', '/en/introduction/next-page');
    expect(
      within(pager).queryByRole('link', { name: /Previous/i }),
    ).not.toBeInTheDocument();
    expect(pager).toHaveClass('grid-cols-1');
    expect(pager).not.toHaveClass('sm:grid-cols-2');
    expect(pager.children).toHaveLength(1);
  });

  it('widens footer content in openapi layout', async () => {
    renderWithRouter(
      <DocsMainColumn layoutMode="openapi">
        <article>Body</article>
      </DocsMainColumn>,
    );

    const desktopScroll = await screen.findByTestId('docs-main-desktop-scroll');
    const footer = within(desktopScroll).getByTestId('docs-page-footer');

    expect(footer).toHaveClass('max-w-none');
    expect(footer).not.toHaveClass('max-w-[var(--docs-content-max)]');
  });

  it('widens footer content when the main content fills the shell width', async () => {
    renderWithRouter(
      <DocsMainColumn contentFillsWidth>
        <article>Body</article>
      </DocsMainColumn>,
    );

    const desktopScroll = await screen.findByTestId('docs-main-desktop-scroll');
    const footer = within(desktopScroll).getByTestId('docs-page-footer');

    expect(footer).toHaveClass('max-w-none');
    expect(footer).not.toHaveClass('max-w-[var(--docs-content-max)]');
  });

  it('keeps footer controls stacked and non-overlapping in the mobile flow', async () => {
    renderWithRouter(
      <DocsMainColumn
        next={{ title: 'Next Page', url: '/en/introduction/next-page' }}
        previous={{
          title: 'Previous Page',
          url: '/en/introduction/previous-page',
        }}
      >
        <article>Body</article>
      </DocsMainColumn>,
    );

    const mobileFlow = await screen.findByTestId('docs-main-mobile-flow');
    const footer = within(mobileFlow).getByTestId('docs-page-footer');
    const pager = within(footer).getByTestId('docs-pager');
    const feedback = within(footer).getByTestId('docs-feedback');

    expect(feedback.firstElementChild).toHaveClass('flex-col', 'sm:flex-row');
    expect(pager).toHaveClass('grid-cols-1', 'sm:grid-cols-2');
  });

  it('keeps one canonical article and footer in the docs main column', async () => {
    renderWithRouter(
      <DocsMainColumn>
        <article>
          <h1 id="overview">Overview</h1>
          <h2 id="setup">Setup</h2>
        </article>
      </DocsMainColumn>,
    );

    const desktopScroll = await screen.findByTestId('docs-main-desktop-scroll');
    const mobileFlow = await screen.findByTestId('docs-main-mobile-flow');
    const pageFooter = within(desktopScroll).getByTestId('docs-page-footer');
    const siteFooter = within(mobileFlow).getByTestId('docs-site-footer');
    const ids = Array.from(document.querySelectorAll<HTMLElement>('[id]'))
      .map((element) => element.id)
      .filter(Boolean);

    expect(desktopScroll).toContainElement(mobileFlow);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
    expect(screen.getAllByTestId('docs-page-footer')).toHaveLength(1);
    expect(pageFooter).not.toContainElement(siteFooter);
  });

  it('marks the desktop scroll region for router-managed scroll restoration', async () => {
    renderWithRouter(
      <DocsMainColumn resetKey="/en/introduction/about-agora">
        <article>Body</article>
      </DocsMainColumn>,
    );

    const desktopScroll = await screen.findByTestId('docs-main-desktop-scroll');
    expect(desktopScroll).toHaveAttribute(
      'data-scroll-restoration-id',
      DOCS_MAIN_SCROLL_RESTORATION_ID,
    );
  });

  it('does not override router scroll restoration when the reset key changes', async () => {
    const { rerender } = renderWithRouter(
      <DocsMainColumn resetKey="/en/introduction/about-agora">
        <article>First page</article>
      </DocsMainColumn>,
    );

    const desktopScroll = await screen.findByTestId('docs-main-desktop-scroll');
    const windowScrollTo = vi.fn();
    Object.defineProperty(window, 'scrollTo', {
      configurable: true,
      value: windowScrollTo,
      writable: true,
    });

    desktopScroll.scrollTop = 180;

    rerender(
      <DocsMainColumn resetKey="/en/introduction/quick-start">
        <article>Second page</article>
      </DocsMainColumn>,
    );

    expect(desktopScroll.scrollTop).toBe(180);
    expect(windowScrollTo).not.toHaveBeenCalled();
  });
});

describe('DocsTocRail', () => {
  it('keeps feedback out of the sticky toc rail while bounding long toc scroll', async () => {
    renderWithRouter(
      <DocsTocRail
        locale="en"
        toc={[{ depth: 2, title: 'First heading', url: '#first-heading' }]}
      />,
    );

    expect(await screen.findByText('On this page')).toBeInTheDocument();
    expect(screen.queryByTestId('docs-feedback')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Yes' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send feedback' })).toBeNull();

    const tocRail = screen.getByTestId('docs-toc-rail');
    expect(tocRail).toHaveClass(
      'min-[87.5rem]:sticky',
      'min-[87.5rem]:top-[var(--docs-shell-header-offset)]',
      'min-[87.5rem]:h-[var(--docs-shell-body-height)]',
      'min-[87.5rem]:min-h-0',
    );
    expect(tocRail).not.toHaveClass('docs-scrollbar', 'overflow-y-auto');

    expect(screen.getByTestId('docs-toc-rail-scroll')).toHaveClass(
      'docs-scrollbar',
      'h-full',
      'min-h-0',
      'overflow-y-auto',
    );
  });
});

describe('DocsPageFeedback placement', () => {
  it('captures helpfulness feedback with a prominent reversible selection', async () => {
    renderWithRouter(
      <DocsMainColumn locale="en">
        <article>Body</article>
      </DocsMainColumn>,
      '/en/introduction/about-agora',
    );

    const mobileFlow = await screen.findByTestId('docs-main-mobile-flow');
    const feedback = within(mobileFlow).getByTestId('docs-feedback');
    const yesButton = within(feedback).getByRole('button', { name: 'Yes' });
    const noButton = within(feedback).getByRole('button', { name: 'No' });

    fireEvent.click(yesButton);

    expect(yesButton).toHaveAttribute('aria-pressed', 'true');
    expect(yesButton).toHaveAttribute('data-variant', 'default');
    expect(noButton).toHaveAttribute('data-variant', 'outline');
    expect(captureDocsPageFeedbackMock).toHaveBeenLastCalledWith({
      locale: 'en',
      value: 'yes',
    });

    fireEvent.click(noButton);

    expect(yesButton).toHaveAttribute('aria-pressed', 'false');
    expect(yesButton).toHaveAttribute('data-variant', 'outline');
    expect(noButton).toHaveAttribute('aria-pressed', 'true');
    expect(noButton).toHaveAttribute('data-variant', 'default');
    expect(captureDocsPageFeedbackMock).toHaveBeenLastCalledWith({
      locale: 'en',
      value: 'no',
    });
  });

  it('submits inline feedback before offering a prefilled issue link', async () => {
    window.history.replaceState(
      {},
      '',
      '/en/introduction/about-agora?platform=web#what-is',
    );

    renderWithRouter(
      <DocsMainColumn locale="en">
        <article>Body</article>
      </DocsMainColumn>,
    );

    const mobileFlow = await screen.findByTestId('docs-main-mobile-flow');
    const feedback = within(mobileFlow).getByTestId('docs-feedback');

    fireEvent.click(within(feedback).getByRole('button', { name: 'No' }));
    fireEvent.click(await screen.findByLabelText("Steps or code didn't work"));
    fireEvent.change(
      screen.getByPlaceholderText(
        "For example, which step was unclear or which code example didn't work.",
      ),
      {
        target: {
          value: 'The setup step is missing a required parameter.',
        },
      },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    const issueLink = await screen.findByRole('link', {
      name: 'Create a GitHub issue',
    });
    const href = issueLink.getAttribute('href') ?? '';
    const issueBody = new URL(href).searchParams.get('body') ?? '';

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(href).toContain('https://github.com/AgoraIO/docs-portal/issues/new');
    expect(issueBody).toContain(
      'Page: http://localhost:3000/en/introduction/about-agora',
    );
    expect(issueBody).not.toContain('?platform=web');
    expect(issueBody).toContain("Reasons: Steps or code didn't work");
    expect(issueBody).toContain(
      'The setup step is missing a required parameter.',
    );
  });

  it('shows helpfulness feedback in desktop and mobile page footers', async () => {
    renderWithRouter(
      <DocsMainColumn
        next={{ title: 'Next Page', url: '/en/introduction/next-page' }}
        previous={{
          title: 'Previous Page',
          url: '/en/introduction/previous-page',
        }}
      >
        <article>Body</article>
      </DocsMainColumn>,
    );

    const desktopScroll = await screen.findByTestId('docs-main-desktop-scroll');
    const desktopFooter = within(desktopScroll).getByTestId('docs-page-footer');
    expect(
      within(desktopFooter).getByTestId('docs-feedback'),
    ).toBeInTheDocument();

    const mobileFlow = await screen.findByTestId('docs-main-mobile-flow');
    const mobileFooter = within(mobileFlow).getByTestId('docs-page-footer');
    expect(
      within(mobileFooter).getByTestId('docs-feedback'),
    ).toBeInTheDocument();
  });
});
