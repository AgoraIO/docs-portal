'use client';

import { Link } from '@tanstack/react-router';
import {
  ArrowLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FileSearchIcon,
  RefreshCwIcon,
} from 'lucide-react';
import {
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  getPlatformIconSrc,
  isMonochromePlatformIcon,
} from '@/components/docs-overview/platform-icon-src';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  ApiLookupError,
  apiPartitionLoader,
  resolveApiAlternatives,
} from '@/lib/api-correspondence/client';
import type { ApiPageNavigationContext } from '@/lib/api-correspondence/page-navigation';
import type { ApiPageContext } from '@/lib/api-correspondence/types';
import { resolveZhCnApiReferenceEntry } from '@/lib/api-reference-breadcrumb';
import type { ApiReferenceCardEntry } from '@/lib/api-reference-cards-data.zh-cn';
import type { ApiReferenceContext } from '@/lib/api-reference-context.zh-cn';
import { cn } from '@/lib/cn';
import type { DocsSidebarHeader } from '@/lib/docs-nav-scope';
import { ApiPlatformList } from './ApiPlatformList';
import {
  type ApiReadingStore,
  createApiReadingStore,
  useApiReadingStore,
} from './ApiReadingContext';
import { ApiVersionList } from './ApiVersionList';

type Result = ReturnType<typeof resolveApiAlternatives>;
type State =
  | { kind: 'overview' }
  | { kind: 'unconfirmed'; anchor: string }
  | { kind: 'loading'; anchor: string }
  | { kind: 'ready'; anchor: string; result: Result }
  | { kind: 'error'; anchor: string; incompatible: boolean };

function focusCurrentSelection(event: Event) {
  if (!(event.target instanceof HTMLElement)) return;
  const current = event.target.querySelector<HTMLElement>(
    '[aria-current="true"]',
  );
  if (!current) return;
  event.preventDefault();
  current.focus({ preventScroll: true });
}

