import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { afterEach, expect, it, vi } from 'vitest';
import en from '@/lib/i18n/resources/en/common';
import zhCN from '@/lib/i18n/resources/zh-CN/common';
import { HttpRequest } from './HttpRequest';

afterEach(() => vi.unstubAllGlobals());

it.each(['en', 'zh-CN'])(
  'shows a colored method and copies the complete request in %s',
  async (locale) => {
    const i18n = createInstance();
    await i18n.init({
      lng: locale,
      resources: { en: { common: en }, 'zh-CN': { common: zhCN } },
      defaultNS: 'common',
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const url =
      'https://{host}/app-id/{app_id}/chatrooms/{chatroom_id}/mute/{member}';
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <HttpRequest method="DELETE" url={url} />
      </I18nextProvider>,
    );
    const badge = container.querySelector('[data-method="DELETE"]');
    expect(badge).toHaveClass('bg-red-100', 'text-red-800', 'shrink-0');
    expect(container.querySelector('code')).toHaveTextContent(url);
    expect(badge?.closest('.overflow-auto')).toBeNull();
    expect(container.querySelector('[data-line-numbers]')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: locale === 'en' ? 'Copy HTTP request' : '复制 HTTP 请求',
      }),
    );
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(`DELETE ${url}`),
    );
    expect(
      await screen.findByRole('button', {
        name: locale === 'en' ? 'Copied' : '已复制',
      }),
    ).toBeInTheDocument();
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
