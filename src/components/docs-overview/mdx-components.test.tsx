import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DOC_VERSION_STORAGE_KEY } from '@/lib/doc-version-preference';
import { getOverviewMDXComponents } from './mdx-components';

type SolutionCardGridComponent = ComponentType<{
  children: ReactNode;
  size?: 'large' | 'small';
}>;
type SolutionCardComponent = ComponentType<{
  description: string;
  href: string;
  icon?: 'ai' | 'classroom' | 'device' | 'meeting' | 'messaging' | 'rtc';
  size?: 'large' | 'small';
  tags?: string[];
  title: string;
  tone?: 'blue' | 'green' | 'pink' | 'purple' | 'sand';
}>;
type OverviewToolkitsComponent = ComponentType<{ children: ReactNode }>;
type ToolkitGroupComponent = ComponentType<{
  children: ReactNode;
  title: string;
}>;
type ToolkitItemComponent = ComponentType<{
  href: string;
  icon:
    | 'android'
    | 'cli'
    | 'go'
    | 'ios'
    | 'mcp'
    | 'messaging'
    | 'python'
    | 'rest'
    | 'rtc'
    | 'server'
    | 'skills'
    | 'stt'
    | 'studio'
    | 'typescript'
    | 'web';
  label: string;
}>;
type CardGridComponent = ComponentType<{ children: ReactNode }>;
type FeatureCardComponent = ComponentType<{
  children: ReactNode;
  title: string;
}>;
type CapabilityGroupGridComponent = ComponentType<{ children: ReactNode }>;
type CapabilityGroupCardComponent = ComponentType<{
  description: string;
  items: string[];
  title: string;
}>;
type CapabilityMatrixComponent = ComponentType<{
  rows: Array<{
    description: string;
    items: string[];
    title: string;
  }>;
}>;
type OverviewLinkBannerComponent = ComponentType<{
  description: string;
  href: string;
  title: string;
}>;
type OverviewImageCardGridComponent = ComponentType<{
  children: ReactNode;
  columns?: 'three' | 'two';
}>;
type OverviewImageCardComponent = ComponentType<{
  compact?: boolean;
  description: string;
  href?: string;
  imageAlt: string;
  imageSrc: string;
  title: string;
}>;
type HelpHubComponent = ComponentType<{
  cards: Array<{
    cta: string;
    description: string;
    href: string;
    icon: 'discord' | 'stack-overflow' | 'status' | 'ticket';
    title: string;
  }>;
  knowledgeBase: Array<{
    href: string;
    label: string;
  }>;
  topics: Array<{
    href: string;
    label: string;
  }>;
}>;
type OverviewSpotlightCardComponent = ComponentType<{
  description?: string;
  href: string;
  size?: 'large' | 'small';
  title: string;
  variant?: 'checklist' | 'code' | 'platform';
}>;
type RecipesCatalogComponent = ComponentType<{
  allCategoriesLabel: string;
  allProductsLabel: string;
  allSdksLabel?: string;
  allStacksLabel: string;
  categoryFilterLabel: string;
  clearFiltersLabel?: string;
  emptyMessage: string;
  groupByProduct?: boolean;
  items: Array<{
    category: string;
    description: string;
    href?: string;
    links?: Array<{
      href: string;
      label: string;
    }>;
    product: string;
    additionalProducts?: string[];
    sdk?: string;
    stack?: string;
    tags?: string[];
    title: string;
    tone?: 'blue' | 'green' | 'pink' | 'purple' | 'sand';
  }>;
  productGroups?: Record<
    string,
    {
      description?: string;
      icon?: string;
      title?: string;
    }
  >;
  productFilterLabel: string;
  productQueryParam?: string;
  searchPlaceholder: string;
  sdkFilterLabel?: string;
  sdkQueryParam?: string;
  showCategoryFilter?: boolean;
  showDescription?: boolean;
  showTags?: boolean;
  stackFilterLabel: string;
  stackQueryParam?: string;
}>;