export function ApiAlternatives({
  context,
  mode,
  onSelectPath,
  children,
  platforms = [],
  currentPlatform,
  pageNavigation,
  platformVersions,
  sourceUrl,
  navigationContext,
  presentation = 'popover',
  triggerVariant = 'ghost',
  navigationTrigger = false,
  versionSwitcher,
}: {
  context?: ApiPageContext;
  mode: 'desktop' | 'mobile';
  onSelectPath: () => void;
  children?: ReactNode;
  platforms?: ApiReferenceCardEntry[];
  currentPlatform?: string;
  pageNavigation?: ApiPageNavigationContext;
  platformVersions?: Record<string, string>;
  sourceUrl?: string;
  navigationContext?: ApiReferenceContext;
  presentation?: 'popover' | 'sheet';
  triggerVariant?: 'ghost' | 'outline';
  navigationTrigger?: boolean;
  versionSwitcher?: DocsSidebarHeader['versionSwitcher'];
}) {
  const store = useApiReadingStore();
  const fallbackStore = useMemo(
    () => store ?? createApiReadingStore(),
    [store],
  );
  const sourceIdentity = context
    ? `${context.url}|${context.sourcePath}|${context.hasReviewedAlternatives}|${context.scope}|${context.version}|${context.schemaVersion}|${context.contentRevision}|${context.fingerprint}`
    : platforms.find((entry) => entry.platform === currentPlatform)?.href;
  const sourceKey = `${navigationContext?.navigationCatalog?.href}|${sourceUrl}|${sourceIdentity}|${pageNavigation?.sourceUrl}|${pageNavigation?.contentRevision}|${pageNavigation?.sourceFingerprint}|${pageNavigation?.state}|${JSON.stringify(platformVersions ?? {})}|${JSON.stringify(versionSwitcher ?? {})}`;
  return (context && store) || platforms.length ? (
    <ApiAlternativesControl
      key={sourceKey}
      sourceKey={sourceKey}
      navigationContext={navigationContext}
      presentation={presentation}
      triggerVariant={triggerVariant}
      navigationTrigger={navigationTrigger}
      versionSwitcher={versionSwitcher}
      context={context}
      store={store ?? fallbackStore}
      mode={mode}
      onSelectPath={onSelectPath}
      platforms={platforms}
      currentPlatform={currentPlatform}
      currentCatalogHref={
        navigationContext?.navigationCatalog?.href ??
        resolveZhCnApiReferenceEntry(
          sourceUrl ?? context?.url ?? pageNavigation?.sourceUrl ?? '',
        )?.href
      }
      pageNavigation={pageNavigation}
      platformVersions={platformVersions}
    >
      {children}
    </ApiAlternativesControl>
  ) : (
    (children ?? null)
  );
}
function ApiAlternativesControl({
  context,
  store,
  mode,
  onSelectPath,
  children,
  platforms,
  currentPlatform,
  pageNavigation,
  platformVersions,
  sourceKey,
  currentCatalogHref,
  navigationContext,
  presentation,
  triggerVariant,
  navigationTrigger,
  versionSwitcher,
}: {
  sourceKey: string;
  navigationContext?: ApiReferenceContext;
  presentation: 'popover' | 'sheet';
  triggerVariant: 'ghost' | 'outline';
  navigationTrigger: boolean;
  versionSwitcher?: DocsSidebarHeader['versionSwitcher'];
  currentCatalogHref?: string;
  context?: ApiPageContext;
  store: ApiReadingStore;
  mode: 'desktop' | 'mobile';
  onSelectPath: () => void;
  children?: ReactNode;
  platforms: ApiReferenceCardEntry[];
  currentPlatform?: string;
  pageNavigation?: ApiPageNavigationContext;
  platformVersions?: Record<string, string>;
}) {
  const reading = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const [open, setOpen] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const versionTriggerRef = useRef<HTMLButtonElement>(null);
  const restoreVersionFocus = useRef(false);
  const currentVersion =
    versionSwitcher?.presentation !== 'tabs'
      ? versionSwitcher?.versions.find(
          (version) => version.id === versionSwitcher.currentId,
        )
      : undefined;
  useEffect(() => {
    if (open && !showVersions && restoreVersionFocus.current) {
      restoreVersionFocus.current = false;
      versionTriggerRef.current?.focus();
    }
  }, [open, showVersions]);
  function returnToPlatforms() {
    restoreVersionFocus.current = true;
    setShowVersions(false);
  }
  const [state, setState] = useState<State>({ kind: 'overview' });
  // A new open generation also distinguishes same-key retries and late failures.
  const generation = useRef(0);
  const isOpen = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeIfHidden = () => {
      if (triggerRef.current?.getClientRects().length) return;
      isOpen.current = false;
      generation.current++;
      setOpen(false);
    };
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(closeIfHidden);
    if (triggerRef.current) observer?.observe(triggerRef.current);
    window.addEventListener('resize', closeIfHidden);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', closeIfHidden);
    };
  }, [open]);
  // Reset the opened-for snapshot whenever the source identity changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: source identity invalidates the whole request lifecycle.
  useEffect(() => {
    generation.current++;
    isOpen.current = false;
    setOpen(false);
    setState({ kind: 'overview' });
    return () => {
      generation.current++;
      isOpen.current = false;
    };
  }, [sourceKey]);
  async function lookup(anchor: string) {
    if (!context) return;
    const request = ++generation.current;
    setState({ kind: 'loading', anchor });
    try {
      const partition = await apiPartitionLoader.load(context);
      const result = resolveApiAlternatives(partition, context, anchor);
      if (isOpen.current && generation.current === request)
        setState({ kind: 'ready', anchor, result });
    } catch (error) {
      if (isOpen.current && generation.current === request)
        setState({
          kind: 'error',
          anchor,
          incompatible:
            error instanceof ApiLookupError && error.kind === 'incompatible',
        });
    }
  }
  function onOpenChange(next: boolean) {
    if (!next) {
      isOpen.current = false;
      generation.current++;
      setOpen(false);
      setShowVersions(false);
      restoreVersionFocus.current = false;
      return;
    }
    const current = store.readNow();
    if (
      current.status === 'initializing' &&
      (!platforms.length ||
        (context && context.hasReviewedAlternatives !== false))
    )
      return;
    isOpen.current = true;
    setShowVersions(false);
    restoreVersionFocus.current = false;
    setOpen(true);
    if (context && current.status === 'ready' && current.member) {
      if (context.hasReviewedAlternatives === false)
        setState({ kind: 'unconfirmed', anchor: current.member });
      else void lookup(current.member);
    } else setState({ kind: 'overview' });
  }
  function navigate() {
    isOpen.current = false;
    generation.current++;
    setOpen(false);
    setShowVersions(false);
    restoreVersionFocus.current = false;
    onSelectPath();
  }
  const title =
    state.kind === 'overview'
      ? '浏览其他平台 API'
      : (context?.members.find((member) => member.anchor === state.anchor)
          ?.name ?? '当前 API');
  const actionLabel = platforms.length
    ? currentVersion
      ? '切换平台与版本'
      : '切换平台'
    : reading.status === 'initializing'
      ? '正在识别当前 API'
      : reading.member
        ? '查看其他平台'
        : '浏览其他平台 API';
  const trigger = (
    <Button
      ref={triggerRef}
      variant={triggerVariant}
      size="sm"
      disabled={
        reading.status === 'initializing' &&
        (!platforms.length ||
          (!!context && context.hasReviewedAlternatives !== false))
      }
      className={cn(
        'h-auto min-h-8 w-fit max-w-full justify-start gap-1.5 whitespace-normal px-0 py-1 text-xs font-medium text-muted-foreground',
        children &&
          triggerVariant === 'ghost' &&
          !navigationTrigger &&
          '-ml-1.5 px-1.5 text-left',
        triggerVariant === 'outline' && 'px-3 text-[13px]',
        mode === 'mobile' && 'min-h-11',
        navigationTrigger &&
          'gap-2 px-0 py-2 text-left text-[13px] hover:bg-transparent has-[>svg]:px-0',
      )}
      aria-label={children ? undefined : actionLabel}
      title={actionLabel}
    >
      {children ? (
        <>
          {children}
          <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
          <span className="sr-only">，{actionLabel}</span>
        </>
      ) : (
        <>
          <ArrowLeftRightIcon aria-hidden="true" />
          {actionLabel}
        </>
      )}
    </Button>
  );
  const content = (
    <>
      {state.kind === 'loading' ? (
        <p role="status" className="px-3 py-5 text-sm text-muted-foreground">
          正在查找对应文档…
        </p>
      ) : null}
      {state.kind === 'error' ? (
        <div role="alert" className="flex flex-col gap-3 px-3 py-4">
          <p className="text-sm text-muted-foreground">
            {state.incompatible
              ? '文档与对应数据版本不一致，请刷新页面。'
              : '对应关系暂时无法加载，请重试。'}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() => {
              if (state.incompatible) window.location.reload();
              else {
                if (context) apiPartitionLoader.clear(context);
                void lookup(state.anchor);
              }
            }}
          >
            <RefreshCwIcon aria-hidden="true" />
            {state.incompatible ? '刷新页面' : '重试'}
          </Button>
        </div>
      ) : null}
      {state.kind === 'ready' ? (
        <>
          {state.result.exact.length > 0 ? (
            <TargetGroup
              title="已确认对应 API"
              targets={state.result.exact}
              scopes={context?.scopes ?? []}
              onSelect={navigate}
            />
          ) : null}
          {state.result.exact.length === 0 ? (
            <div className="flex flex-col gap-2 px-3 py-4">
              <FileSearchIcon
                aria-hidden="true"
                className="size-5 text-muted-foreground"
              />
              <p className="text-sm font-medium">暂无已确认的对应文档</p>
              <p className="text-xs leading-5 text-muted-foreground">
                对应关系尚未确认，不代表其他 SDK
                一定没有此能力。你仍可从下方概览继续查阅。
              </p>
            </div>
          ) : null}
          {state.result.unconfirmed.length > 0 ? (
            <p className="px-3 pb-3 text-xs leading-5 text-muted-foreground">
              尚未确认：
              {state.result.unconfirmed.map((scope) => scope.label).join('、')}
            </p>
          ) : null}
          {state.result.related.length > 0 ? (
            <TargetGroup
              title="相关 API · 请先确认差异"
              targets={state.result.related}
              scopes={context?.scopes ?? []}
              onSelect={navigate}
            />
          ) : null}
        </>
      ) : null}
      {state.kind === 'unconfirmed' ? (
        <p className="px-3 py-4 text-sm text-muted-foreground">
          暂无已确认的对应文档。对应关系尚未确认，不代表其他 SDK
          一定没有此能力。
        </p>
      ) : null}
      {state.kind === 'overview' ? (
        <p className="px-3 py-4 text-sm leading-6 text-muted-foreground">
          当前阅读位置没有确定的 API
          成员。以下入口浏览各平台概览，不会定位到同一方法。
        </p>
      ) : null}
      <footer className="flex flex-col gap-2 border-t border-border px-3 py-3">
        <p className="text-xs text-muted-foreground">其他查阅入口</p>
        {(context?.scopes ?? [])
          .filter((scope) => scope.id !== context?.scope)
          .map((scope) => (
            <Link
              key={scope.id}
              to={scope.overview}
              params={{}}
              search={{}}
              onClick={navigate}
              className="flex min-h-11 items-center justify-between gap-2 rounded-md px-1 text-xs hover:bg-accent"
            >
              <span>{scope.label} API 概览</span>
              <span className="shrink-0 text-muted-foreground">
                {scope.version}
              </span>
            </Link>
          ))}
        <p className="text-[11px] leading-5 text-muted-foreground">
          概览入口不自动替代当前 API 的精确目标。
        </p>
      </footer>
    </>
  );
  const catalogFeedback =
    state.kind === 'error' ? (
      <div
        role="alert"
        className="flex items-start gap-2 px-3 pt-3 text-xs leading-5 text-muted-foreground"
      >
        <span>
          {state.incompatible
            ? '文档与对应数据版本不一致，请刷新页面。'
            : '对应 API 暂时无法加载，仍可切换平台页面。'}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (state.incompatible) window.location.reload();
            else if (context) {
              apiPartitionLoader.clear(context);
              void lookup(state.anchor);
            }
          }}
        >
          {state.incompatible ? '刷新页面' : '重试'}
        </Button>
      </div>
    ) : null;
  const platformContent = platforms.length ? (
    <>
      {state.kind === 'loading' ? (
        <p role="status" className="sr-only">
          正在查找 {title} 的对应 API…
        </p>
      ) : null}
      {pageNavigation && pageNavigation.state !== 'ready' ? (
        <p
          role="status"
          className="px-3 py-2 text-xs leading-5 text-muted-foreground"
        >
          {pageNavigation.state === 'incompatible'
            ? '页面切换数据已过期，请刷新页面。以下入口为各平台当前版概览。'
            : '当前页不在当前版本的页面对应范围内。以下入口为各平台当前版概览。'}
        </p>
      ) : null}
      <ApiPlatformList
        open={open}
        platforms={platforms}
        currentPlatform={currentPlatform}
        currentCatalogHref={currentCatalogHref}
        navigationContext={navigationContext}
        pageNavigation={pageNavigation}
        platformVersions={platformVersions}
        mode={mode}
        result={state.kind === 'ready' ? state.result : undefined}
        onSelect={navigate}
        feedback={catalogFeedback}
        pendingCatalogs={
          state.kind === 'loading'
            ? platforms
                .filter((entry) => entry.apiType !== 'restful-api')
                .map((entry) => entry.href)
            : []
        }
      />
    </>
  ) : (
    content
  );
  if (mode === 'mobile' && (!platforms.length || presentation === 'sheet'))
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent
          side="bottom"
          closeLabel="关闭"
          onOpenAutoFocus={focusCurrentSelection}
          className={cn(
            'max-h-[80dvh] gap-0 rounded-t-xl',
            navigationTrigger ? 'overflow-hidden' : 'overflow-y-auto',
            showVersions && 'h-[min(70dvh,35rem)] overflow-hidden',
          )}
          onEscapeKeyDown={(event) => {
            if (!showVersions) return;
            event.preventDefault();
            returnToPlatforms();
          }}
        >
          {platforms.length ? (
            <div
              aria-hidden="true"
              className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-border"
            />
          ) : null}
          <SheetHeader
            className={cn(
              'shrink-0 border-b border-border pr-12',
              platforms.length > 0 && 'pt-3 pb-3',
            )}
          >
            {showVersions ? (
              <div className="flex min-w-0 items-center gap-1">
                <Button
                  aria-label="返回平台选择"
                  autoFocus
                  className="-ml-2 size-11 shrink-0"
                  onClick={returnToPlatforms}
                  size="icon"
                  variant="ghost"
                >
                  <ArrowLeftIcon aria-hidden="true" className="size-4" />
                </Button>
                <div className="min-w-0">
                  <SheetTitle>选择版本</SheetTitle>
                  <SheetDescription className="[overflow-wrap:anywhere]">
                    {currentPlatform ?? navigationContext?.productTitle}
                  </SheetDescription>
                </div>
              </div>
            ) : platforms.length ? (
              <>
                <SheetTitle>
                  {navigationTrigger ? '选择 API 文档' : '切换平台'}
                </SheetTitle>
                <SheetDescription>
                  {navigationContext?.productTitle ?? '查看其他平台文档'}
                </SheetDescription>
              </>
            ) : (
              <>
                <SheetDescription>查看当前 API 的其他平台文档</SheetDescription>
                <SheetTitle className="break-words text-base">
                  {title}
                </SheetTitle>
              </>
            )}
          </SheetHeader>
          {showVersions && versionSwitcher ? (
            <ApiVersionList
              onSelect={navigate}
              versionSwitcher={versionSwitcher}
            />
          ) : (
            <div
              className={cn(
                navigationTrigger && 'overflow-y-auto overscroll-contain',
                platforms.length > 0 &&
                  'flex min-h-0 flex-1 flex-col px-1 pb-2',
              )}
            >
              {currentVersion ? (
                <div className="border-b border-border py-1">
                  <Button
                    aria-label={`选择版本，当前为 ${currentVersion.label}`}
                    className="min-h-12 w-full justify-between px-3 text-sm font-normal"
                    onClick={() => setShowVersions(true)}
                    ref={versionTriggerRef}
                    variant="ghost"
                  >
                    <span className="text-muted-foreground">版本</span>
                    <span className="ml-auto [overflow-wrap:anywhere]">
                      {currentVersion.label}
                    </span>
                    <ChevronRightIcon aria-hidden="true" className="size-4" />
                  </Button>
                </div>
              ) : null}
              {platformContent}
            </div>
          )}
        </SheetContent>
      </Sheet>
    );
  return (
    <Popover open={open} onOpenChange={onOpenChange} modal={mode === 'mobile'}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        onOpenAutoFocus={focusCurrentSelection}
        align="start"
        sideOffset={6}
        collisionPadding={12}
        aria-label={platforms.length ? '切换平台' : undefined}
        className={cn(
          'max-h-[75dvh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-lg p-0',
          platforms.length > 0 &&
            'flex max-h-[min(75dvh,var(--radix-popover-content-available-height))] w-64 flex-col overflow-hidden',
        )}
      >
        {!platforms.length ? (
          <header className="flex shrink-0 flex-col gap-1 border-b border-border px-3 py-3">
            <p className="text-[11px] font-normal text-muted-foreground">
              查看当前 API 的其他平台文档
            </p>
            <h2 className="break-words text-sm font-semibold">{title}</h2>
          </header>
        ) : null}
        {platformContent}
      </PopoverContent>
    </Popover>
  );
}
function TargetGroup({
  title,
  targets,
  scopes,
  onSelect,
}: {
  title: string;
  targets: Result['exact'];
  scopes: ApiPageContext['scopes'];
  onSelect: () => void;
}) {
  return (
    <section className="border-t border-border first:border-t-0">
      <h3 className="px-3 pt-3 pb-1 text-[11px] font-medium text-muted-foreground">
        {title}
      </h3>
      <div className="px-1 pb-1">
        {targets.map((target) => {
          const scope = scopes.find(
            (scope) => scope.id === target.member.scope,
          );
          if (!scope) return null;
          const icon = getPlatformIconSrc(scope.icon);
          return (
            <Link
              key={target.target}
              to={target.href.split('#')[0]}
              hash={target.member.anchor}
              params={{}}
              search={{}}
              onClick={onSelect}
              preload="intent"
              className="flex min-h-11 items-start gap-2 rounded-md px-2 py-2.5 hover:bg-accent"
            >
              <img
                alt=""
                src={icon}
                referrerPolicy="no-referrer"
                className={cn(
                  'mt-0.5 size-4 shrink-0',
                  isMonochromePlatformIcon(icon) && 'dark:invert',
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="text-sm font-medium">{scope.label}</span>
                <span className="block break-words text-xs leading-5 text-muted-foreground">
                  {target.member.name}
                </span>
                {target.difference ? (
                  <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                    {target.difference}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 text-[11px] leading-5 text-muted-foreground">
                {target.member.version}
              </span>
              <ArrowUpRightIcon
                aria-hidden="true"
                className="mt-0.5 size-3 shrink-0 text-muted-foreground"
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
