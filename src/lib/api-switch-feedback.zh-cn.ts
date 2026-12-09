import type { ApiReferenceCardEntry } from './api-reference-cards-data.zh-cn';
import {
  type ApiReferenceContext,
  sharedApiDestination,
} from './api-reference-context.zh-cn';
import { toCnContentSearchUrl } from './search/cn-search-urls.mjs';

export type ApiSwitchSelection = {
  kind: 'overview' | 'shared';
  catalog: ApiReferenceCardEntry;
  targetUrl: string;
  correspondenceReady?: boolean;
};

export type ApiSwitchNotice = {
  title: string;
  description: string;
  platformId: string;
};

export type PendingApiSwitch = {
  kind: ApiSwitchSelection['kind'];
  targetUrl: string;
  targetCatalogHref: string;
  notice: ApiSwitchNotice;
};

/** Feedback describes confirmed navigation results, never SDK feature support. */
export function prepareApiSwitchFeedback(
  context: ApiReferenceContext | undefined,
  selection: ApiSwitchSelection,
  sourceTitle?: string,
): PendingApiSwitch | undefined {
  const target = context?.catalogs.find(
    (entry) =>
      entry.href === selection.catalog.href &&
      entry.productId === context.productId,
  );
  if (
    !context ||
    !target?.href.startsWith('/zh-CN/') ||
    context.navigationCatalog?.href === target.href
  )
    return undefined;

  if (selection.kind === 'shared') {
    if (
      selection.targetUrl !== context.pageUrl ||
      !sharedApiDestination(context, target.href)
    )
      return undefined;
    const label =
      target.solutionTitle &&
      target.solutionId !== context.navigationCatalog?.solutionId
        ? `${target.solutionTitle} · ${target.platform}`
        : target.platform;
    return {
      kind: 'shared',
      targetUrl: context.pageUrl,
      targetCatalogHref: target.href,
      notice: {
        title: `已切换至 ${label} 目录`,
        description:
          context.articleCatalog?.apiType === 'restful-api'
            ? '当前服务端文档为各平台共用'
            : '当前文档为各平台共用',
        platformId: target.platformId,
      },
    };
  }

  if (
    target.apiType === 'restful-api' ||
    selection.targetUrl !== target.href ||
    context.pageUrl === context.navigationCatalog?.href
  )
    return undefined;
  return {
    kind: 'overview',
    targetUrl: target.href,
    targetCatalogHref: target.href,
    notice: {
      title: `已打开 ${target.platform} API ${target.apiType === 'client-api' ? '概览' : '参考'}`,
      description: selection.correspondenceReady
        ? sourceTitle
          ? `未找到「${sourceTitle}」的对应章节`
          : '未找到当前章节的对应文档'
        : '暂时无法定位当前章节的对应文档',
      platformId: target.platformId,
    },
  };
}

export function matchesApiSwitchDestination(
  pending: PendingApiSwitch,
  href: string,
) {
  const url = new URL(href, 'https://docs.invalid');
  if (toCnContentSearchUrl(url.pathname) !== pending.targetUrl) return false;
  if (pending.kind === 'overview') return true;
  const catalogs = url.searchParams.getAll('apiCatalog');
  return catalogs.length === 1 && catalogs[0] === pending.targetCatalogHref;
}
