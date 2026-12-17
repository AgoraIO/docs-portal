import { TranslationProvider } from '@fuma-translate/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HttpRequest } from './HttpRequest';

const captureMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/analytics/posthog', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/analytics/posthog')>()),
  createDocsCodeCopyCapture: (properties: { locale: string }) => () => {
    if (properties.locale === 'en') captureMock(properties);
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/');
});

it.each(['en', 'zh-CN'])(
  'shows a colored method and copies the complete request in %s',
  async (locale) => {
    window.history.replaceState({}, '', `/${locale}/api-reference/example`);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const url =
      'https://{host}/app-id/{app_id}/chatrooms/{chatroom_id}/mute/{member}';
    const { container } = render(
      <TranslationProvider
        translations={
          locale === 'en'
            ? {}
            : {
                'Copy Text(code block)(aria-label)': '复制文本',
                'Copied Text(code block)(aria-label)': '已复制文本',
              }
        }
      >
        <HttpRequest method="DELETE" url={url} />
      </TranslationProvider>,
    );
    const badge = container.querySelector('[data-method="DELETE"]');
    expect(badge).toHaveClass('bg-red-100', 'text-red-800', 'shrink-0');
    expect(container.querySelector('code')).toHaveTextContent(url);
    expect(badge?.closest('.overflow-auto')).toBeNull();
    expect(container.querySelector('[data-line-numbers]')).toBeNull();
    expect(screen.getByRole('button')).toHaveAttribute('aria-live', 'polite');
    fireEvent.click(
      screen.getByRole('button', {
        name: locale === 'en' ? 'Copy Text' : '复制文本',
      }),
    );
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(`DELETE ${url}`),
    );
    expect(
      await screen.findByRole('button', {
        name: locale === 'en' ? 'Copied Text' : '已复制文本',
      }),
    ).toBeInTheDocument();
    expect(captureMock).toHaveBeenCalledTimes(locale === 'en' ? 1 : 0);
    if (locale === 'en')
      expect(captureMock).toHaveBeenCalledWith({
        language: 'http',
        locale: 'en',
        source: 'code-block',
      });
  },
);

it.each([
  ['GET', 'bg-blue-100'],
  ['POST', 'bg-green-100'],
  ['PUT', 'bg-amber-100'],
  ['PATCH', 'bg-amber-100'],
  ['DELETE', 'bg-red-100'],
])('uses the existing %s method color', (method, color) => {
  const { container } = render(
    <HttpRequest method={method} url="https://example.test/api" />,
  );
  expect(container.querySelector(`[data-method="${method}"]`)).toHaveClass(
    color,
  );
});

it('handles clipboard rejection without reporting a successful copy', async () => {
  const writeText = vi.fn().mockRejectedValue(new Error('clipboard denied'));
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  render(<HttpRequest method="GET" url="https://example.test/api" />);
  fireEvent.click(screen.getByRole('button', { name: 'Copy Text' }));
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
  expect(screen.getByRole('button', { name: 'Copy Text' })).not.toHaveAttribute(
    'data-checked',
  );
  expect(captureMock).not.toHaveBeenCalled();
});
