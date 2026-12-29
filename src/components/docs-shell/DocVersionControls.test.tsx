import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AnchorHTMLAttributes } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DOC_VERSION_STORAGE_KEY } from '@/lib/doc-version-preference';
import { DocVersionNotice, DocVersionSelector } from './DocVersionControls';

const location = vi.hoisted(() => ({ hash: '', searchStr: '' }));
vi.mock('@tanstack/react-router', () => ({
  useHydrated: () => true,
  useLocation: () => location,
  Link: ({
    to,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props} />
  ),
}));

const root = '/en/api-reference/api-ref/conversational-ai';
const legacy = `${root}/v2`;

function openSelector() {
  fireEvent.keyDown(screen.getByRole('button', { name: /^Documentation:/ }), {
    key: 'ArrowDown',
  });
  return screen.findByRole('menu');
}

describe('documentation version controls', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    location.searchStr = '';
    location.hash = '';
  });

  it.each([
    ['fresh browser', null, root],
    ['saved legacy', 'v1', legacy],
  ])('restores %s only at the neutral entry', async (_, saved, expected) => {
    if (saved)
      localStorage.setItem(
        DOC_VERSION_STORAGE_KEY,
        JSON.stringify({ convoai: saved }),
      );
    const replace = vi
      .spyOn(window.location, 'replace')
      .mockImplementation(() => {});
    render(<DocVersionNotice activePath={`${root}/documentation-versions`} />);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledExactlyOnceWith(expected),
    );
  });

  it('keeps a shared legacy URL pinned without overwriting the saved Platform choice', async () => {
    localStorage.setItem(DOC_VERSION_STORAGE_KEY, '{"convoai":"v2"}');
    const replace = vi
      .spyOn(window.location, 'replace')
      .mockImplementation(() => {});
    render(
      <>
        <DocVersionSelector activePath={`${legacy}/authentication`} />
        <DocVersionNotice activePath={`${legacy}/authentication`} />
      </>,
    );
    expect(replace).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Documentation: Legacy' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('note', { name: 'Legacy documentation' }),
    ).toBeInTheDocument();
    await openSelector();
    expect(screen.getByRole('menuitem', { name: 'Legacy' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const preview = screen.getByRole('menuitem', {
      name: 'Platform',
    });
    expect(preview).toHaveAttribute('href', `${root}/authentication`);
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBe(
      '{"convoai":"v2"}',
    );
    localStorage.clear();
    fireEvent.click(preview, { metaKey: true });
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBeNull();
  });

  it('links the legacy integrations notice and selector to the Platform integrations section', async () => {
    const path = '/en/ai/v2/studio/build/integrations';
    const target = '/en/ai/studio/build/customize-agent#integrations';
    location.hash = 'custom-tools';
    render(
      <>
        <DocVersionSelector activePath={path} />
        <DocVersionNotice activePath={path} />
      </>,
    );
    expect(
      screen.getByRole('link', {
        name: /Switch to Conversational AI Platform/,
      }),
    ).toHaveAttribute('href', target);
    await openSelector();
    expect(screen.getByRole('menuitem', { name: 'Platform' })).toHaveAttribute(
      'href',
      target,
    );
  });

  it('saves a deliberate selection of legacy docs', async () => {
    render(
      <DocVersionSelector activePath={`${root}/authentication`} />,
    );
    await openSelector();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Legacy' }));
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBe(
      '{"convoai":"v1"}',
    );
  });

  it('shows the current Platform release and maps selection to the matching legacy topic', async () => {
    render(
      <DocVersionSelector activePath={`${root}/authentication`} />,
    );
    expect(
      screen.getByRole('button', { name: 'Documentation: Platform' }),
    ).toBeInTheDocument();
    await openSelector();
    expect(screen.getByRole('menuitem', { name: 'Platform' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const previous = screen.getByRole('menuitem', { name: 'Legacy' });
    expect(previous).toHaveAttribute('href', `${legacy}/authentication`);
    fireEvent.click(previous);
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBe(
      '{"convoai":"v1"}',
    );
  });

  it('links the legacy notice to the Platform and saves only a normal click', () => {
    localStorage.setItem(DOC_VERSION_STORAGE_KEY, '{"convoai":"v1"}');
    render(<DocVersionNotice activePath={`${legacy}/authentication`} />);
    expect(
      screen.getByRole('note', { name: 'Legacy documentation' }),
    ).toHaveTextContent(
      "You're reading the legacy Voice Agent API (v2 Engine) docs.",
    );
    const next = screen.getByRole('link', {
      name: 'Switch to Conversational AI Platform.',
    });
    expect(next).toHaveAttribute('href', `${root}/authentication`);
    fireEvent.click(next, { ctrlKey: true });
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBe(
      '{"convoai":"v1"}',
    );
    fireEvent.click(next);
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBe(
      '{"convoai":"v2"}',
    );
  });

  it('falls back to the overview for an exclusive topic and explains a missing-topic arrival', () => {
    location.searchStr = '?versionFallback=1';
    render(<DocVersionNotice activePath={`${legacy}/join`} />);
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      `${root}?versionFallback=1`,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'No matching page in Legacy. Showing its overview.',
    );
  });

  it('adds no version UI to unregistered documentation', () => {
    const { container } = render(
      <>
        <DocVersionSelector activePath="/en/api-reference/cloud-recording" />
        <DocVersionNotice activePath="/en/api-reference/cloud-recording" />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['/en/ai/documentation-versions', '/en/ai'],
    [
      '/en/api-reference/api-ref/conversational-ai/documentation-versions',
      '/en/api-reference/api-ref/conversational-ai',
    ],
  ])('opens the Platform by default at %s', async (entry, target) => {
    const replace = vi
      .spyOn(window.location, 'replace')
      .mockImplementation(() => {});
    render(<DocVersionNotice activePath={entry} />);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledExactlyOnceWith(target),
    );
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBeNull();
  });

  it('identifies legacy docs without repeating their label and remembers the legacy choice', async () => {
    const path = '/en/ai/v2/build/managed-mode';
    localStorage.setItem(DOC_VERSION_STORAGE_KEY, '{"convoai":"v1"}');
    render(
      <>
        <DocVersionSelector activePath={path} />
        <DocVersionNotice activePath={path} />
      </>,
    );
    const trigger = screen.getByRole('button', {
      name: 'Documentation: Legacy',
    });
    expect(trigger).toHaveTextContent(/^Legacy$/);
    expect(screen.getByRole('note')).toHaveTextContent(
      "You're reading the legacy Voice Agent API (v2 Engine) docs.",
    );
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBe(
      '{"convoai":"v1"}',
    );
    await openSelector();
    const platform = screen.getByRole('menuitem', { name: 'Platform' });
    expect(platform).toHaveAttribute(
      'href',
      '/en/ai/build/managed-mode',
    );
    fireEvent.click(platform);
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBe(
      '{"convoai":"v2"}',
    );
  });

  it('changes the catalog choice in place and updates every subscribed selector', async () => {
    render(
      <>
        <DocVersionSelector
          activePath="/en/api-reference"
          scopeId="convoai-api"
        />
        <DocVersionSelector
          activePath="/en/api-reference"
          scopeId="convoai-sdk"
        />
      </>,
    );
    const triggers = screen.getAllByRole('button', {
      name: 'Documentation: Platform',
    });
    expect(triggers).toHaveLength(2);
    fireEvent.keyDown(triggers[0], { key: 'ArrowDown' });
    await screen.findByRole('menu');
    expect(
      fireEvent.click(screen.getByRole('menuitem', { name: 'Legacy' })),
    ).toBe(false);
    await waitFor(() =>
      expect(
        screen.getAllByRole('button', { name: 'Documentation: Legacy' }),
      ).toHaveLength(2),
    );
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem(DOC_VERSION_STORAGE_KEY) ?? '{}'),
    ).toEqual({ convoai: 'v1' });
  });

  it('switches an explicit SDK page instead of treating its catalog selector as a filter', async () => {
    const onSelect = vi.fn();
    render(
      <DocVersionSelector
        activePath="/en/api-reference/api-ref/server-sdk/go"
        scopeId="convoai-api"
        onSelectPath={onSelect}
      />,
    );
    await openSelector();
    const main = screen.getByRole('menuitem', { name: 'Legacy' });
    expect(main).toHaveAttribute(
      'href',
      '/en/api-reference/api-ref/server-sdk/v2/go',
    );
    fireEvent.click(main);
    expect(onSelect).toHaveBeenCalledOnce();
    expect(localStorage.getItem(DOC_VERSION_STORAGE_KEY)).toBe(
      '{"convoai":"v1"}',
    );
  });
});
