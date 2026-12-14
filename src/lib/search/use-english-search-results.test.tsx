import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useEnglishSearchResults } from './use-english-search-results';

const { queryProvider, loadIndex, searchConfig } = vi.hoisted(() => ({
  queryProvider: vi.fn(),
  loadIndex: vi.fn(),
  searchConfig: vi.fn(),
}));

vi.mock('@/lib/docs-search-index', () => ({
  readStaticDocsSearchIndex: loadIndex,
}));
vi.mock('./algolia-config', () => ({ getAlgoliaSearchConfig: searchConfig }));
vi.mock('./algolia-client', () => ({
  createAlgoliaDocsClient: () => ({
    search: queryProvider,
    getLastStatus: () => ({ docs: 'success', api: 'error' }),
  }),
}));

it('uses the English hosted provider and keeps document hits when SDK search is unavailable', async () => {
  searchConfig.mockReturnValue({ indexName: 'docs' });
  queryProvider.mockResolvedValue([
    { title: 'Tokens', content: 'Tokens', url: '/en/docs#token' },
  ]);
  const { result } = renderHook(() => useEnglishSearchResults('token'));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.apiUnavailable).toBe(true);
  expect(result.current.results[0].url).toBe('/en/docs#token');
  expect(loadIndex).not.toHaveBeenCalled();
});

it('loads the preview index on demand and retries a failed download', async () => {
  searchConfig.mockReturnValue(null);
  loadIndex
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce([
      { title: 'Token authentication', url: '/en/rtc/token' },
    ]);
  const { result, rerender } = renderHook(
    ({ q }) => useEnglishSearchResults(q),
    { initialProps: { q: '' } },
  );
  expect(result.current.status).toBe('idle');
  expect(loadIndex).not.toHaveBeenCalled();
  rerender({ q: 'token' });
  await waitFor(() => expect(result.current.status).toBe('error'));
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(loadIndex).toHaveBeenCalledWith('en');
  expect(result.current.results[0].url).toBe('/en/rtc/token');
});

it('reuses the preview index and reruns the same query when scope or platform changes', async () => {
  searchConfig.mockReturnValue(null);
  loadIndex.mockClear().mockResolvedValue([
    { title: 'Token', url: '/en/rtc/web', product: 'rtc', platform: ['web'] },
    { title: 'Token', url: '/en/rtc/ios', product: 'rtc', platform: ['ios'] },
    { title: 'Token', url: '/en/chat/web', product: 'im', platform: ['web'] },
  ]);
  const rtc = { field: 'product', value: 'rtc' } as const;
  const initialProps: { product?: typeof rtc; platform?: string } = {
    product: rtc,
    platform: 'ios',
  };
  const { result, rerender } = renderHook(
    ({ product, platform }: typeof initialProps) =>
      useEnglishSearchResults('token', product, platform),
    { initialProps },
  );
  await waitFor(() =>
    expect(result.current.results.map((hit) => hit.url)).toEqual([
      '/en/rtc/ios',
    ]),
  );
  rerender({ product: rtc, platform: 'web' });
  await waitFor(() =>
    expect(result.current.results.map((hit) => hit.url)).toEqual([
      '/en/rtc/web',
    ]),
  );
  rerender({});
  await waitFor(() => expect(result.current.results).toHaveLength(3));
  expect(loadIndex).toHaveBeenCalledTimes(1);
});
