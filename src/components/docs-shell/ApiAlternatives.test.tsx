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
import {
  correspondenceFixture,
  pageNavigationFixture,
} from '@/lib/api-correspondence/test-fixtures';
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
    await screen.findByRole('link', { name: 'Android 概览' });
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
  it('keeps the legacy selector compact and separates service API entrances', async () => {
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
    const sdkLink = await screen.findByRole('link', { name: 'Android 概览' });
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
    renderCatalog({
      ...correspondenceFixture('pending').context,
      hasReviewedAlternatives: false,
    });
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
      '仍可切换平台页面',
    );
    expect(screen.getByRole('link', { name: 'Android 概览' })).toBeVisible();
  });
});

describe('member, corresponding page and overview hierarchy', () => {
  const platforms = zhCNApiReferenceCards.all.filter(
    (entry) => entry.productId === 'rtc',
  );
  function renderPage(
    sourcePlatform = 'macos',
    member?: ReturnType<typeof correspondenceFixture>,
  ) {
    const fixture = pageNavigationFixture(
      sourcePlatform,
      member ? 'network' : 'publishnsubscribe',
    );
    const label =
      sourcePlatform === 'macos'
        ? 'macOS'
        : sourcePlatform === 'android'
          ? 'Android'
          : 'C++ (全平台)';
    const props = {
      context: member?.context,
      pageNavigation: fixture.context,
      platforms,
      currentPlatform: label,
      mode: 'desktop' as const,
      onSelectPath: vi.fn(),
    };
    return {
      ...fixture,
      props,
      ...render(
        <ApiAlternatives {...props}>
          <span>{label}</span>
        </ApiAlternatives>,
      ),
    };
  }
  function openPage(label: string) {
    fireEvent.click(
      screen.getByRole('button', {
        name: (name) => name.startsWith(label) && name.includes('切换平台'),
      }),
    );
  }
  it('switches macOS publish/subscribe to the verified Android page without requiring member data', () => {
    const load = vi.spyOn(apiPartitionLoader, 'load');
    renderPage();
    openPage('macOS');
    const target = screen.getByRole('link', {
      name: 'Android 对应页 · v4.7.1',
    });
    expect(target).toHaveAttribute(
      'href',
      '/api-reference/rtc/android/publishnsubscribe',
    );
    expect(target).toHaveAttribute('title', '发布和订阅 · v4.7.1');
    expect(
      screen.queryByRole('link', { name: /Android 概览/ }),
    ).not.toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
  });
  it('switches back to the macOS page and shows the different target version', () => {
    renderPage('android');
    openPage('Android');
    expect(
      screen.getByRole('link', { name: 'macOS 对应页 · v4.7.0' }),
    ).toHaveAttribute('href', '/api-reference/rtc/macos/publishnsubscribe');
  });
  it('uses an explicitly versioned overview only when there is no corresponding page', () => {
    renderPage();
    openPage('macOS');
    expect(
      screen.getByRole('link', { name: 'Web 概览 · v4.24.10' }),
    ).toHaveAttribute('href', '/api-reference/rtc/web/overview');
  });
  it('retains corresponding-page navigation when member relationships are unconfirmed or unavailable', async () => {
    const member = correspondenceFixture('pending');
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(member.partition);
    renderPage('cpp-all-platforms', member);
    openPage('C++');
    expect(
      await screen.findByRole('link', { name: 'Android 对应页 · v4.7.1' }),
    ).toHaveAttribute('href', '/api-reference/rtc/android/network');
    await waitFor(() =>
      expect(screen.queryByRole('status')).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole('link', { name: 'Android 对应页 · v4.7.1' }),
    ).toBeVisible();
  });
  it('prioritizes an approved exact member destination over the corresponding category', async () => {
    const member = correspondenceFixture();
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(member.partition);
    renderPage('cpp-all-platforms', member);
    openPage('C++');
    const target = await screen.findByRole('link', {
      name: /Android score 对应 API.*v4.7.1/,
    });
    expect(target).toHaveAttribute(
      'href',
      '/api-reference/rtc/android/network#api_engine_score',
    );
    expect(
      screen.queryByRole('link', { name: 'Android 对应页 · v4.7.1' }),
    ).not.toBeInTheDocument();
  });
  it('keeps related APIs supplementary rather than silently replacing a corresponding page', async () => {
    const member = correspondenceFixture();
    member.partition.relations[0].relation = 'related';
    member.partition.relations[0].difference =
      'Different execution mode; inspect callback behavior.';
    vi.spyOn(apiPartitionLoader, 'load').mockResolvedValue(member.partition);
    renderPage('cpp-all-platforms', member);
    openPage('C++');
    expect(
      await screen.findByRole('link', { name: /Android score 相关 API/ }),
    ).toHaveTextContent('Different execution mode');
    expect(
      await screen.findByRole('link', { name: 'Android 对应页 · v4.7.1' }),
    ).toHaveAttribute('href', '/api-reference/rtc/android/network');
  });
  it('withholds stale page targets and explicitly offers current-version overviews', () => {
    const fixture = pageNavigationFixture();
    render(
      <ApiAlternatives
        platforms={platforms}
        currentPlatform="macOS"
        pageNavigation={{ ...fixture.context, state: 'incompatible' }}
        mode="desktop"
        onSelectPath={vi.fn()}
      >
        <span>macOS</span>
      </ApiAlternatives>,
    );
    openPage('macOS');
    expect(screen.getByRole('status')).toHaveTextContent('数据已过期');
    expect(
      screen.queryByRole('link', { name: /Android 对应页/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Android 概览 · v4.7.1' }),
    ).toHaveAttribute('href', '/api-reference/rtc/android/rtc-api-overview');
  });
  it('closes on page correspondence revision changes and ignores an earlier member request', async () => {
    const pending = deferred(),
      member = correspondenceFixture();
    vi.spyOn(apiPartitionLoader, 'load').mockReturnValue(pending.promise);
    const fixture = renderPage('cpp-all-platforms', member);
    openPage('C++');
    fixture.rerender(
      <ApiAlternatives
        {...fixture.props}
        pageNavigation={{ ...fixture.context, contentRevision: 'd'.repeat(64) }}
      >
        <span>C++ (全平台)</span>
      </ApiAlternatives>,
    );
    await act(async () => pending.resolve(member.partition));
    expect(
      screen.queryByRole('dialog', { name: '切换平台' }),
    ).not.toBeInTheDocument();
  });
});

it('closes a REST platform menu when history moves between same-product endpoints', async () => {
  const platforms = zhCNApiReferenceCards.all.filter(
    (entry) => entry.productId === 'conversational-ai',
  );
  const props = {
    platforms,
    currentPlatform: 'RESTful API',
    mode: 'desktop' as const,
    onSelectPath: vi.fn(),
  };
  const view = render(
    <ApiAlternatives
      {...props}
      sourceUrl="/zh-CN/api-reference/api-ref/conversational-ai/join"
    >
      <span>RESTful API</span>
    </ApiAlternatives>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: /RESTful API.*切换平台/ }),
  );
  expect(await screen.findByRole('dialog', { name: '切换平台' })).toBeVisible();
  view.rerender(
    <ApiAlternatives
      {...props}
      sourceUrl="/zh-CN/api-reference/api-ref/conversational-ai/leave"
    >
      <span>RESTful API</span>
    </ApiAlternatives>,
  );
  expect(
    screen.queryByRole('dialog', { name: '切换平台' }),
  ).not.toBeInTheDocument();
});

