'use client';

import { Link, useHydrated, useLocation } from '@tanstack/react-router';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
} from 'lucide-react';
import {
  type AnchorHTMLAttributes,
  createContext,
  forwardRef,
  type MouseEvent,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/cn';
import {
  getDocVersionCatalogPages,
  getDocVersionCatalogScope,
} from '@/lib/doc-version-navigation';
import type { DocVersionScope } from '@/lib/doc-versions';
import {
  isSidebarPageActive,
  resolveSidebarActiveSearch,
} from '@/lib/docs-sidebar-context';
import type { DocsSidebarNode } from '@/lib/docs-tree';
import { getOpenApiMethodBadgeClassName } from '@/lib/openapi/method-badge';
import { publicPath } from '@/lib/public-path';
import { DocsSidebarEndpointLabel } from './DocsSidebarEndpointLabel';
import { DocVersionSelector } from './DocVersionControls';
import { useDocVersionSelections } from './useDocVersionSelections';

type SidebarPageNode = Extract<DocsSidebarNode, { type: 'page' }>;
type SidebarSectionNode = Extract<DocsSidebarNode, { type: 'section' }>;
type RenderableSidebarSectionNode = SidebarSectionNode & {
  nestedQuickstartGroup?: SidebarSectionNode;
};

const sidebarToggleClassName =
  'min-h-[28px] h-auto items-center justify-between rounded-[7px] px-3 py-1 text-[13px] font-medium text-[color:var(--ink-3)] hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)]';

const sidebarSectionTitleClassName =
  'block min-w-0 flex-1 break-words leading-5 whitespace-normal';

const sidebarSubButtonClassName =
  'relative min-h-[28px] h-auto items-center overflow-visible rounded-[7px] px-3 py-1 text-[12.75px] text-[color:var(--ink-3)] before:absolute before:left-1 before:inset-y-1.5 before:w-0.5 before:rounded-full before:bg-transparent hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)] data-[active=true]:bg-[color:var(--accent-brand-soft)] data-[active=true]:font-semibold data-[active=true]:text-[color:var(--accent-brand)] data-[active=true]:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent-brand)_22%,transparent)] data-[active=true]:before:bg-[color:var(--accent-brand)] [&>span:last-child]:overflow-visible [&>span:last-child]:break-words [&>span:last-child]:whitespace-normal';

const sidebarPageButtonClassName =
  'relative min-h-[28px] h-auto items-center overflow-visible rounded-[7px] px-3 py-1 text-[13px] font-medium text-[color:var(--ink-3)] before:absolute before:left-1 before:inset-y-1.5 before:w-0.5 before:rounded-full before:bg-transparent hover:bg-[color:var(--docs-soft-fill)] hover:text-[color:var(--ink-1)] data-[active=true]:bg-[color:var(--accent-brand-soft)] data-[active=true]:font-semibold data-[active=true]:text-[color:var(--accent-brand)] data-[active=true]:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent-brand)_22%,transparent)] data-[active=true]:before:bg-[color:var(--accent-brand)] [&>span:last-child]:overflow-visible [&>span:last-child]:break-words [&>span:last-child]:whitespace-normal';

const openApiSidebarButtonClassName =
  'h-auto min-h-[28px] items-center overflow-visible py-1';

const expandedSidebarChildrenClassName =
  'border-l border-[color:var(--line-strong)] pl-3';

const nestedExpandedSidebarChildrenClassName =
  'mt-0.5 flex flex-col gap-0.5 border-l border-[color:var(--line-strong)] pl-3';

const sidebarTitleOverrides: Array<[suffix: string, shortTitle: string]> = [
  [
    '/zh-CN/realtime-media/cloud-recording/reference/ncs-events',
    '回调事件概览',
  ],
];

const ChineseSidebarContext = createContext(false);
const SidebarSearchContext = createContext<Record<string, unknown>>({});

export function DocsSidebarTree({
  activePath,
  nodes,
  onSelectPath,
}: {
  activePath: string;
  nodes: DocsSidebarNode[];
  onSelectPath: () => void;
}) {
  const hash = useLocation({ select: (location) => location.hash });
  const search = useLocation({ select: (location) => location.search }) ?? {};
  // The server cannot see fragments. Hydrate its selection before applying the browser hash.
  const hydrated = useHydrated();
  const fragmentPath = hydrated && hash ? `${activePath}#${hash}` : undefined;
  const selected =
    fragmentPath &&
    nodes.some((node) => isNodeActive(node, fragmentPath, search))
      ? fragmentPath
      : activePath;
  const activeSearch = resolveSidebarActiveSearch(nodes, selected, search);
  const renderableNodes = normalizeRootSections(
    mergeBestPracticesIntoBuild(
      mergeBuildIntoGettingStarted(mergeSdkQuickstartSection(nodes)),
    ),
  );

  return (
    <ChineseSidebarContext value={activePath.startsWith('/zh-CN/')}>
      <SidebarSearchContext value={activeSearch}>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {renderableNodes.map((node) => (
                <SidebarNodeRenderer
                  activePath={selected}
                  key={node.id}
                  node={node}
                  onSelectPath={onSelectPath}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarSearchContext>
    </ChineseSidebarContext>
  );
}

function SidebarNodeRenderer({
  activePath,
  node,
  onSelectPath,
}: {
  activePath: string;
  node: DocsSidebarNode | RenderableSidebarSectionNode;
  onSelectPath: () => void;
}) {
  if (node.type === 'section') {
    const scope = getDocVersionCatalogScope(activePath, node.id);
    if (scope)
      return (
        <VersionedCatalogSection
          activePath={activePath}
          node={node}
          scope={scope}
          onSelectPath={onSelectPath}
        />
      );
    return (
      <SidebarSection
        activePath={activePath}
        node={node}
        onSelectPath={onSelectPath}
      />
    );
  }

  return (
    <SidebarPageLink
      activePath={activePath}
      external={node.external}
      href={node.href}
      linked={node.linked}
      method={node.method}
      methodSource={node.methodSource}
      onSelectPath={onSelectPath}
      search={node.search}
      showNavigationArrow={node.showNavigationArrow}
      title={node.title}
      url={node.url}
    />
  );
}

function VersionedCatalogSection({
  activePath,
  node,
  scope,
  onSelectPath,
}: {
  activePath: string;
  node: RenderableSidebarSectionNode;
  scope: DocVersionScope;
  onSelectPath: () => void;
}) {
  const selections = useDocVersionSelections(activePath);
  return (
    <SidebarSection
      activePath={activePath}
      node={{
        ...node,
        collapsible: false,
        children: getDocVersionCatalogPages(
          node.children,
          scope,
          selections[scope.id],
        ),
      }}
      onSelectPath={onSelectPath}
      versionScopeId={scope.id}
    />
  );
}

function SidebarSection({
  activePath,
  node,
  onSelectPath,
  versionScopeId,
}: {
  activePath: string;
  node: RenderableSidebarSectionNode;
  onSelectPath: () => void;
  versionScopeId?: string;
}) {
  const search = useContext(SidebarSearchContext);
  const hasActiveChild = node.children.some((child) =>
    isNodeActive(child, activePath, search),
  );
  const shouldDefaultOpen = shouldDefaultOpenSection(node.title, activePath);
  const disclosureDefault = node.activePathOpen ?? node.defaultOpen;
  const canAutoOpen = disclosureDefault !== false;
  const defaultOpen =
    disclosureDefault === true ||
    !node.collapsible ||
    (canAutoOpen && (hasActiveChild || shouldDefaultOpen));
  const shouldRevealActivePath =
    canAutoOpen && (hasActiveChild || shouldDefaultOpen);
  const [isOpen, setIsOpen] = useActivePathDisclosure(
    defaultOpen,
    shouldRevealActivePath,
    activePath,
  );
  const splitIndex = node.nestedQuickstartGroup
    ? Math.max(
        0,
        node.children.findIndex(
          (child) =>
            child.type === 'page' && child.url.endsWith('/enable-service'),
        ) + 1,
      )
    : node.children.length;
  const leadingChildren = node.children.slice(0, splitIndex);
  const trailingChildren = node.children.slice(splitIndex);

  if (node.url) {
    return (
      <SidebarLinkedSection
        activePathOpen={node.activePathOpen}
        activePath={activePath}
        collapsible={node.collapsible}
        defaultOpen={node.defaultOpen}
        items={node.children}
        onSelectPath={onSelectPath}
        title={node.title}
        url={node.url}
      />
    );
  }

  if (!node.collapsible) {
    return (
      <div className="mt-5 first:mt-0">
        <SidebarGroupLabel className="mb-1.5 h-auto gap-2 px-2 py-0.5 text-[12px] font-bold tracking-[0.06em] text-[color:var(--ink-2)] uppercase">
          <span
            className="block min-w-0 flex-1 break-words leading-5 whitespace-normal"
            title={node.title}
          >
            {node.title.replaceAll('-', ' ')}
          </span>
          {versionScopeId ? (
            <DocVersionSelector
              activePath={activePath}
              compact
              scopeId={versionScopeId}
              className="shrink-0 tracking-normal normal-case"
              onSelectPath={onSelectPath}
            />
          ) : null}
        </SidebarGroupLabel>
        {leadingChildren.map((child) => (
          <SidebarNodeRenderer
            activePath={activePath}
            key={child.id}
            node={child}
            onSelectPath={onSelectPath}
          />
        ))}
        {node.nestedQuickstartGroup ? (
          <SidebarQuickstartGroup
            activePath={activePath}
            onSelectPath={onSelectPath}
            pages={node.nestedQuickstartGroup.children.filter(
              (child): child is SidebarPageNode => child.type === 'page',
            )}
            title={node.nestedQuickstartGroup.title}
          />
        ) : null}
        {trailingChildren.map((child) =>
          child.type === 'section' ? (
            <SidebarNestedSection
              activePath={activePath}
              key={child.id}
              node={child}
              onSelectPath={onSelectPath}
            />
          ) : (
            <SidebarNodeRenderer
              activePath={activePath}
              key={child.id}
              node={child}
              onSelectPath={onSelectPath}
            />
          ),
        )}
      </div>
    );
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        aria-expanded={isOpen}
        className={cn(sidebarToggleClassName, 'overflow-visible')}
        onClick={() => setIsOpen((value) => !value)}
        type="button"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={sidebarSectionTitleClassName}>{node.title}</span>
        </span>
        <ChevronDownIcon
          className={cn(
            'size-4 shrink-0 transition-transform',
            isOpen ? 'rotate-0' : '-rotate-90',
          )}
        />
      </SidebarMenuButton>
      {isOpen ? (
        <SidebarMenuSub className={expandedSidebarChildrenClassName}>
          {node.children.map((child) =>
            child.type === 'section' ? (
              <SidebarMenuSubItem key={child.id}>
                <SidebarNestedSection
                  activePath={activePath}
                  node={child}
                  onSelectPath={onSelectPath}
                />
              </SidebarMenuSubItem>
            ) : (
              <SidebarMenuSubItem key={child.id}>
                <SidebarMenuSubButton
                  asChild
                  className={cn(
                    sidebarEndpointButtonClassName(child.method),
                    child.showNavigationArrow && 'group',
                  )}
                  isActive={isSidebarPageActive(child, activePath, search)}
                  size="md"
                >
                  <SidebarPageAnchor
                    external={child.external}
                    href={child.href}
                    isActive={isSidebarPageActive(child, activePath, search)}
                    linked={child.linked}
                    onSelectPath={onSelectPath}
                    search={child.search}
                    url={child.url}
                  >
                    <SidebarPageLabel
                      external={child.external}
                      linked={child.linked}
                      method={child.method}
                      methodSource={child.methodSource}
                      showNavigationArrow={child.showNavigationArrow}
                      title={getSidebarDisplayTitle(child.title, child.url)}
                    />
                  </SidebarPageAnchor>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ),
          )}
        </SidebarMenuSub>
      ) : null}
    </SidebarMenuItem>
  );
}

function SidebarLinkedSection({
  activePath,
  activePathOpen,
  collapsible,
  defaultOpen: defaultOpenProp,
  items,
  onSelectPath,
  title,
  url,
}: {
  activePath: string;
  activePathOpen?: boolean;
  collapsible?: boolean;
  defaultOpen?: boolean;
  items: DocsSidebarNode[];
  onSelectPath: () => void;
  title: string;
  url: string;
}) {
  const search = useContext(SidebarSearchContext);
  const hasActiveChild = items.some((child) =>
    isNodeActive(child, activePath, search),
  );
  const disclosureDefault = activePathOpen ?? defaultOpenProp;
  const canAutoOpen = disclosureDefault !== false;
  const shouldRevealActivePath =
    canAutoOpen && (hasActiveChild || url === activePath);
  const defaultOpen =
    disclosureDefault === true || !collapsible || shouldRevealActivePath;
  const [isOpen, setIsOpen] = useActivePathDisclosure(
    defaultOpen,
    shouldRevealActivePath,
    activePath,
  );

  if (items.length === 0) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          className={cn(sidebarToggleClassName, 'overflow-visible')}
          isActive={url === activePath}
        >
          <Link
            aria-current={url === activePath ? 'page' : undefined}
            onClick={onSelectPath}
            params={{}}
            search={{}}
            to={url}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className={sidebarSectionTitleClassName}>
                {getSidebarDisplayTitle(title, url)}
              </span>
            </span>
            <ChevronDownIcon className="size-4 shrink-0 -rotate-90" />
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      {activePath.startsWith('/zh-CN/') ? (
        <div className="relative flex min-w-0 items-stretch">
          <SidebarMenuButton
            asChild
            className={cn(
              sidebarToggleClassName,
              'flex-1 overflow-visible pr-9',
            )}
            isActive={url === activePath}
          >
            <Link onClick={onSelectPath} params={{}} search={{}} to={url}>
              <span className="flex min-w-0 items-center gap-2">
                <span className={sidebarSectionTitleClassName}>
                  {getSidebarDisplayTitle(title, url)}
                </span>
              </span>
            </Link>
          </SidebarMenuButton>
          <button
            aria-expanded={isOpen}
            aria-label={`${title} 子页面`}
            className="absolute top-1/2 right-3 flex size-4 -translate-y-1/2 items-center justify-center text-muted-foreground transition-colors hover:text-[color:var(--ink-1)] focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={() => setIsOpen((value) => !value)}
            type="button"
          >
            <ChevronDownIcon
              className={cn(
                'size-4 shrink-0 transition-transform',
                isOpen ? 'rotate-0' : '-rotate-90',
              )}
            />
          </button>
        </div>
      ) : (
        <SidebarMenuButton
          aria-expanded={isOpen}
          className={cn(sidebarToggleClassName, 'overflow-visible')}
          onClick={() => setIsOpen((value) => !value)}
          type="button"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className={sidebarSectionTitleClassName}>{title}</span>
          </span>
          <ChevronDownIcon
            className={cn(
              'size-4 shrink-0 transition-transform',
              isOpen ? 'rotate-0' : '-rotate-90',
            )}
          />
        </SidebarMenuButton>
      )}
      {isOpen ? (
        <SidebarMenuSub className={expandedSidebarChildrenClassName}>
          {items.map((child) =>
            child.type === 'section' ? (
              <SidebarMenuSubItem key={child.id}>
                <SidebarNestedSection
                  activePath={activePath}
                  node={child}
                  onSelectPath={onSelectPath}
                />
              </SidebarMenuSubItem>
            ) : (
              <SidebarMenuSubItem key={child.id}>
                <SidebarMenuSubButton
                  asChild
                  className={cn(
                    sidebarEndpointButtonClassName(child.method),
                    child.showNavigationArrow && 'group',
                  )}
                  isActive={isSidebarPageActive(child, activePath, search)}
                  size="md"
                >
                  <SidebarPageAnchor
                    external={child.external}
                    href={child.href}
                    isActive={isSidebarPageActive(child, activePath, search)}
                    onSelectPath={onSelectPath}
                    search={child.search}
                    url={child.url}
                  >
                    <SidebarPageLabel
                      external={child.external}
                      linked={child.linked}
                      method={child.method}
                      methodSource={child.methodSource}
                      showNavigationArrow={child.showNavigationArrow}
                      title={getSidebarDisplayTitle(child.title, child.url)}
                    />
                  </SidebarPageAnchor>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ),
          )}
        </SidebarMenuSub>
      ) : null}
    </SidebarMenuItem>
  );
}

function shouldDefaultOpenSection(title: string, activePath: string) {
  return (
    (title === 'Realtime' || title === '实时互动') &&
    /\/(en|zh-CN)\/introduction(?:\/index)?$/.test(activePath)
  );
}

function SidebarQuickstartGroup({
  activePath,
  onSelectPath,
  pages,
  title,
}: {
  activePath: string;
  onSelectPath: () => void;
  pages: SidebarPageNode[];
  title: string;
}) {
  const search = useContext(SidebarSearchContext);
  const shouldRevealActivePath = pages.some((child) =>
    isSidebarPageActive(child, activePath, search),
  );
  const [isOpen, setIsOpen] = useActivePathDisclosure(
    shouldRevealActivePath,
    shouldRevealActivePath,
    activePath,
  );

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        aria-expanded={isOpen}
        className={cn(sidebarToggleClassName, 'overflow-visible')}
        onClick={() => setIsOpen((value) => !value)}
        type="button"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={sidebarSectionTitleClassName}>{title}</span>
        </span>
        <ChevronDownIcon
          className={cn(
            'size-4 shrink-0 transition-transform',
            isOpen ? 'rotate-0' : '-rotate-90',
          )}
        />
      </SidebarMenuButton>
      {isOpen ? (
        <SidebarMenuSub className={expandedSidebarChildrenClassName}>
          {pages.map((child) => (
            <SidebarMenuSubItem key={child.id}>
              <SidebarMenuSubButton
                asChild
                className={cn(
                  sidebarEndpointButtonClassName(child.method),
                  child.showNavigationArrow && 'group',
                )}
                isActive={isSidebarPageActive(child, activePath, search)}
                size="md"
              >
                <Link
                  onClick={onSelectPath}
                  params={{}}
                  search={child.search ?? {}}
                  to={child.url}
                >
                  <SidebarPageLabel
                    external={child.external}
                    linked={child.linked}
                    method={child.method}
                    methodSource={child.methodSource}
                    showNavigationArrow={child.showNavigationArrow}
                    title={getSidebarDisplayTitle(child.title, child.url)}
                  />
                </Link>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      ) : null}
    </SidebarMenuItem>
  );
}

function SidebarNestedSection({
  activePath,
  node,
  onSelectPath,
}: {
  activePath: string;
  node: SidebarSectionNode;
  onSelectPath: () => void;
}) {
  const search = useContext(SidebarSearchContext);
  const hasActiveChild = node.children.some((child) =>
    isNodeActive(child, activePath, search),
  );
  const shouldDefaultOpen = shouldDefaultOpenSection(node.title, activePath);
  const disclosureDefault = node.activePathOpen ?? node.defaultOpen;
  const canAutoOpen = disclosureDefault !== false;
  const defaultOpen =
    disclosureDefault === true ||
    !node.collapsible ||
    (canAutoOpen && (hasActiveChild || shouldDefaultOpen));
  const shouldRevealActivePath =
    canAutoOpen && (hasActiveChild || shouldDefaultOpen);
  const [isOpen, setIsOpen] = useActivePathDisclosure(
    defaultOpen,
    shouldRevealActivePath,
    activePath,
  );
  return (
    <div className="w-full">
      <button
        aria-expanded={isOpen}
        className={cn(
          'flex w-full overflow-visible text-left',
          sidebarToggleClassName,
        )}
        onClick={() => setIsOpen((value) => !value)}
        type="button"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={sidebarSectionTitleClassName}>{node.title}</span>
        </span>
        <ChevronDownIcon
          className={cn(
            'mt-0.5 size-4 shrink-0 transition-transform',
            isOpen ? 'rotate-0' : '-rotate-90',
          )}
        />
      </button>
      {isOpen ? (
        <div className={nestedExpandedSidebarChildrenClassName}>
          {node.children.map((child) =>
            child.type === 'section' ? (
              <SidebarNestedSection
                activePath={activePath}
                key={child.id}
                node={child}
                onSelectPath={onSelectPath}
              />
            ) : (
              <SidebarMenuSubButton
                asChild
                className={cn(
                  sidebarEndpointButtonClassName(child.method),
                  child.showNavigationArrow && 'group',
                )}
                isActive={isSidebarPageActive(child, activePath, search)}
                key={child.id}
                size="md"
              >
                <SidebarPageAnchor
                  external={child.external}
                  href={child.href}
                  isActive={isSidebarPageActive(child, activePath, search)}
                  onSelectPath={onSelectPath}
                  search={child.search}
                  url={child.url}
                >
                  <SidebarPageLabel
                    linked={child.linked}
                    method={child.method}
                    methodSource={child.methodSource}
                    showNavigationArrow={child.showNavigationArrow}
                    title={getSidebarDisplayTitle(child.title, child.url)}
                  />
                </SidebarPageAnchor>
              </SidebarMenuSubButton>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}

function isNodeActive(
  node: DocsSidebarNode,
  activePath: string,
  search: Record<string, unknown>,
): boolean {
  if (node.type === 'page') {
    return isSidebarPageActive(node, activePath, search);
  }

  return node.children.some((child) => isNodeActive(child, activePath, search));
}

function useActivePathDisclosure(
  defaultOpen: boolean,
  shouldRevealActivePath: boolean,
  activePath: string,
) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const activeRevealKey = shouldRevealActivePath ? activePath : undefined;

  useEffect(() => {
    if (activeRevealKey !== undefined) {
      setIsOpen(true);
    }
  }, [activeRevealKey]);

  return [isOpen, setIsOpen] as const;
}

function mergeSdkQuickstartSection(nodes: DocsSidebarNode[]) {
  const merged: Array<DocsSidebarNode | RenderableSidebarSectionNode> = [];

  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    const nextNode = nodes[index + 1];

    if (
      node?.type === 'section' &&
      node.children.every((child) => child.type === 'page') &&
      (node.title === 'Getting Started' || node.title === '开始使用') &&
      nextNode?.type === 'section' &&
      nextNode.children.every((child) => child.type === 'page') &&
      (nextNode.title === 'SDK Quickstarts' ||
        nextNode.title === 'SDK 快速开始')
    ) {
      merged.push({
        ...node,
        nestedQuickstartGroup: nextNode,
      });
      index += 1;
      continue;
    }

    merged.push(node);
  }

  return merged;
}

function mergeBuildIntoGettingStarted(
  nodes: Array<DocsSidebarNode | RenderableSidebarSectionNode>,
) {
  const merged: Array<DocsSidebarNode | RenderableSidebarSectionNode> = [];

  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    const nextNode = nodes[index + 1];

    if (
      node?.type === 'section' &&
      node.children.every((child) => child.type === 'page') &&
      (node.title === 'Get started' || node.title === '开始使用') &&
      nextNode?.type === 'section' &&
      nextNode.children.every((child) => child.type === 'page') &&
      nextNode.title === 'Build'
    ) {
      merged.push({
        ...node,
        children: [
          ...node.children,
          {
            ...nextNode,
            collapsible: true,
          },
        ],
      });
      index += 1;
      continue;
    }

    merged.push(node);
  }

  return merged;
}

function mergeBestPracticesIntoBuild(
  nodes: Array<DocsSidebarNode | RenderableSidebarSectionNode>,
) {
  const merged: Array<DocsSidebarNode | RenderableSidebarSectionNode> = [];

  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    const nextNode = nodes[index + 1];

    if (
      node?.type === 'section' &&
      node.title === 'Build' &&
      nextNode?.type === 'section' &&
      nextNode.title === 'Best practices'
    ) {
      merged.push({
        ...node,
        children: [
          ...node.children,
          {
            ...nextNode,
            collapsible: true,
            icon: 'ShieldCheck',
            title: 'Harden and optimize',
          },
        ],
      });
      index += 1;
      continue;
    }

    merged.push(node);
  }

  return merged;
}

function normalizeRootSections(
  nodes: Array<DocsSidebarNode | RenderableSidebarSectionNode>,
) {
  // Linked sections and folders with explicit disclosure defaults keep their
  // toggles. Only plain root sections become always-open headings.
  return nodes.map((node) =>
    node.type === 'section' &&
    !node.url &&
    node.defaultOpen === undefined &&
    !shouldKeepRootSectionCollapsible(node)
      ? {
          ...node,
          collapsible: false,
        }
      : node,
  );
}

function shouldKeepRootSectionCollapsible(
  node: DocsSidebarNode | RenderableSidebarSectionNode,
): boolean {
  if (
    node.type !== 'section' ||
    (node.title !== '计费与限制' && node.title !== '计费说明')
  ) {
    return false;
  }

  return node.children.some((child) =>
    isNodeUnderOneOfProducts(child, [
      'rtc',
      'rtm',
      'cloud-recording',
      'local-server-recording',
      'media-push',
      'media-pull',
      'rtmp-gateway',
      'whiteboard/fastboard-sdk',
      'whiteboard/whiteboard-sdk',
    ]),
  );
}

function isNodeUnderOneOfProducts(
  node: DocsSidebarNode,
  products: string[],
): boolean {
  if (node.type === 'page') {
    return products.some((product) =>
      node.url.includes(`/realtime-media/${product}/`),
    );
  }

  return node.children.some((child) =>
    isNodeUnderOneOfProducts(child, products),
  );
}

function SidebarPageLink({
  activePath,
  external,
  href,
  linked,
  method,
  methodSource,
  onSelectPath,
  search,
  showNavigationArrow,
  title,
  url,
}: {
  activePath: string;
  external?: boolean;
  href?: string;
  linked?: boolean;
  method?: string;
  methodSource?: 'authored';
  onSelectPath: () => void;
  search?: Record<string, string>;
  showNavigationArrow?: boolean;
  title: string;
  url: string;
}) {
  const activeSearch = useContext(SidebarSearchContext);
  const isActive = isSidebarPageActive(
    { url, search },
    activePath,
    activeSearch,
  );
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        className={cn(
          sidebarPageButtonClassName,
          method && openApiSidebarButtonClassName,
          showNavigationArrow && 'group',
        )}
        isActive={isActive}
      >
        <SidebarPageAnchor
          external={external}
          href={href}
          isActive={isActive}
          linked={linked}
          onSelectPath={onSelectPath}
          search={search}
          url={url}
        >
          <SidebarPageLabel
            external={external}
            linked={linked}
            method={method}
            methodSource={methodSource}
            showNavigationArrow={showNavigationArrow}
            title={getSidebarDisplayTitle(title, url)}
          />
        </SidebarPageAnchor>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

type SidebarPageAnchorProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  children: ReactNode;
  external?: boolean;
  href?: string;
  isActive?: boolean;
  linked?: boolean;
  onSelectPath: () => void;
  search?: Record<string, string>;
  url: string;
};

const SidebarPageAnchor = forwardRef<HTMLAnchorElement, SidebarPageAnchorProps>(
  (
    {
      children,
      external,
      href,
      isActive,
      linked,
      onClick,
      onSelectPath,
      rel,
      search,
      target,
      url,
      ...props
    },
    ref,
  ) => {
    const isChineseSidebar = useContext(ChineseSidebarContext);
    function handleClick(event: MouseEvent<HTMLAnchorElement>) {
      onClick?.(event);

      if (!event.defaultPrevented) {
        onSelectPath();
      }
    }

    if (external) {
      return (
        <a
          {...props}
          aria-current={isActive ? 'page' : undefined}
          href={publicPath(href ?? url)}
          onClick={handleClick}
          ref={ref}
          rel={rel ?? 'noreferrer noopener'}
          target={target ?? '_blank'}
        >
          {children}
        </a>
      );
    }

    const [path, hash] = url.split('#', 2);
    return (
      <Link
        {...props}
        activeOptions={
          !isChineseSidebar && search?.from
            ? { exact: true, includeHash: true }
            : undefined
        }
        aria-current={isActive ? 'page' : undefined}
        onClick={handleClick}
        params={{}}
        ref={ref}
        rel={isChineseSidebar && linked ? 'noreferrer noopener' : rel}
        search={search ?? {}}
        target={isChineseSidebar && linked ? '_blank' : target}
        hash={hash}
        to={path}
      >
        {children}
      </Link>
    );
  },
);

SidebarPageAnchor.displayName = 'SidebarPageAnchor';

function sidebarEndpointButtonClassName(method?: string) {
  return cn(sidebarSubButtonClassName, method && openApiSidebarButtonClassName);
}

function SidebarPageLabel({
  external,
  linked,
  method,
  methodSource,
  showNavigationArrow,
  title,
}: {
  external?: boolean;
  linked?: boolean;
  method?: string;
  methodSource?: 'authored';
  showNavigationArrow?: boolean;
  title: string;
}) {
  const isChineseSidebar = useContext(ChineseSidebarContext);
  const { isMobile } = useSidebar();
  if (
    method &&
    (isChineseSidebar || (methodSource === 'authored' && !isMobile))
  ) {
    return <DocsSidebarEndpointLabel method={method} title={title} />;
  }

  return (
    <>
      <span
        className={cn(
          'block min-w-0 flex-1 break-words text-pretty leading-5 whitespace-normal',
        )}
        title={title}
      >
        {title}
      </span>
      {method ? (
        <span
          className={cn(
            'ml-auto shrink-0 rounded border border-current/20 px-1.5 py-0.5 font-mono text-[10px] leading-none',
            getOpenApiMethodBadgeClassName(method),
          )}
        >
          {method}
        </span>
      ) : showNavigationArrow ? (
        <ArrowRightIcon
          aria-hidden="true"
          className="ml-auto size-3.5 shrink-0 text-[color:var(--ink-4)] transition-colors group-hover:text-[color:var(--ink-1)] group-focus-visible:text-[color:var(--ink-1)]"
        />
      ) : isChineseSidebar && (linked || external) ? (
        <ExternalLinkIcon
          aria-hidden="true"
          className="ml-auto size-4 shrink-0 text-[color:var(--ink-4)]"
        />
      ) : linked && external ? (
        <>
          <span className="sr-only"> (opens in a new tab)</span>
          <span
            className="ml-auto inline-flex shrink-0"
            title="Opens in a new tab"
          >
            <ArrowUpRightIcon
              aria-hidden="true"
              className="size-4 text-[color:var(--ink-4)]"
            />
          </span>
        </>
      ) : linked ? (
        <ChevronDownIcon
          aria-hidden="true"
          className="ml-auto size-4 shrink-0 -rotate-90 text-[color:var(--ink-4)]"
        />
      ) : null}
    </>
  );
}

function getSidebarDisplayTitle(title: string, url: string) {
  for (const [suffix, shortTitle] of sidebarTitleOverrides) {
    if (url.endsWith(suffix)) {
      return shortTitle;
    }
  }

  if (isZhCnProductOverviewUrl(url) && title.endsWith('概览')) {
    return '概览';
  }

  return title;
}

function isZhCnProductOverviewUrl(url: string): boolean {
  if (url.endsWith('/overview')) {
    return false;
  }

  return /^\/zh-CN\/(?:realtime-media|solutions)\/.+$/.test(url);
}
