import { act, fireEvent, render, screen, within } from '@testing-library/react';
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
  expect(initial.onSubmit).toHaveBeenLastCalledWith('C++', false);
  rerender(<EnglishDocsSearchPage {...initial} query="110" status="ready" />);
  expect(input).toHaveValue('110');
  expect(screen.getByRole('status')).toHaveTextContent('No results for “110”');
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(initial.onSubmit).toHaveBeenLastCalledWith('', false);
});

it('debounces live hosted searches, keeps newer input, and cancels on navigation', () => {
  vi.useFakeTimers();
  vi.stubEnv('VITE_DEPLOY_ENVIRONMENT', 'production');
  vi.stubEnv('VITE_ALGOLIA_APP_ID', 'test-app');
  vi.stubEnv('VITE_ALGOLIA_SEARCH_API_KEY', 'test-search-key');
  const onSubmit = vi.fn();
  try {
    const { rerender } = render(
      <EnglishDocsSearchPage {...initial} onSubmit={onSubmit} />,
    );
    const input = screen.getByRole('searchbox');
    const type = (value: string) =>
      fireEvent.change(input, { target: { value } });
    const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    type('to');
    advance(150);
    type('token');
    advance(199);
    expect(onSubmit).not.toHaveBeenCalled();
    advance(1);
    expect(onSubmit.mock.calls).toEqual([['token', false]]);

    type('token auth ');
    rerender(
      <EnglishDocsSearchPage {...initial} onSubmit={onSubmit} query="token" />,
    );
    expect(input).toHaveValue('token auth ');
    advance(200);
    expect(onSubmit).toHaveBeenLastCalledWith('token auth', true);
    type('old draft');
    rerender(
      <EnglishDocsSearchPage
        {...initial}
        onSubmit={onSubmit}
        query="restored"
      />,
    );
    advance(200);
    expect(input).toHaveValue('restored');
    expect(onSubmit).toHaveBeenCalledTimes(2);

    type('discard when returning to a different filter');
    fireEvent(window, new PopStateEvent('popstate'));
    advance(200);
    expect(input).toHaveValue('restored');
    expect(onSubmit).toHaveBeenCalledTimes(2);

    type('RTC');
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    advance(200);
    expect(onSubmit.mock.calls.slice(2)).toEqual([['RTC', false]]);
  } finally {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  }
});

it('searches as you type using the preview index and waits for IME composition to finish', async () => {
  const onSubmit = vi.fn();
  render(<EnglishDocsSearchPage {...initial} onSubmit={onSubmit} />);
  const input = screen.getByRole('searchbox');
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: '拼' } });
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 10)));
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.compositionEnd(input, { data: '拼音', target: { value: '拼音' } });
  await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledWith('拼音', false));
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

it('offers navigation only before searching without recent pages', () => {
  window.localStorage.removeItem(RECENTLY_VIEWED_STORAGE_KEY);
  const tabs = [{ id: 'guides', title: 'Guides', url: '/en/guides' }];
  const { rerender } = render(
    <EnglishDocsSearchPage {...initial} tabs={tabs} />,
  );
  expect(screen.getByRole('link', { name: 'Guides' })).toHaveAttribute(
    'href',
    '/en/guides',
  );
  rerender(
    <EnglishDocsSearchPage
      {...initial}
      tabs={tabs}
      status="ready"
      query="missing"
    />,
  );
  expect(
    screen.queryByRole('navigation', { name: 'Browse documentation' }),
  ).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('No results');
});