it('does not navigate to a category when a fast selection precedes an approved member response', async () => {
  const pending = deferred(),
    member = correspondenceFixture(),
    page = pageNavigationFixture('cpp-all-platforms', 'network');
  vi.spyOn(apiPartitionLoader, 'load').mockReturnValue(pending.promise);
  const onSelectPath = vi.fn();
  render(
    <ApiAlternatives
      context={member.context}
      platforms={zhCNApiReferenceCards.all.filter((e) => e.productId === 'rtc')}
      pageNavigation={page.context}
      currentPlatform="C++ (全平台)"
      mode="desktop"
      onSelectPath={onSelectPath}
    >
      <span>C++ (全平台)</span>
    </ApiAlternatives>,
  );
  fireEvent.click(screen.getByRole('button', { name: /C\+\+.*切换平台/ }));
  const android = screen.getByText('Android').closest('a,button');
  if (!android) throw Error('No Android choice');
  fireEvent.click(android);
  expect(onSelectPath).not.toHaveBeenCalled();
  await act(async () => pending.resolve(member.partition));
  fireEvent.click(
    await screen.findByRole('link', { name: /Android score 对应 API/ }),
  );
  expect(onSelectPath).toHaveBeenCalledOnce();
});

it('skips member lookup when the published manifest confirms no reviewed alternatives', () => {
  const f = correspondenceFixture('pending');
  const load = vi.spyOn(apiPartitionLoader, 'load');
  render(
    <ApiAlternatives
      context={{ ...f.context, hasReviewedAlternatives: false }}
      platforms={zhCNApiReferenceCards.all.filter((e) => e.productId === 'rtc')}
      currentPlatform="C++ (全平台)"
      mode="desktop"
      onSelectPath={vi.fn()}
    >
      <span>C++ (全平台)</span>
    </ApiAlternatives>,
  );
  fireEvent.click(screen.getByRole('button', { name: /C\+\+.*切换平台/ }));
  expect(screen.getByRole('link', { name: 'Android 概览' })).toBeVisible();
  expect(load).not.toHaveBeenCalled();
});

it('cannot offer a premature category while a reviewed source reader still initializes', () => {
  reading.current = { status: 'initializing' };
  const f = correspondenceFixture();
  const load = vi.spyOn(apiPartitionLoader, 'load');
  render(
    <ApiAlternatives
      context={{ ...f.context, hasReviewedAlternatives: true }}
      platforms={zhCNApiReferenceCards.all.filter((e) => e.productId === 'rtc')}
      currentPlatform="C++ (全平台)"
      mode="desktop"
      onSelectPath={vi.fn()}
    >
      <span>C++ (全平台)</span>
    </ApiAlternatives>,
  );
  const trigger = screen.getByRole('button', { name: /C\+\+.*切换平台/ });
  expect(trigger).toBeDisabled();
  fireEvent.click(trigger);
  expect(
    screen.queryByRole('link', { name: /Android/ }),
  ).not.toBeInTheDocument();
  expect(load).not.toHaveBeenCalled();
});

it('closes a desktop portal when a responsive resize hides its trigger', () => {
  render(
    <ApiAlternatives
      platforms={zhCNApiReferenceCards.all.filter((e) => e.productId === 'rtc')}
      currentPlatform="Android"
      mode="desktop"
      onSelectPath={vi.fn()}
    >
      <span>Android</span>
    </ApiAlternatives>,
  );
  const trigger = screen.getByRole('button', { name: /Android.*切换平台/ });
  fireEvent.click(trigger);
  expect(screen.getByRole('dialog', { name: '切换平台' })).toBeInTheDocument();
  vi.spyOn(trigger, 'getClientRects').mockReturnValue(
    [] as unknown as DOMRectList,
  );
  fireEvent(window, new Event('resize'));
  expect(
    screen.queryByRole('dialog', { name: '切换平台' }),
  ).not.toBeInTheDocument();
});
