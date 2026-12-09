import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { EnglishDocsSearchPage } from './EnglishDocsSearchPage';

const initial = {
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

it('links a highlighted SDK result to the selected platform and preserves its anchor', () => {
  render(
    <EnglishDocsSearchPage
      {...initial}
      query="joinChannel"
      status="ready"
      results={[
        {
          title: '<mark>joinChannel</mark>',
          url: '/en/web#join',
          context: [],
          path: ['RTC'],
          objectType: 'sdk-api',
          platformUrls: { web: '/en/web#join', android: '/en/android#join' },
        },
      ]}
    />,
  );
  const link = screen.getByRole('link', { name: 'joinChannel' });
  expect(link).toHaveAttribute('href', '/en/web#join');
  fireEvent.change(screen.getByLabelText('Platform'), {
    target: { value: 'android' },
  });
  expect(link).toHaveAttribute('href', '/en/android#join');
});

it('offers a retry when the provider fails', () => {
  render(<EnglishDocsSearchPage {...initial} query="token" status="error" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Search is unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(initial.onRetry).toHaveBeenCalledOnce();
});
