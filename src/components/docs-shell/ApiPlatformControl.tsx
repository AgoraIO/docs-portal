'use client';

import {
  getPlatformIconSrc,
  isMonochromePlatformIcon,
} from '@/components/docs-overview/platform-icon-src';
import { zhCNApiReferenceCards } from '@/lib/api-reference-cards-data.zh-cn';
import { cn } from '@/lib/cn';
import type { DocsSidebarHeader } from '@/lib/docs-nav-scope';
import type { AppLocale } from '@/lib/i18n/i18n-config';
import { ApiAlternatives } from './ApiAlternatives';

const noSelectionCallback = () => {};

/** Bind every entry point to the same catalogs, publication data and reading store. */
export function ApiPlatformControl({
  header,
  locale,
  mode,
  sourceUrl,
  onSelectPath = noSelectionCallback,
  presentation = 'popover',
  triggerVariant = 'ghost',
  placement = 'sidebar',
  versionSwitcher,
}: {
  header: DocsSidebarHeader;
  locale: AppLocale;
  mode: 'desktop' | 'mobile';
  sourceUrl?: string;
  onSelectPath?: () => void;
  presentation?: 'popover' | 'sheet';
  triggerVariant?: 'ghost' | 'outline';
  placement?: 'sidebar' | 'navigation';
  versionSwitcher?: DocsSidebarHeader['versionSwitcher'];
}) {
  const navigation = locale === 'zh-CN' ? header.apiNavigation : undefined;
  const platform = navigation
    ? navigation.navigationCatalog && {
        id: navigation.navigationCatalog.platformId,
        label: navigation.navigationCatalog.platform,
      }
    : header.platform;
  const icon = platform ? getPlatformIconSrc(platform.id) : undefined;
  const currentVersion =
    placement === 'navigation' && versionSwitcher?.presentation !== 'tabs'
      ? versionSwitcher?.versions.find(
          (version) => version.id === versionSwitcher.currentId,
        )
      : undefined;
  const platforms =
    navigation?.catalogs ??
    (locale === 'zh-CN' && platform
      ? zhCNApiReferenceCards.all.filter(
          (entry) => entry.product === header.productTitle,
        )
      : []);
  return (
    <ApiAlternatives
      sourceUrl={sourceUrl}
      navigationContext={navigation}
      context={header.apiContext}
      pageNavigation={header.apiPageNavigation}
      platformVersions={header.platformVersions}
      mode={mode}
      onSelectPath={onSelectPath}
      platforms={platforms}
      currentPlatform={platform?.label}
      presentation={presentation}
      triggerVariant={triggerVariant}
      navigationTrigger={placement === 'navigation'}
      versionSwitcher={currentVersion ? versionSwitcher : undefined}
    >
      {platform && icon ? (
        <span
          className={cn(
            'flex min-w-0 flex-1 items-start gap-1.5 leading-[18px] font-medium text-muted-foreground',
            triggerVariant === 'outline' || placement === 'navigation'
              ? 'text-left text-[13px]'
              : 'text-[12px]',
          )}
          title={platform.label}
        >
          <img
            alt=""
            src={icon}
            referrerPolicy="no-referrer"
            className={cn(
              'mt-px size-4 shrink-0',
              isMonochromePlatformIcon(icon) && 'dark:invert',
            )}
          />
          <span
            className={cn(
              'min-w-0 [overflow-wrap:anywhere]',
              triggerVariant === 'outline' && 'text-balance',
            )}
          >
            {platform.label}
          </span>
        </span>
      ) : navigation ? (
        <span className="text-xs font-medium text-muted-foreground">
          {navigation.applicableCatalogHrefs.length > 1
            ? '各平台通用'
            : '选择平台'}
        </span>
      ) : null}
      {currentVersion ? (
        <span className="shrink-0 text-xs font-normal text-muted-foreground">
          {currentVersion.label}
        </span>
      ) : null}
    </ApiAlternatives>
  );
}
