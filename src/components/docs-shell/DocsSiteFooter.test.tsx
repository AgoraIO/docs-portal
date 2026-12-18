import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DocsSiteFooter } from './DocsSiteFooter';

const accounts = [
  ['Start Building', 'https://sso.agora.io/en/signup'],
  ['Sign in', 'https://console.agora.io/'],
] as const;
const original = window.location.href;
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', original);
});

function checkAccounts(query = '', shareOrigin = true) {
  for (const [name, href] of accounts) {
    const link = screen.getByRole('link', { name });
    expect(link).toHaveAttribute('href', href + query);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute(
      'rel',
      shareOrigin ? 'noopener' : 'noopener noreferrer',
    );
    if (shareOrigin)
      expect(link).toHaveAttribute('referrerpolicy', 'strict-origin');
  }
}

it('uses only the referring origin by default and keeps unrelated links private', () => {
  window.history.replaceState(
    null,
    '',
    '/en/introduction?utm_source=partner&code=private#secret',
  );
  render(<DocsSiteFooter locale="en" />);
  checkAccounts();
  expect(
    screen.getByRole('heading', { name: 'Get Started' }),
  ).toBeInTheDocument();
  expect(
    screen.getAllByRole('link').filter((a) => a.hasAttribute('referrerpolicy')),
  ).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Documentation' })).toHaveAttribute(
    'rel',
    'noopener noreferrer',
  );
});

it('keeps campaign fields separate from the site, uses first values and revokes immediately', () => {
  let consent: boolean | null = null;
  vi.stubGlobal('AgoraCookieConsent', { getMarketingConsent: () => consent });
  window.history.replaceState(
    null,
    '',
    '/en/introduction?utm_source=partner&utm_source=other&utm_medium=0&utm_campaign=C%2B%2B%20%26%20%E8%AF%AD%E9%9F%B3&utm_term=false&utm_content=hero&_.appid=new_website&token=private&code=private&gclid=private&next=%2Fsecret#secret',
  );
  render(<DocsSiteFooter locale="en" />);
  checkAccounts();
  function change(value: boolean) {
    consent = value;
    act(() => {
      window.dispatchEvent(
        new CustomEvent('agora:marketing-consent', {
          detail: { granted: value },
        }),
      );
    });
  }
  change(true);
  checkAccounts(
    '?utm_source=partner&utm_medium=0&utm_campaign=C%2B%2B+%26+%E8%AF%AD%E9%9F%B3&utm_content=hero&utm_term=false',
  );
  change(false);
  checkAccounts('', false);
  change(true);
  act(() => {
    window.history.pushState(null, '', '/en/ai?utm_campaign=next');
  });
  checkAccounts('?utm_campaign=next');
  act(() => {
    window.history.replaceState(null, '', '/en/introduction');
  });
  checkAccounts();
});

it('does not copy sensitive, malformed, empty or oversized fields', () => {
  vi.stubGlobal('AgoraCookieConsent', { getMarketingConsent: () => true });
  window.history.replaceState(
    null,
    '',
    '/en?utm_medium=&utm_medium=fallback&utm_source=user%40example.com&utm_content=https%3A%2F%2Fexample.org%2Fprivate&utm_campaign=token%3Dsecret&utm_term=' +
      'x'.repeat(257),
  );
  render(<DocsSiteFooter locale="en" />);
  checkAccounts();
  act(() => {
    window.history.replaceState(
      null,
      '',
      '/en?utm_campaign=bad%0Aline&utm_term=%ff&utm_source=valid&utm_medium=a%00b&utm_content=hidden%2540example.com&email=private',
    );
  });
  checkAccounts('?utm_source=valid');
});

it.each([{ globalPrivacyControl: true }, { doNotTrack: '1' }])(
  'honors browser opt-outs with an existing grant %o',
  (preference) => {
    vi.stubGlobal('navigator', { ...navigator, ...preference });
    vi.stubGlobal('AgoraCookieConsent', { getMarketingConsent: () => true });
    window.history.replaceState(null, '', '/en?utm_source=partner');
    render(<DocsSiteFooter locale="en" />);
    checkAccounts('', false);
  },
);

it('never uses a consent event alone or unavailable consent as a grant', () => {
  vi.stubGlobal('AgoraCookieConsent', {
    getMarketingConsent: () => {
      throw new Error('not ready');
    },
  });
  window.history.replaceState(null, '', '/en?utm_source=partner');
  render(<DocsSiteFooter locale="en" />);
  act(() => {
    window.dispatchEvent(
      new CustomEvent('agora:marketing-consent', { detail: true }),
    );
  });
  checkAccounts();
});

it('does not read marketing consent or change link policy for Chinese pages', () => {
  const getMarketingConsent = vi.fn(() => true);
  vi.stubGlobal('AgoraCookieConsent', { getMarketingConsent });
  const { container } = render(<DocsSiteFooter locale="zh-CN" />);
  expect(container.querySelector('a[referrerpolicy]')).toBeNull();
  expect(getMarketingConsent).not.toHaveBeenCalled();
});
