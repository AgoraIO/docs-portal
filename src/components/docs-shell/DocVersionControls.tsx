import { Link, useHydrated, useLocation } from '@tanstack/react-router';
import { CheckIcon, ChevronDownIcon, InfoIcon } from 'lucide-react';
import { type MouseEvent, useEffect, useState } from 'react';
import { Callout } from '@/components/Callout';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/cn';
import {
  getStoredDocVersionSelections,
  setDocVersionPreference,
} from '@/lib/doc-version-preference';
import {
  DOC_VERSION_SCOPES,
  type DocVersionScope,
  getDocVersionTarget,
  resolveDocVersion,
} from '@/lib/doc-versions';
import { DocVersionBadge, getDocVersionLabel } from './DocVersionBadge';
import { useDocVersionSelections } from './useDocVersionSelections';

type DocVersionProps = { activePath: string };
type DocVersionSelectorProps = DocVersionProps & {
  className?: string;
  compact?: boolean;
  onSelectPath?: () => void;
  scopeId?: string;
};

function saveSelection(
  event: MouseEvent<HTMLAnchorElement>,
  scopeId: string,
  versionId: string,
) {
  if (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  ) {
    setDocVersionPreference(scopeId, versionId);
    return true;
  }
  return false;
}

/** Only registered families have a selector; ordinary sidebars need no router context. */
export function DocVersionSelector({
  activePath,
  className,
  compact,
  onSelectPath,
  scopeId,
}: DocVersionSelectorProps) {
  const context = resolveDocVersion(activePath);
  const scope = scopeId
    ? DOC_VERSION_SCOPES.find((item) => item.id === scopeId)
    : context?.scope;
  if (!scope) return null;
  return (
    <RegisteredDocVersionSelector
      activePath={activePath}
      className={className}
      compact={compact}
      scope={scope}
      scopeId={scopeId}
      onSelectPath={onSelectPath}
    />
  );
}

function RegisteredDocVersionSelector({
  activePath,
  className,
  compact,
  scope,
  scopeId,
  onSelectPath,
}: DocVersionSelectorProps & {
  scope: DocVersionScope;
}) {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const selections = useDocVersionSelections(activePath);
  const version =
    scope.versions.find((item) => item.id === selections[scope.id]) ??
    scope.versions[0];
  const active = resolveDocVersion(activePath);
  const isCatalog =
    scopeId !== undefined &&
    (!active ||
      (active.scope.preferenceKey ?? active.scope.id) !==
        (scope.preferenceKey ?? scope.id));
  const currentHref = isCatalog
    ? scope.entryUrl
    : `${activePath}${location.hash ? `#${location.hash.replace(/^#/, '')}` : ''}`;
  const label = getDocVersionLabel(version);

  return (
    <div className={className} data-doc-version-selector>
      {!compact ? (
        <p className="mb-2 text-xs font-medium leading-5 text-muted-foreground">
          Documentation version
        </p>
      ) : null}
      <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={`Documentation: ${label}`}
            className={cn(
              'h-11 justify-between rounded-md text-[13px] text-foreground shadow-none data-[state=open]:bg-accent',
              compact
                ? 'w-auto gap-1 px-1.5 lg:h-7'
                : 'w-full gap-3 px-3 lg:h-10',
            )}
            size="sm"
            variant={compact ? 'ghost' : 'outline'}
          >
            <DocVersionBadge version={version} />
            <ChevronDownIcon
              aria-hidden="true"
              className="opacity-60"
              data-icon="inline-end"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align={compact ? 'end' : 'start'}
          aria-label={`Documentation versions for ${scope.label}`}
          className="w-(--radix-dropdown-menu-trigger-width) min-w-52 rounded-lg p-1"
        >
          <DropdownMenuGroup>
            {scope.versions.map((item) => {
              const target = getDocVersionTarget(currentHref, item.id);
              if (!target) return null;
              return (
                <DropdownMenuItem
                  asChild
                  className="min-h-11 cursor-pointer justify-between gap-3 rounded-md px-2.5 text-[13px] lg:min-h-8"
                  key={item.id}
                >
                  <Link
                    aria-current={
                      item.id === version.id
                        ? isCatalog
                          ? 'true'
                          : 'page'
                        : undefined
                    }
                    aria-label={getDocVersionLabel(item)}
                    onClick={(event) => {
                      if (saveSelection(event, scope.id, item.id)) {
                        setOpen(false);
                        if (isCatalog) event.preventDefault();
                        else onSelectPath?.();
                      }
                    }}
                    to={target.href}
                  >
                    <span className="flex min-w-0 flex-col items-start gap-1.5 py-1">
                      <DocVersionBadge version={item} />
                      {item.description ? (
                        <span className="text-xs text-muted-foreground">
                          {item.description}
                        </span>
                      ) : null}
                    </span>
                    {item.id === version.id ? (
                      <CheckIcon aria-hidden="true" className="size-4" />
                    ) : null}
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Owns neutral-entry restoration and the notice, independently of selector placement. */
export function DocVersionNotice({ activePath }: DocVersionProps) {
  const location = useLocation();
  const hydrated = useHydrated();
  const context = resolveDocVersion(activePath);
  const entryScope = DOC_VERSION_SCOPES.find(
    (item) => item.entryUrl === activePath,
  );

  useEffect(() => {
    if (!entryScope) return;
    const selected = getStoredDocVersionSelections(activePath)[entryScope.id];
    const target = getDocVersionTarget(activePath, selected);
    // Re-enter the deterministic release HTML so lazy MDX hydrates with its own payload.
    if (target) window.location.replace(target.href);
  }, [activePath, entryScope]);

  if (!context) return null;
  const { scope, version } = context;
  const fallback = new URLSearchParams(location.searchStr).has(
    'versionFallback',
  );
  // Prerendered HTML has no fragment. Match it on hydration so React then updates the native href.
  const currentHref =
    hydrated && location.hash
      ? `${activePath}#${location.hash.replace(/^#/, '')}`
      : activePath;
  const noticeVersion = scope.noticeVersion;
  const noticeTargetVersion = scope.versions.find(
    (item) => item.id === noticeVersion,
  );
  const noticeTarget =
    noticeVersion && noticeVersion !== version.id
      ? getDocVersionTarget(currentHref, noticeVersion)
      : undefined;
  const noticeTitle =
    version.status === 'legacy'
      ? 'Legacy documentation'
      : 'Preview documentation';

  return (
    <>
      {version.status ? (
        <Callout
          aria-label={noticeTitle}
          className="doc-version-callout"
          icon={
            <InfoIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-[color:var(--docs-info)]"
            />
          }
          role="note"
          title={noticeTitle}
          type="info"
        >
          {scope.statusMessage ??
            (version.status === 'legacy'
              ? `You’re reading the legacy ${scope.label} docs.`
              : `You’re reading the new ${scope.label} docs.`)}{' '}
          {noticeTarget && noticeVersion ? (
            <Link
              className="rounded-sm text-[color:var(--docs-info)] underline decoration-current/40 underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={(event) => saveSelection(event, scope.id, noticeVersion)}
              to={noticeTarget.href}
            >
              Switch to{' '}
              {noticeTargetVersion?.description ?? noticeTargetVersion?.label}.
            </Link>
          ) : null}
        </Callout>
      ) : null}
      {fallback ? (
        <p className="text-sm text-muted-foreground" role="status">
          No matching page in {version.label}. Showing its overview.
        </p>
      ) : null}
    </>
  );
}
