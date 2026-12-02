import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiLookupError,
  apiPartitionLoader,
} from '@/lib/api-correspondence/client';
import type { ApiReadingState } from '@/lib/api-correspondence/reading';
import { correspondenceFixture } from '@/lib/api-correspondence/test-fixtures';
import type { ApiPartition } from '@/lib/api-correspondence/types';
import { zhCNApiReferenceCards } from '@/lib/api-reference-cards-data.zh-cn';
import { ApiAlternatives } from './ApiAlternatives';

const reading = vi.hoisted(() => ({
  current: { status: 'ready', member: 'api_engine_score' } as ApiReadingState,
  listeners: new Set<() => void>(),
}));
vi.mock('./ApiReadingContext', () => ({
  useApiReadingStore: () => ({
    subscribe: (fn: () => void) => {
      reading.listeners.add(fn);
      return () => reading.listeners.delete(fn);
    },
    getSnapshot: () => reading.current,
    getServerSnapshot: () => reading.current,
    readNow: () => reading.current,
  }),
}));
vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    hash,
    params: _params,
    search: _search,
    preload: _preload,
    ...props
  }: ComponentProps<'a'> & {
    to: string;
    hash?: string;
    params?: object;
    search?: object;
    preload?: string;
  }) => <a {...props} href={`${to}${hash ? `#${hash}` : ''}`} />,
}));
function deferred() {
  let resolve!: (value: ApiPartition) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<ApiPartition>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function renderControl(mode: 'desktop' | 'mobile' = 'desktop') {
  const fixture = correspondenceFixture();
  const onSelectPath = vi.fn();
  const props = { context: fixture.context, mode, onSelectPath };
  return {
    ...fixture,
    ...render(<ApiAlternatives {...props} />),
    onSelectPath,
    props,
  };
}
function open() {
  fireEvent.click(screen.getByRole('button', { name: '查看其他平台' }));
}
function close() {
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
}
beforeEach(() => {
  reading.current = { status: 'ready', member: 'api_engine_score' };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  reading.listeners.clear();
});

describe('member alternatives request lifecycle', () => {
  it('performs no lookup during rendering/scrolling or explicit overview browsing', async () => {
    const load = vi.spyOn(apiPartitionLoader, 'load');
    renderControl();
    act(() => {
      reading.current = { status: 'ready', member: null };
      for (const fn of reading.listeners) fn();
    });
    fireEvent.click(screen.getByRole('button', { name: '浏览其他平台 API' }));
    expect(await screen.findByText(/当前阅读位置没有确定的 API/)).toBeVisible();
    expect(load).not.toHaveBeenCalled();
    expect(
      screen.getByRole('link', { name: /Android API 概览/ }),
    ).toHaveAttribute('href', '/api-reference/rtc/android/rtc-api-overview');
  });
  it('disables the action while heading identity/layout is unresolved', () => {
    reading.current = { status: 'initializing' };
    const load = vi.spyOn(apiPartitionLoader, 'load');
    renderControl();
    expect(
      screen.getByRole('button', { name: '正在识别当前 API' }),
    ).toBeDisabled();
    expect(load).not.toHaveBeenCalled();
  });
  it('loads lazily and preserves reviewed target version, fragment and native link behavior', async () => {
    const f = correspondenceFixture();
    const load = vi
      .spyOn(apiPartitionLoader, 'load')
      .mockResolvedValue(f.partition);
    const { onSelectPath } = renderControl();
    expect(load).not.toHaveBeenCalled();
    open();
    const target = await screen.findByRole('link', {
      name: /Android score v4.7.1/,
    });
    expect(target).toHaveAttribute(
      'href',
      '/api-reference/rtc/android/network#api_engine_score',
    );
    expect(target).not.toHaveAttribute('target');
    fireEvent.click(target);
    expect(onSelectPath).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(screen.queryByText('已确认对应 API')).not.toBeInTheDocument(),
    );
  });
  it('shows unconfirmed instead of absence or an automatic overview/version fallback', async () => {
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(
      correspondenceFixture('pending').partition,
    );
    const f = correspondenceFixture('pending');
    render(
      <ApiAlternatives
        context={f.context}
        mode="desktop"
        onSelectPath={vi.fn()}
      />,
    );
    open();
    expect(await screen.findByText('暂无已确认的对应文档')).toBeVisible();
    expect(screen.queryByText('已确认对应 API')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });
  it('separates reviewed related targets and displays the operation/mode difference', async () => {
    const f = correspondenceFixture();
    f.partition.relations[0].relation = 'related';
    f.partition.relations[0].difference =
      'Only asynchronous release; inspect callback contract.';
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(f.partition);
    renderControl();
    open();
    expect(await screen.findByText('相关 API · 请先确认差异')).toBeVisible();
    expect(screen.getByText(f.partition.relations[0].difference)).toBeVisible();
  });
  it('freezes opened-for member while background reading changes', async () => {
    const f = correspondenceFixture();
    const load = vi
      .spyOn(apiPartitionLoader, 'load')
      .mockResolvedValue(f.partition);
    renderControl();
    open();
    await screen.findByText('已确认对应 API');
    act(() => {
      reading.current = { status: 'ready', member: null };
      for (const fn of reading.listeners) fn();
    });
    expect(screen.getByRole('heading', { name: 'score' })).toBeVisible();
    expect(load).toHaveBeenCalledOnce();
  });
  it.each(['success', 'failure'] as const)(
    'ignores late same-key %s after close/reopen',
    async (result) => {
      const first = deferred(),
        second = deferred();
      vi.spyOn(apiPartitionLoader, 'load')
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const f = renderControl();
      open();
      close();
      await waitFor(() =>
        expect(screen.queryByText('正在查找对应文档…')).not.toBeInTheDocument(),
      );
      open();
      await act(async () => {
        if (result === 'success') first.resolve(f.partition);
        else first.reject(new Error('old failure'));
      });
      expect(screen.getByRole('status')).toHaveTextContent('正在查找');
      await act(async () => {
        second.resolve(f.partition);
      });
      expect(await screen.findByText('已确认对应 API')).toBeVisible();
    },
  );
  it('retries a failed request without confusing it with unconfirmed data', async () => {
    const f = correspondenceFixture();
    const load = vi
      .spyOn(apiPartitionLoader, 'load')
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(f.partition);
    const clear = vi.spyOn(apiPartitionLoader, 'clear');
    renderControl();
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('请重试');
    fireEvent.click(screen.getByRole('button', { name: '重试' }));
    expect(await screen.findByText('已确认对应 API')).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
    expect(clear).toHaveBeenCalledOnce();
  });
  it('offers refresh on incompatible revision without showing stale links', async () => {
    vi.spyOn(apiPartitionLoader, 'load').mockRejectedValue(
      new ApiLookupError('incompatible', 'stale revision'),
    );
    renderControl();
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('版本不一致');
    expect(screen.getByRole('button', { name: '刷新页面' })).toBeVisible();
    expect(screen.queryByText('已确认对应 API')).not.toBeInTheDocument();
  });
  it.each(['version', 'contentRevision', 'fingerprint'] as const)(
    'closes on source %s change and ignores old completion',
    async (field) => {
      const pending = deferred();
      vi.spyOn(apiPartitionLoader, 'load').mockReturnValue(pending.promise);
      const f = renderControl();
      open();
      f.rerender(
        <ApiAlternatives
          {...f.props}
          context={{ ...f.context, [field]: 'changed' }}
        />,
      );
      await act(async () => pending.resolve(f.partition));
      expect(screen.queryByText('已确认对应 API')).not.toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    },
  );
  it('uses an accessible mobile dialog and closes the parent navigation on selection', async () => {
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(
      correspondenceFixture().partition,
    );
    const f = renderControl('mobile');
    open();
    expect(
      await screen.findByRole('dialog', { name: 'score' }),
    ).toHaveAccessibleDescription('查看当前 API 的其他平台文档');
    fireEvent.click(await screen.findByRole('link', { name: /Android score/ }));
    expect(f.onSelectPath).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });
});

describe('complete product platform selector', () => {
  const platforms = zhCNApiReferenceCards.all.filter(
    (entry) => entry.productId === 'rtc',
  );
  function renderCatalog(context = correspondenceFixture('pending').context) {
    return render(
      <ApiAlternatives
        context={context}
        platforms={platforms}
        currentPlatform="C++ (全平台)"
        mode="desktop"
        onSelectPath={vi.fn()}
      >
        <span>C++ (全平台)</span>
      </ApiAlternatives>,
    );
  }
  function openCatalog() {
    fireEvent.click(
      screen.getByRole('button', { name: /C\+\+ \(全平台\).*切换平台/ }),
    );
  }
  it('shows the entire product catalog, including long-name and shared-icon platforms', async () => {
    const fixture = correspondenceFixture('pending');
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(fixture.partition);
    renderCatalog(fixture.context);
    openCatalog();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Electron for 统信 OS 概览' }),
    ).toHaveAttribute('href', '/api-reference/rtc/electron/tongxin-api');
    expect(screen.getByRole('link', { name: 'React 概览' })).toHaveAttribute(
      'href',
      '/api-reference/rtc/react-sdk/overview',
    );
    expect(screen.getByRole('link', { name: 'Web 概览' })).toHaveAttribute(
      'href',
      '/api-reference/rtc/web/overview',
    );
    expect(
      screen.getByRole('link', { name: 'RESTful API API 参考' }),
    ).toHaveAttribute('href', '/api-reference/api-ref/rtc');
    expect(document.querySelector('[aria-current="true"]')).toHaveTextContent(
      'C++ (全平台)',
    );
    expect(screen.getAllByRole('link')).toHaveLength(platforms.length - 1);
    await waitFor(() =>
      expect(screen.queryByRole('status')).not.toBeInTheDocument(),
    );
  });
  it('keeps the legacy selector compact and separates service API entrances', () => {
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(
      correspondenceFixture('pending').partition,
    );
    renderCatalog();
    openCatalog();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: '切换平台' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('17 个平台与接口')).not.toBeInTheDocument();
    const sdkLink = screen.getByRole('link', { name: 'Android 概览' });
    const restLink = screen.getByRole('link', { name: 'RESTful API API 参考' });
    expect(sdkLink.parentElement).not.toBe(restLink.parentElement);
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      expect.arrayContaining([
        'Android概览',
        'iOS概览',
        'Electron for 统信 OS概览',
      ]),
    );
  });
  it('closes when the selected platform is chosen without navigating away', async () => {
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(
      correspondenceFixture('pending').partition,
    );
    renderCatalog();
    openCatalog();
    fireEvent.click(screen.getByRole('button', { name: 'C++ (全平台)' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: '切换平台' }),
      ).not.toBeInTheDocument(),
    );
  });
  it('keeps all platform entrances available while the API reader initializes', () => {
    reading.current = { status: 'initializing' };
    const load = vi.spyOn(apiPartitionLoader, 'load');
    renderCatalog();
    openCatalog();
    expect(screen.getByRole('link', { name: 'Flutter 概览' })).toBeVisible();
    expect(load).not.toHaveBeenCalled();
  });
  it('works on platforms with no member correspondence context without fetching the index', () => {
    const load = vi.spyOn(apiPartitionLoader, 'load');
    render(
      <ApiAlternatives
        platforms={platforms}
        currentPlatform="Web"
        mode="desktop"
        onSelectPath={vi.fn()}
      >
        <span>Web</span>
      </ApiAlternatives>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Web.*切换平台/ }));
    expect(screen.getByRole('link', { name: 'Android 概览' })).toHaveAttribute(
      'href',
      '/api-reference/rtc/android/rtc-api-overview',
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
  });
  it('uses reviewed method targets alongside explicitly labeled overview entrances', async () => {
    const fixture = correspondenceFixture();
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(fixture.partition);
    renderCatalog(fixture.context);
    openCatalog();
    const target = await screen.findByRole('link', {
      name: /score 对应 API.*v4.7.1/,
    });
    expect(target).toHaveAttribute(
      'href',
      '/api-reference/rtc/android/network#api_engine_score',
    );
    expect(
      screen.queryByRole('link', { name: 'Android 概览' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Flutter 概览' })).toHaveAttribute(
      'href',
      '/api-reference/rtc/flutter/rtc-api-overview',
    );
  });
  it('preserves external SDK catalog destinations as native external links', () => {
    const load = vi.spyOn(apiPartitionLoader, 'load');
    render(
      <ApiAlternatives
        platforms={zhCNApiReferenceCards.all.filter(
          (entry) => entry.productId === 'im',
        )}
        currentPlatform="Web"
        mode="desktop"
        onSelectPath={vi.fn()}
      >
        <span>Web</span>
      </ApiAlternatives>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Web.*切换平台/ }));
    const target = screen.getByRole('link', { name: /Android.*外部文档/ });
    expect(target).toHaveAttribute(
      'href',
      'https://im.shengwang.cn/docs/sdk/android/api_reference_overview.html',
    );
    expect(target).toHaveAttribute('target', '_blank');
    expect(target).toHaveAttribute('rel', 'noopener noreferrer');
    expect(load).not.toHaveBeenCalled();
  });
  it('keeps explicit platform browsing usable after a lookup failure', async () => {
    vi.spyOn(apiPartitionLoader, 'load').mockRejectedValue(
      new Error('offline'),
    );
    renderCatalog();
    openCatalog();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '仍可选择平台概览',
    );
    expect(screen.getByRole('link', { name: 'Android 概览' })).toBeVisible();
  });
});
