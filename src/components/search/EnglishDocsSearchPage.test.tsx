import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { RECENTLY_VIEWED_STORAGE_KEY } from '@/lib/recently-viewed';
import { parseEnglishSearch } from '@/lib/search/search-url-state';
import { EnglishDocsSearchPage } from './EnglishDocsSearchPage';
import { parseEnglishSearchPlatform } from './EnglishSearchFilters';

const initial = {
  filters: {
    productScopes: [],
    scopeId: null,
    platform: null,
    onScopeChange: vi.fn(),
    onPlatformChange: vi.fn(),
  },
  query: '',
  status: 'idle' as const,
  onSubmit: vi.fn(),
  onRetry: vi.fn(),
  apiUnavailable: false,
  results: [],
};

it('submits a search, restores the input on history navigation, and clears the URL query', () => {
  const { rerender } = render(<EnglishDocsSearchPage {...initial} />);
  const input = screen.getByRole('searchbox');
  fireEvent.change(input, { target: { value: '  C++  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  expect(initial.onSubmit).toHaveBeenLastCalledWith('C++');
  rerender(<EnglishDocsSearchPage {...initial} query="110" status="ready" />);
  expect(input).toHaveValue('110');
  expect(screen.getByRole('status')).toHaveTextContent('No results for “110”');
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(initial.onSubmit).toHaveBeenLastCalledWith('');
});

it('selects the C++ SDK platform and restores it from a search URL', async () => {
  const onPlatformChange = vi.fn();
  const { rerender } = render(
    <EnglishDocsSearchPage
      {...initial}
      filters={{ ...initial.filters, onPlatformChange }}
    />,
  );
  fireEvent.click(screen.getByRole('combobox', { name: 'All platforms' }));
  fireEvent.click(await screen.findByText('C++'));
  expect(onPlatformChange).toHaveBeenCalledWith('cpp');
  const search = parseEnglishSearch('?q=joinChannel&platform=cpp');
  const platform =
    parseEnglishSearchPlatform(
      'platform' in search ? search.platform : undefined,
    ) ?? null;
  rerender(
    <EnglishDocsSearchPage
      {...initial}
      filters={{ ...initial.filters, platform, onPlatformChange }}
    />,
  );
  expect(
    screen.getByRole('combobox', { name: /All platforms/ }),
  ).toHaveTextContent('C++');
});

it('links a highlighted SDK result to the selected platform and preserves its anchor', () => {
  render(
    <EnglishDocsSearchPage
      {...initial}
      query="joinChannel"
      status="ready"
      results={[
        {
          title: '<mark>joinChannel</mark>',
          url: '/en/reference#join',
          context: [],
          path: ['RTC'],
          objectType: 'sdk-api',
          platformUrls: { web: '/en/web#join', android: '/en/android#join' },
        },
      ]}
    />,
  );
  const link = screen.getByRole('link', { name: 'joinChannel' });
  expect(link).toHaveAttribute('href', '/en/reference#join');
  expect(screen.getByLabelText('Platform')).toHaveValue('/en/reference#join');
  fireEvent.change(screen.getByLabelText('Platform'), {
    target: { value: '/en/android#join' },
  });
  expect(link).toHaveAttribute('href', '/en/android#join');
});

it('offers a retry when the provider fails', () => {
  render(<EnglishDocsSearchPage {...initial} query="token" status="error" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Search is unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(initial.onRetry).toHaveBeenCalledOnce();
});

it('shows release labels for recent pages and the same editions in query results', () => {
  const pages = [
    { title: 'Use managed mode', url: '/en/ai/platform/build/managed-mode' },
    { title: 'Use managed mode', url: '/en/ai/build/managed-mode' },
  ];
  localStorage.setItem(
    RECENTLY_VIEWED_STORAGE_KEY,
    JSON.stringify([{ title: '中文文档', url: '/zh-CN/rtc' }, ...pages]),
  );
  try {
    const { rerender } = render(<EnglishDocsSearchPage {...initial} />);
    expect(screen.getByRole('heading', { name: 'Recent' })).toBeVisible();
    function expectEditions() {
      const rows = screen.getAllByRole('listitem');
      expect(rows).toHaveLength(2);
      for (const [i, version] of ['Preview', 'Main'].entries()) {
        expect(within(rows[i]).getByText(version)).toBeVisible();
        expect(within(rows[i]).getByRole('link')).toHaveAttribute(
          'href',
          pages[i].url,
        );
      }
    }
    expectEditions();
    rerender(
      <EnglishDocsSearchPage
        {...initial}
        status="ready"
        query="managed"
        results={pages.map((page) => ({ ...page, context: [], path: [] }))}
      />,
    );
    expect(screen.queryByRole('heading', { name: 'Recent' })).toBeNull();
    expectEditions();
  } finally {
    localStorage.removeItem(RECENTLY_VIEWED_STORAGE_KEY);
  }
});