describe('overview MDX components', () => {
  it('renders solution cards as overview widgets', () => {
    const components = getOverviewMDXComponents();
    const SolutionCardGrid =
      components.SolutionCardGrid as SolutionCardGridComponent;
    const SolutionCard = components.SolutionCard as SolutionCardComponent;

    render(
      <SolutionCardGrid>
        <SolutionCard
          description="Build realtime voice experiences."
          href="/en/realtime-media/voice"
          icon="rtc"
          tags={['Voice', 'RTC']}
          title="Voice Calling"
          tone="blue"
        />
      </SolutionCardGrid>,
    );

    expect(
      screen.getByRole('link', { name: /Voice Calling/i }),
    ).toHaveAttribute('href', '/en/realtime-media/voice');
    expect(screen.getByText('Build realtime voice experiences.')).toBeVisible();
    expect(screen.getByText('Voice')).toBeVisible();
  });

  it('renders the default entry on the server and restores Preview only for the neutral card', () => {
    const Card = getOverviewMDXComponents('en/introduction/index.mdx')
      .SolutionCard as SolutionCardComponent;
    const cards = (
      <>
        <Card
          href="/en/ai/documentation-versions"
          title="Explore"
          description=""
        />
        <Card href="/en/ai" title="Main overview" description="" />
      </>
    );
    localStorage.setItem(DOC_VERSION_STORAGE_KEY, '{"convoai":"v2"}');
    try {
      const html = document.createElement('div');
      html.innerHTML = renderToString(cards);
      expect(html.querySelector('a')).toHaveAttribute('href', '/en/ai');
      render(cards);
      expect(screen.getByRole('link', { name: 'Explore' })).toHaveAttribute(
        'href',
        '/en/ai/platform',
      );
      expect(
        screen.getByRole('link', { name: 'Main overview' }),
      ).toHaveAttribute('href', '/en/ai');
    } finally {
      localStorage.removeItem(DOC_VERSION_STORAGE_KEY);
    }
  });

  it('renders toolkit groups for the docs home overview', () => {
    const components = getOverviewMDXComponents();
    const OverviewToolkits =
      components.OverviewToolkits as OverviewToolkitsComponent;
    const ToolkitGroup = components.ToolkitGroup as ToolkitGroupComponent;
    const ToolkitItem = components.ToolkitItem as ToolkitItemComponent;

    render(
      <OverviewToolkits>
        <ToolkitGroup title="Agent frameworks">
          <ToolkitItem
            href="/en/ai/get-started/quickstart"
            icon="python"
            label="Python"
          />
        </ToolkitGroup>
      </OverviewToolkits>,
    );

    expect(screen.getByText('Agent frameworks')).toBeVisible();
    expect(screen.getByRole('link', { name: /Python/i })).toHaveAttribute(
      'href',
      '/en/ai/get-started/quickstart',
    );
  });

  it('renders the help hub layout for introduction resources', () => {
    const components = getOverviewMDXComponents();
    const HelpHub = components.HelpHub as HelpHubComponent;

    render(
      <HelpHub
        cards={[
          {
            cta: 'Create a ticket',
            description: 'Log in to submit a ticket through the Console.',
            href: 'https://agoraio.zendesk.com/hc/en-us',
            icon: 'ticket',
            title: 'Support tickets',
          },
        ]}
        knowledgeBase={[
          {
            href: '/en/introduction/support',
            label: 'How to implement basic HTTP authentication?',
          },
        ]}
        topics={[
          {
            href: '/en/introduction/support',
            label: 'Integration issues',
          },
        ]}
      />,
    );

    expect(
      screen.getByText(
        'Choose the fastest path for product questions, service health, and community support.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Support tickets/i }),
    ).toHaveAttribute('href', 'https://agoraio.zendesk.com/hc/en-us');
    expect(screen.getByText('Popular Knowledge Base')).toBeVisible();
    expect(
      screen.getByRole('link', {
        name: /How to implement basic HTTP authentication/i,
      }),
    ).toHaveAttribute('href', '/en/introduction/support');
    expect(
      screen.getByRole('link', { name: /Integration issues/i }),
    ).toHaveAttribute('href', '/en/introduction/support');
  });

  it('renders feature cards for editorial introduction pages', () => {
    const components = getOverviewMDXComponents();
    const CardGrid = components.CardGrid as CardGridComponent;
    const FeatureCard = components.FeatureCard as FeatureCardComponent;

    render(
      <CardGrid>
        <FeatureCard title="Realtime audio and video apps">
          Build calling and classroom products.
        </FeatureCard>
      </CardGrid>,
    );

    expect(
      screen.getByText('Realtime audio and video apps'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Build calling and classroom products.'),
    ).toBeVisible();
  });

  it('renders capability group cards for grouped overview sections', () => {
    const components = getOverviewMDXComponents();
    const CapabilityGroupGrid =
      components.CapabilityGroupGrid as CapabilityGroupGridComponent;
    const CapabilityGroupCard =
      components.CapabilityGroupCard as CapabilityGroupCardComponent;

    render(
      <CapabilityGroupGrid>
        <CapabilityGroupCard
          description="Sessions where users exchange media or state in real time."
          items={['Voice & Video', 'Signaling']}
          title="Build live interaction"
        />
      </CapabilityGroupGrid>,
    );

    expect(screen.getByText('Build live interaction')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Sessions where users exchange media or state in real time.',
      ),
    ).toBeVisible();
    expect(screen.getByText('Voice & Video')).toBeVisible();
    expect(screen.getByText('Signaling')).toBeVisible();
  });

  it('renders capability matrix rows for structured overview sections', () => {
    const components = getOverviewMDXComponents();
    const CapabilityMatrix =
      components.CapabilityMatrix as CapabilityMatrixComponent;

    render(
      <CapabilityMatrix
        rows={[
          {
            description: 'Exchange media and state in real time.',
            items: ['Voice & Video', 'Signaling'],
            title: 'Build live interaction',
          },
        ]}
      />,
    );

    expect(screen.getByText('Capability area')).toBeVisible();
    expect(screen.getByText('What it covers')).toBeVisible();
    expect(screen.getByText('Includes')).toBeVisible();
    expect(screen.getByText('Build live interaction')).toBeVisible();
    expect(
      screen.getByText('Exchange media and state in real time.'),
    ).toBeVisible();
    expect(screen.getByText('Voice & Video')).toBeVisible();
    expect(screen.getByText('Signaling')).toBeVisible();
  });

  it('renders overview link banners for section-level entry points', () => {
    const components = getOverviewMDXComponents();
    const OverviewLinkBanner =
      components.OverviewLinkBanner as OverviewLinkBannerComponent;

    render(
      <OverviewLinkBanner
        description="See the full capability map for live interaction and media delivery."
        href="/en/realtime-media/overview"
        title="Explore Realtime & Media overview"
      />,
    );

    expect(
      screen.getByRole('link', { name: /Explore Realtime & Media overview/i }),
    ).toHaveAttribute('href', '/en/realtime-media/overview');
    expect(
      screen.getByText(
        'See the full capability map for live interaction and media delivery.',
      ),
    ).toBeVisible();
  });

  it('renders overview image cards as non-clickable showcases', () => {
    const components = getOverviewMDXComponents();
    const OverviewImageCardGrid =
      components.OverviewImageCardGrid as OverviewImageCardGridComponent;
    const OverviewImageCard =
      components.OverviewImageCard as OverviewImageCardComponent;

    render(
      <OverviewImageCardGrid>
        <OverviewImageCard
          description="Define how users exchange media inside a live session."
          imageAlt="Video calling overview"
          imageSrc="https://assets-docs.agora.io/images/video-calling/video-calling-overview.png"
          title="Build live interaction"
        />
      </OverviewImageCardGrid>,
    );

    expect(
      screen.queryByRole('link', { name: /Build live interaction/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Define how users exchange media inside a live session.',
      ),
    ).toBeVisible();
    expect(screen.getByAltText('Video calling overview')).toHaveAttribute(
      'src',
      'https://assets-docs.agora.io/images/video-calling/video-calling-overview.png',
    );
  });

  it('renders overview spotlight descriptions when provided', () => {
    const components = getOverviewMDXComponents();
    const OverviewSpotlightCard =
      components.OverviewSpotlightCard as OverviewSpotlightCardComponent;

    render(
      <OverviewSpotlightCard
        description="Run a working voice agent in under 15 minutes."
        href="/en/ai/choose-your-path/quickstart-coding"
        size="small"
        title="Voice agent quickstart"
        variant="code"
      />,
    );

    expect(
      screen.getByRole('link', { name: /Voice agent quickstart/i }),
    ).toHaveAttribute('href', '/en/ai/choose-your-path/quickstart-coding');
    expect(
      screen.getByText('Run a working voice agent in under 15 minutes.'),
    ).toBeVisible();
  });

  it('combines product and search filters in the English recipes gallery', () => {
    const Gallery = getOverviewMDXComponents('en/api-reference/recipes.mdx')
      .RecipesGallery as RecipesCatalogComponent;
    render(
      <Gallery
        allCategoriesLabel="All types"
        allProductsLabel="All"
        allStacksLabel="All stacks"
        categoryFilterLabel="Recipe type"
        emptyMessage="No matches"
        items={[
          {
            title: 'React Native voice agent',
            product: 'Voice Agent',
            category: 'Quickstart',
            description: '',
            href: '/voice',
          },
          {
            title: 'React Native calling',
            tags: ['Original project title'],
            product: 'RTC',
            category: 'Quickstart',
            description: '',
            href: '/calling',
          },
          {
            title: 'StickS3',
            product: 'Voice Agent',
            additionalProducts: ['RTC'],
            category: 'Explore scenarios',
            description: '',
            href: '/sticks3',
          },
        ]}
        productFilterLabel="Product"
        searchPlaceholder="Search recipes"
        stackFilterLabel="Stack"
      />,
    );
    expect(screen.getByText('3 selected recipes')).toBeVisible();
    const products = within(screen.getByRole('group', { name: 'Product' }));
    expect(
      products.getByRole('button', { name: 'All', pressed: true }),
    ).toBeVisible();
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'React Native' },
    });
    expect(screen.getByText('2 selected recipes')).toBeVisible();
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(
      within(
        screen.getByRole('link', { name: /React Native calling/ }),
      ).getByText('RTC'),
    ).toBeVisible();
    fireEvent.click(products.getByRole('button', { name: 'RTC' }));
    expect(screen.getByText('1 selected recipe')).toBeVisible();
    const [match] = screen.getAllByRole('link');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(match).toHaveTextContent('React Native calling');
    expect(within(match).queryByText('RTC')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'Original project title' },
    });
    expect(screen.getByRole('link')).toHaveTextContent('React Native calling');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'no such project' },
    });
    expect(screen.getByText('0 selected recipes')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('3 selected recipes')).toBeVisible();
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(
      products.getByRole('button', { name: 'All', pressed: true }),
    ).toBeVisible();
    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(
      screen.queryByRole('button', { name: 'Clear filters' }),
    ).not.toBeInTheDocument();
    for (const product of ['RTC', 'Voice Agent', 'All']) {
      fireEvent.click(products.getByRole('button', { name: product }));
      expect(screen.getByRole('link', { name: /StickS3/ })).toBeVisible();
    }
  });

  it('offers each technology in a combined stack as its own filter option', () => {
    const Gallery = getOverviewMDXComponents('en/api-reference/recipes.mdx')
      .RecipesGallery as RecipesCatalogComponent;
    render(
      <Gallery
        allCategoriesLabel="All types"
        allProductsLabel="All"
        allStacksLabel="All stacks"
        categoryFilterLabel="Recipe type"
        emptyMessage="No matches"
        items={[
          {
            title: 'SwiftUI agent',
            product: 'Voice Agent',
            category: 'Quickstart',
            description: '',
            href: '/swiftui',
            stack: 'iOS',
          },
          {
            title: 'Swift calling',
            product: 'RTC',
            category: 'Quickstart',
            description: '',
            href: '/swift',
            stack: 'iOS, Swift',
          },
          {
            title: 'Web calling',
            product: 'RTC',
            category: 'Quickstart',
            description: '',
            href: '/web',
            stack: 'JavaScript, Web',
          },
        ]}
        productFilterLabel="Product"
        searchPlaceholder="Search recipes"
        stackFilterLabel="Tech stack"
      />,
    );
    const stackSelect = screen.getByLabelText('Tech stack');
    expect(
      within(stackSelect)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Tech stack', 'iOS', 'JavaScript', 'Swift', 'Web']);
    fireEvent.change(stackSelect, { target: { value: 'iOS' } });
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      [
        expect.stringContaining('SwiftUI agent'),
        expect.stringContaining('Swift calling'),
      ],
    );
    fireEvent.change(stackSelect, { target: { value: 'Web' } });
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link')).toHaveTextContent('Web calling');
  });

  it('filters recipe catalog cards by selected category and search query', () => {
    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All recipe types"
        allProductsLabel="All products"
        allStacksLabel="All stacks"
        categoryFilterLabel="Recipe type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No recipes match the current filters."
        items={[
          {
            category: 'Quickstart',
            description: 'Create a voice agent in Python.',
            href: '/en/api-reference/recipes/python-quickstart',
            product: 'Voice AI',
            stack: 'Python',
            title: 'Python Quickstart',
            tone: 'blue',
          },
          {
            category: 'Use case',
            description: 'A wellness-oriented scenario reference.',
            href: '/en/api-reference/recipes/wellness-coach',
            product: 'Voice AI',
            stack: 'Python',
            title: 'Wellness Coach',
            tone: 'pink',
          },
        ]}
        productFilterLabel="Product"
        searchPlaceholder="Search recipes"
        stackFilterLabel="Stack"
      />,
    );

    expect(
      screen.getByRole('link', { name: /Python Quickstart/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Wellness Coach/i })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Use case' }));

    expect(
      screen.queryByRole('link', { name: /Python Quickstart/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Wellness Coach/i })).toBeVisible();

    fireEvent.change(screen.getByPlaceholderText('Search recipes'), {
      target: { value: 'nomatch' },
    });

    expect(
      screen.getByText('No recipes match the current filters.'),
    ).toBeVisible();
  });

  it('names recipe catalog filter groups and selected filter controls', () => {
    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Voice SDK for Android API reference.',
            href: '/en/api-reference/rtc/android/overview',
            product: 'Voice SDK',
            stack: 'Android',
            title: 'Android',
            tone: 'blue',
          },
        ]}
        productFilterLabel="Product"
        searchPlaceholder="Search references"
        stackFilterLabel="Platform"
      />,
    );

    expect(
      screen.getByRole('searchbox', { name: 'Search references' }),
    ).toBeVisible();

    const productGroup = screen.getByRole('group', { name: 'Product' });
    expect(
      within(productGroup).getByRole('button', { name: 'All products' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(productGroup).getByRole('button', { name: 'Voice SDK' }),
    ).toHaveAttribute('aria-pressed', 'false');

    expect(screen.getByRole('group', { name: 'Reference type' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Platform' })).toBeVisible();
  });

  it('renders multiple version links inside a recipe catalog card', () => {
    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        groupByProduct={true}
        productGroups={{
          'Voice SDK': {
            description: 'This product uses the Voice SDK.',
            icon: 'voice-calling',
            title: 'Voice Calling',
          },
        }}
        items={[
          {
            category: 'Hosted SDK reference',
            description:
              'Voice SDK for Android API reference with current and previous major-version coverage.',
            links: [
              {
                href: 'https://api-ref.agora.io/en/voice-sdk/android/4.x/API/rtc_api_overview.html',
                label: '4.6.3 (Latest)',
              },
              {
                href: 'https://api-ref.agora.io/en/voice-sdk/android/3.x/index.html',
                label: '3.7.2.1',
              },
            ],
            product: 'Voice SDK',
            stack: 'Android',
            title: 'Android',
            tone: 'blue',
          },
          {
            category: 'Hosted SDK reference',
            description:
              'Voice SDK for iOS API reference with current and previous major-version coverage.',
            links: [
              {
                href: 'https://api-ref.agora.io/en/voice-sdk/ios/4.x/API/rtc_api_overview_ng.html',
                label: '4.6.2 (Latest)',
              },
            ],
            product: 'Voice SDK',
            stack: 'iOS',
            title: 'iOS',
            tone: 'blue',
          },
        ]}
        productFilterLabel="Product"
        searchPlaceholder="Search references"
        stackFilterLabel="Platform"
      />,
    );

    expect(screen.getByText('Voice Calling')).toBeVisible();
    expect(screen.getByText('This product uses the Voice SDK.')).toBeVisible();
    const productSection = screen
      .getAllByRole('heading', { level: 3, name: 'Voice Calling' })[0]
      ?.closest('section');
    expect(productSection).not.toBeNull();
    expect(
      within(productSection as HTMLElement).getAllByRole('heading', {
        level: 3,
        name: 'Android',
      })[0],
    ).toBeVisible();
    expect(
      within(productSection as HTMLElement).getAllByRole('heading', {
        level: 3,
        name: 'iOS',
      })[0],
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /4\.6\.3 \(Latest\)/i }),
    ).toHaveAttribute(
      'href',
      'https://api-ref.agora.io/en/voice-sdk/android/4.x/API/rtc_api_overview.html',
    );
    expect(screen.getByRole('link', { name: /3\.7\.2\.1/i })).toHaveAttribute(
      'href',
      'https://api-ref.agora.io/en/voice-sdk/android/3.x/index.html',
    );
  });

  it('can hide recipe catalog tags without affecting action links', () => {
    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        groupByProduct={true}
        productGroups={{
          'Video SDK': {
            description: 'This product uses the Video SDK.',
            icon: 'video-calling',
            title: 'Video Calling',
          },
        }}
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Video SDK for Web API reference.',
            links: [
              {
                href: 'https://api-ref.agora.io/en/video-sdk/web/4.x/index.html',
                label: '4.24.3 (Latest)',
              },
            ],
            product: 'Video SDK',
            stack: 'Web',
            title: 'Web',
            tone: 'sand',
          },
        ]}
        productFilterLabel="Product"
        searchPlaceholder="Search references"
        showDescription={false}
        showTags={false}
        stackFilterLabel="Platform"
      />,
    );

    expect(
      screen.getByRole('link', { name: /4\.24\.3 \(Latest\)/i }),
    ).toBeVisible();
    expect(screen.getByText('Video Calling')).toBeVisible();
    expect(screen.getByText('This product uses the Video SDK.')).toBeVisible();
    const productSection = screen
      .getAllByRole('heading', { level: 3, name: 'Video Calling' })[0]
      ?.closest('section');
    expect(productSection).not.toBeNull();
    const card = within(productSection as HTMLElement)
      .getByText('Web')
      .closest('section');
    expect(card).not.toBeNull();
    expect(
      within(card as HTMLElement).queryByText(
        'Video SDK for Web API reference.',
      ),
    ).toBeNull();
    expect(within(card as HTMLElement).queryByText('Video SDK')).toBeNull();
    expect(
      within(card as HTMLElement).queryByText('Hosted SDK reference'),
    ).toBeNull();
    expect(
      within(card as HTMLElement).getByRole('heading', {
        level: 3,
        name: 'Web',
      }),
    ).toBeVisible();
  });

  it('can hide the category filter group', () => {
    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'In-portal',
            description: 'Signaling SDK API reference.',
            href: '/en/api-reference/api-ref/signaling',
            product: 'Signaling',
            stack: 'Multi-platform',
            title: 'Multi-platform',
            tone: 'blue',
          },
        ]}
        productFilterLabel="Product"
        searchPlaceholder="Search references"
        showCategoryFilter={false}
        stackFilterLabel="Platform"
      />,
    );

    expect(screen.getByText('Product')).toBeVisible();
    expect(screen.getByText('Platform')).toBeVisible();
    expect(screen.queryByText('Reference type')).toBeNull();
  });

  it('uses product and SDK queries as initial filters for unified RTC', () => {
    window.history.pushState(
      null,
      '',
      '/api-ref?product=realtime-communication&sdk=voice',
    );

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allSdksLabel="All SDKs"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Voice-only SDK for Android.',
            href: '/voice-android',
            product: 'Realtime Communication',
            sdk: 'Voice SDK',
            stack: 'Android',
            title: 'Voice SDK for Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'RTC SDK for Android.',
            href: '/rtc-android',
            product: 'Realtime Communication',
            sdk: 'RTC SDK',
            stack: 'Android',
            title: 'RTC SDK for Android',
          },
        ]}
        productFilterLabel="Product"
        productQueryParam="product"
        searchPlaceholder="Search references"
        sdkFilterLabel="SDK"
        sdkQueryParam="sdk"
        stackFilterLabel="Platform"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Realtime Communication' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Voice SDK' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.queryByRole('button', {
        name: 'Realtime Communication (Voice only)',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Voice SDK for Android/i }),
    ).toBeVisible();
    expect(
      screen.queryByRole('link', { name: /RTC SDK for Android/i }),
    ).not.toBeInTheDocument();
  });

  it('hydrates a product query after rendering an unfiltered server catalog', async () => {
    window.history.pushState(
      null,
      '',
      '/api-ref?product=realtime-communication&sdk=voice',
    );

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;
    const catalog = (
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allSdksLabel="All SDKs"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Voice-only SDK for Android.',
            href: '/voice-android',
            product: 'Realtime Communication',
            sdk: 'Voice SDK',
            stack: 'Android',
            title: 'Voice SDK for Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'RTC SDK for Android.',
            href: '/rtc-android',
            product: 'Realtime Communication',
            sdk: 'RTC SDK',
            stack: 'Android',
            title: 'RTC SDK for Android',
          },
        ]}
        productFilterLabel="Product"
        productQueryParam="product"
        searchPlaceholder="Search references"
        sdkFilterLabel="SDK"
        sdkQueryParam="sdk"
        stackFilterLabel="Platform"
      />
    );
    const windowDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      'window',
    );
    let serverHtml = '';

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: undefined,
    });

    try {
      serverHtml = renderToString(catalog);
    } finally {
      if (windowDescriptor) {
        Object.defineProperty(globalThis, 'window', windowDescriptor);
      }
    }

    expect(serverHtml).toContain('Voice SDK for Android');
    expect(serverHtml).toContain('RTC SDK for Android');

    const container = document.createElement('div');
    const recoverableErrors: unknown[] = [];

    container.innerHTML = serverHtml;
    document.body.append(container);

    const root = hydrateRoot(container, catalog, {
      onRecoverableError: (error) => recoverableErrors.push(error),
    });

    try {
      await waitFor(() => {
        expect(
          within(container).getByRole('button', {
            name: 'Realtime Communication',
          }),
        ).toHaveAttribute('aria-pressed', 'true');
        expect(
          within(container).getByRole('button', { name: 'Voice SDK' }),
        ).toHaveAttribute('aria-pressed', 'true');
      });
      expect(
        within(container).queryByRole('link', {
          name: /RTC SDK for Android/i,
        }),
      ).not.toBeInTheDocument();
      expect(recoverableErrors).toEqual([]);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it('falls back to all SDKs for an unknown SDK query', () => {
    window.history.pushState(
      null,
      '',
      '/api-ref?product=realtime-communication&sdk=unknown',
    );

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allSdksLabel="All SDKs"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Voice SDK for Android.',
            href: '/voice-android',
            product: 'Realtime Communication',
            sdk: 'Voice SDK',
            stack: 'Android',
            title: 'Voice SDK for Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'RTC SDK for Android.',
            href: '/rtc-android',
            product: 'Realtime Communication',
            sdk: 'RTC SDK',
            stack: 'Android',
            title: 'RTC SDK for Android',
          },
        ]}
        productFilterLabel="Product"
        productQueryParam="product"
        searchPlaceholder="Search references"
        sdkFilterLabel="SDK"
        sdkQueryParam="sdk"
        stackFilterLabel="Platform"
      />,
    );

    expect(screen.getByRole('button', { name: 'All SDKs' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.getByRole('link', { name: /Voice SDK for Android/i }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /RTC SDK for Android/i }),
    ).toBeVisible();
  });

  it('ignores an SDK query that is unavailable for the selected product', () => {
    window.history.pushState(null, '', '/api-ref?product=signaling&sdk=voice');

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allSdksLabel="All SDKs"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Voice SDK for Android.',
            href: '/voice-android',
            product: 'Realtime Communication',
            sdk: 'Voice SDK',
            stack: 'Android',
            title: 'Voice SDK for Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'Signaling SDK for Android.',
            href: '/signaling-android',
            product: 'Signaling',
            stack: 'Android',
            title: 'Signaling Android',
          },
        ]}
        productFilterLabel="Product"
        productQueryParam="product"
        searchPlaceholder="Search references"
        sdkFilterLabel="SDK"
        sdkQueryParam="sdk"
        stackFilterLabel="Platform"
      />,
    );

    expect(screen.getByRole('button', { name: 'Signaling' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.queryByRole('group', { name: 'SDK' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Signaling Android/i }),
    ).toBeVisible();
  });

  it('keeps SDK filter changes local without rewriting the deep link', () => {
    window.history.pushState(
      null,
      '',
      '/api-ref?product=realtime-communication&sdk=voice',
    );

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allSdksLabel="All SDKs"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Voice SDK for Android.',
            href: '/voice-android',
            product: 'Realtime Communication',
            sdk: 'Voice SDK',
            stack: 'Android',
            title: 'Voice SDK for Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'RTC SDK for Android.',
            href: '/rtc-android',
            product: 'Realtime Communication',
            sdk: 'RTC SDK',
            stack: 'Android',
            title: 'RTC SDK for Android',
          },
        ]}
        productFilterLabel="Product"
        productQueryParam="product"
        searchPlaceholder="Search references"
        sdkFilterLabel="SDK"
        sdkQueryParam="sdk"
        stackFilterLabel="Platform"
      />,
    );

    const initialSearch = window.location.search;

    fireEvent.click(screen.getByRole('button', { name: 'RTC SDK' }));

    expect(
      screen.getByRole('link', { name: /RTC SDK for Android/i }),
    ).toBeVisible();
    expect(
      screen.queryByRole('link', { name: /Voice SDK for Android/i }),
    ).not.toBeInTheDocument();
    expect(window.location.search).toBe(initialSearch);
  });

  it('clears an unavailable SDK variant when switching products', () => {
    window.history.pushState(
      null,
      '',
      '/api-ref?product=realtime-communication&sdk=voice',
    );

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allSdksLabel="All SDKs"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Voice SDK for Android.',
            href: '/voice-android',
            product: 'Realtime Communication',
            sdk: 'Voice SDK',
            stack: 'Android',
            title: 'Voice SDK for Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'Signaling SDK for Android.',
            href: '/signaling-android',
            product: 'Signaling',
            stack: 'Android',
            title: 'Signaling Android',
          },
        ]}
        productFilterLabel="Product"
        productQueryParam="product"
        searchPlaceholder="Search references"
        sdkFilterLabel="SDK"
        sdkQueryParam="sdk"
        stackFilterLabel="Platform"
      />,
    );

    const initialSearch = window.location.search;

    fireEvent.click(screen.getByRole('button', { name: 'Signaling' }));

    expect(
      screen.queryByRole('group', { name: 'SDK' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Signaling Android/i }),
    ).toBeVisible();
    expect(window.location.search).toBe(initialSearch);
  });

  it('keeps same-platform SDK variant card keys unique', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    try {
      render(
        <RecipesCatalog
          allCategoriesLabel="All reference types"
          allProductsLabel="All products"
          allSdksLabel="All SDKs"
          allStacksLabel="All platforms"
          categoryFilterLabel="Reference type"
          clearFiltersLabel="Clear filters"
          emptyMessage="No references match the current filters."
          groupByProduct={true}
          items={[
            {
              category: 'Hosted SDK reference',
              description: 'Voice SDK for Android.',
              product: 'Realtime Communication',
              sdk: 'Voice SDK',
              stack: 'Android',
              title: 'Voice SDK for Android',
            },
            {
              category: 'Hosted SDK reference',
              description: 'RTC SDK for Android.',
              product: 'Realtime Communication',
              sdk: 'RTC SDK',
              stack: 'Android',
              title: 'RTC SDK for Android',
            },
          ]}
          productFilterLabel="Product"
          searchPlaceholder="Search references"
          sdkFilterLabel="SDK"
          stackFilterLabel="Platform"
        />,
      );

      expect(
        consoleError.mock.calls.some(([message]) =>
          String(message).includes('same key'),
        ),
      ).toBe(false);
    } finally {
      consoleError.mockRestore();
    }
  });

  it.each([
    ['missing', '/api-ref'],
    ['empty', '/api-ref?product='],
    ['unknown', '/api-ref?product=unknown'],
  ])('falls back to all products for a %s product query', (_case, url) => {
    window.history.pushState(null, '', url);

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Signaling SDK for Android.',
            href: '/signaling-android',
            product: 'Signaling',
            stack: 'Android',
            title: 'Signaling Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'RTC SDK for Android.',
            href: '/rtc-android',
            product: 'Realtime Communication',
            stack: 'Android',
            title: 'RTC Android',
          },
        ]}
        productFilterLabel="Product"
        productQueryParam="product"
        searchPlaceholder="Search references"
        stackFilterLabel="Platform"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'All products' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('link', { name: /Signaling Android/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /RTC Android/i })).toBeVisible();
  });

  it('ignores a valid product query without an opt-in prop', () => {
    window.history.pushState(null, '', '/api-ref?product=signaling');

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Signaling SDK for Android.',
            href: '/signaling-android',
            product: 'Signaling',
            stack: 'Android',
            title: 'Signaling Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'RTC SDK for Android.',
            href: '/rtc-android',
            product: 'Realtime Communication',
            stack: 'Android',
            title: 'RTC Android',
          },
        ]}
        productFilterLabel="Product"
        searchPlaceholder="Search references"
        stackFilterLabel="Platform"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'All products' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('link', { name: /Signaling Android/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /RTC Android/i })).toBeVisible();
  });

  it('keeps product deep link state local while intersecting platform filters', () => {
    window.history.pushState(null, '', '/api-ref?product=signaling');

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All reference types"
        allProductsLabel="All products"
        allStacksLabel="All platforms"
        categoryFilterLabel="Reference type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No references match the current filters."
        items={[
          {
            category: 'Hosted SDK reference',
            description: 'Signaling SDK for Android.',
            href: '/signaling-android',
            product: 'Signaling',
            stack: 'Android',
            title: 'Signaling Android',
          },
          {
            category: 'Hosted SDK reference',
            description: 'Signaling SDK for iOS.',
            href: '/signaling-ios',
            product: 'Signaling',
            stack: 'iOS',
            title: 'Signaling iOS',
          },
          {
            category: 'Hosted SDK reference',
            description: 'Chat SDK for Android.',
            href: '/chat-android',
            product: 'Chat',
            stack: 'Android',
            title: 'Chat Android',
          },
        ]}
        productFilterLabel="Product"
        productQueryParam="product"
        searchPlaceholder="Search references"
        stackFilterLabel="Platform"
      />,
    );

    expect(
      screen.getByRole('link', { name: /Signaling Android/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Signaling iOS/i })).toBeVisible();
    expect(
      screen.queryByRole('link', { name: /Chat Android/i }),
    ).not.toBeInTheDocument();

    const initialSearch = window.location.search;

    fireEvent.click(screen.getByRole('button', { name: 'Android' }));

    expect(
      screen.getByRole('link', { name: /Signaling Android/i }),
    ).toBeVisible();
    expect(
      screen.queryByRole('link', { name: /Signaling iOS/i }),
    ).not.toBeInTheDocument();
    expect(window.location.search).toBe(initialSearch);

    fireEvent.click(screen.getByRole('button', { name: 'Chat' }));

    expect(screen.getByRole('link', { name: /Chat Android/i })).toBeVisible();
    expect(window.location.search).toBe(initialSearch);
  });

  it('uses the platform query parameter as the initial SDK stack filter', () => {
    window.history.pushState(
      null,
      '',
      '/en/api-reference/sdks?platform=android',
    );

    const components = getOverviewMDXComponents();
    const RecipesCatalog = components.RecipesCatalog as RecipesCatalogComponent;

    render(
      <RecipesCatalog
        allCategoriesLabel="All download types"
        allProductsLabel="All SDKs"
        allStacksLabel="All platforms"
        categoryFilterLabel="Download type"
        clearFiltersLabel="Clear filters"
        emptyMessage="No SDKs match the current filters."
        items={[
          {
            category: 'Core SDK',
            description: 'Android voice package.',
            links: [
              {
                href: 'https://download.agora.io/sdk/release/android.zip',
                label: 'Direct download',
              },
            ],
            product: 'Voice SDK',
            stack: 'Android',
            title: 'Android Voice SDK 4.6.3',
          },
          {
            category: 'Core SDK',
            description: 'iOS voice package.',
            links: [
              {
                href: 'https://download.agora.io/sdk/release/ios.zip',
                label: 'Direct download',
              },
            ],
            product: 'Voice SDK',
            stack: 'iOS',
            title: 'iOS Voice SDK 4.6.2',
          },
        ]}
        productFilterLabel="SDK"
        searchPlaceholder="Search SDKs"
        stackFilterLabel="Platform"
        stackQueryParam="platform"
      />,
    );

    expect(screen.getByText('Android Voice SDK 4.6.3')).toBeVisible();
    expect(screen.queryByText('iOS Voice SDK 4.6.2')).not.toBeInTheDocument();
  });
});
