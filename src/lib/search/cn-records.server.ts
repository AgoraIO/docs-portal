import { load } from 'cheerio';
import GithubSlugger from 'github-slugger';
import type { Root, RootContent } from 'mdast';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { zhCNApiReferenceCards } from '../api-reference-cards-data.zh-cn';
import type { SearchEntry } from '../docs-search';
import { isKnownPlatform, platformRegistry } from '../platforms/registry';
import type { PublishedDocsRoute } from '../published-docs-routes';
import { getCnFaqMetadata } from './cn-faq-metadata';
import {
  applyCnSearchGuidePlatforms,
  getCnSearchGuidePlatforms,
} from './cn-guide-platforms.mjs';
import {
  getCnSearchPathProduct,
  normalizeCnProduct,
  normalizeCnProductList,
} from './cn-products';
import {
  getCnSearchRoutePlatform,
  getCnSearchSdkPlatforms,
} from './cn-route-platform.mjs';
import { applyCnRtcCppWindowsApplicability } from './cn-rtc-cpp-applicability';
import { getCnSearchFamily } from './cn-search-family';
import { isPublicCnSearchUrl } from './cn-search-page';
import { cnClientCppPlatform, cnRtcCppPlatform } from './cn-search-platforms';
import {
  toCnContentSearchUrl,
  toCnPublicSearchUrl,
} from './cn-search-urls.mjs';
import { getComponentSearchText } from './component-search-text';
import { assertValidSearchSection, type SearchSection } from './kb-record';
import {
  stripSearchComponentTags,
  stripSearchProseMarkers,
} from './search-prose';

function getRouteMetadata(route: PublishedDocsRoute, markdown: string) {
  const card = zhCNApiReferenceCards.all.find(
    (entry) => entry.href === route.canonicalPath,
  );
  // 平台入口卡片的映射也适用于同一产品、同一 SDK 目录下的子章节。
  // 有歧义的目录不继承，避免把混合客户端/REST API 误标为单一平台。
  const scope = route.canonicalPath.split('/').slice(0, 5).join('/');
  const scopePlatforms = new Set(
    zhCNApiReferenceCards.all
      .filter((entry) => entry.href.startsWith(`${scope}/`))
      .map((entry) => entry.platformId),
  );
  const inheritedPlatform =
    scopePlatforms.size === 1 ? [...scopePlatforms][0] : undefined;
  const product =
    card?.productId ?? getCnSearchPathProduct(route.canonicalPath);
  const platform =
    route.platform ??
    (card?.platformId && isKnownPlatform(card.platformId)
      ? card.platformId
      : inheritedPlatform && isKnownPlatform(inheritedPlatform)
        ? inheritedPlatform
        : route.canonicalPath.split('/').find(isKnownPlatform));
  return {
    product: normalizeCnProduct(product),
    platforms: route.platform
      ? getCnSearchGuidePlatforms(route.canonicalPath, route.platform, markdown)
      : (getCnSearchSdkPlatforms(route.canonicalPath) ?? [
          ...new Set(
            [
              platform,
              route.canonicalPath.split('/').find(isKnownPlatform),
            ].filter((value): value is NonNullable<typeof value> =>
              Boolean(value),
            ),
          ),
        ]),
    version: route.version,
  };
}

const markdownParser = unified().use(remarkParse);
// Fumadocs serializes these renderer containers with two spaces per level.
// Unwrap complete generated blocks, preserving ordinary fenced examples even
// when an example itself contains component-looking text.
function normalizeSearchContainers(markdown: string) {
  if (!/<(?:CodeBlockTabs|CalloutContainer)\b/.test(markdown)) return markdown;
  const literals: [number, number][] = [];
  const fencedCode: [number, number][] = [];
  visit(markdownParser.parse(markdown), (node) => {
    if (node.type !== 'inlineCode' && node.type !== 'code') return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    if (node.type === 'inlineCode') literals.push([start, end]);
    // AST positions point at the fence even inside blockquotes or list items.
    // Indented serialized platform content is not a literal fenced example.
    else if (/^(?:`{3,}|~{3,})/.test(markdown.slice(start)))
      fencedCode.push([start, end]);
  });
  fencedCode.sort(([a], [b]) => a - b);
  const isLiteral = (offset: number) =>
    literals.some(([start, end]) => start <= offset && offset < end);
  const output: string[] = [];
  let original: string[] = [];
  let normalized: string[] = [];
  const stack: { name: string; indent: number }[] = [];
  let fence = '';
  let fenceQuoteDepth = 0;
  let tableFence = false;
  let offset = 0;
  let fencedCodeIndex = 0;
  for (const line of markdown.split('\n')) {
    const lineOffset = offset;
    offset += line.length + 1;
    const indent = line.match(/^[ \t]*/)?.[0].length ?? 0;
    const contentIndent = stack.length
      ? stack[stack.length - 1].indent + 2 - stack[0].indent
      : 0;
    const content = line.slice(Math.min(indent, contentIndent));
    while (
      fencedCodeIndex < fencedCode.length &&
      fencedCode[fencedCodeIndex][1] <= lineOffset
    )
      fencedCodeIndex++;
    const literal = fencedCode[fencedCodeIndex];
    if (literal && literal[0] < offset) {
      // A serialized table-cell closing fence can look like an opening fence
      // to remark. Let the existing table-fence state own that boundary.
      if (tableFence) fencedCodeIndex++;
      else {
        const active = stack.length > 0;
        (active ? normalized : output).push(active ? content : line);
        if (active) original.push(line);
        continue;
      }
    }
    const marker = line.match(
      /^[ \t]*(?:(?:>[ \t]?|(?:[-+*]|\d+[.)])[ \t]+)[ \t]*)*(`{3,}|~{3,})([^\r\n]*)$/,
    );
    const markerPrefix = marker
      ? line.slice(0, line.length - marker[1].length - marker[2].length)
      : '';
    const quoteDepth = (markerPrefix.match(/>/g) ?? []).length;
    const hasListMarker = /(?:[-+*]|\d+[.)])[ \t]+/.test(markerPrefix);
    const tableOpening =
      !fence && line.match(/^[ \t]*\|[ \t]*(`{3,}|~{3,})([^\r\n]*)$/);
    const opening =
      !fence &&
      !marker &&
      !tableOpening &&
      [...line.matchAll(/<(CodeBlockTabs|CalloutContainer)\b/g)].some(
        (match) => !isLiteral(lineOffset + (match.index ?? 0)),
      );
    const active = stack.length > 0 || opening;
    const tableClosing =
      tableFence &&
      line.match(
        /^[ \t]*(`{3,}|~{3,})[ \t]*\|(?:[ \t]*(`{3,}|~{3,})([^\r\n]*))?[ \t]*$/,
      );
    const padding = ' '.repeat(Math.max(0, indent - contentIndent));
    let renderedTable: string | undefined;
    if (tableOpening) {
      renderedTable = `${padding}${tableOpening[1]}${tableOpening[2]}`;
      fence = tableOpening[1];
      fenceQuoteDepth = 0;
      tableFence = true;
    } else if (
      tableClosing &&
      tableClosing[1][0] === fence[0] &&
      tableClosing[1].length >= fence.length
    ) {
      renderedTable = `${padding}${tableClosing[1]}`;
      if (tableClosing[2])
        renderedTable += `\n\n${padding}${tableClosing[2]}${tableClosing[3]}`;
      fence = tableClosing[2] ?? '';
      tableFence = Boolean(fence);
    }
    if (renderedTable !== undefined) {
      (active ? normalized : output).push(renderedTable);
      if (active) original.push(line);
      continue;
    }
    if (marker) {
      const openingFence = !fence;
      if (!fence) {
        fence = marker[1];
        fenceQuoteDepth = quoteDepth;
      } else if (
        marker[1][0] === fence[0] &&
        marker[1].length >= fence.length &&
        quoteDepth === fenceQuoteDepth &&
        !hasListMarker &&
        !marker[2].trim()
      )
        fence = '';
      if (!fence) tableFence = false;
      const language = marker[2].trim().split(/[ \t]/, 1)[0];
      const rendered =
        active && openingFence
          ? `${markerPrefix.slice(Math.min(indent, contentIndent))}${marker[1]}${language.includes('=') ? '' : language}`
          : active
            ? content
            : line;
      (active ? normalized : output).push(rendered);
      if (active) original.push(line);
      continue;
    }
    if (!active) {
      output.push(line);
      continue;
    }
    original.push(line);
    if (fence) {
      normalized.push(content);
      continue;
    }
    normalized.push(
      content.replace(
        /<(\/?)(CodeBlockTabs(?:List|Trigger)?|CodeBlockTab|CalloutContainer|CalloutTitle|CalloutDescription)\b(?:[^"'>]|"[^"]*"|'[^']*')*>/g,
        (tag, closing: string, name: string, tagOffset: number) => {
          if (
            isLiteral(lineOffset + Math.min(indent, contentIndent) + tagOffset)
          )
            return tag;
          if (closing) {
            const index = stack.map((entry) => entry.name).lastIndexOf(name);
            if (index >= 0) stack.splice(index);
          } else if (!tag.endsWith('/>')) stack.push({ name, indent });
          return '';
        },
      ),
    );
    if (!stack.length) {
      output.push('', ...normalized, '');
      original = [];
      normalized = [];
    }
  }
  // A truncated container must not cause the rest of the source to disappear.
  return [...output, ...original].join('\n');
}
function text(node: Root | RootContent): string {
  if ('value' in node) {
    return node.type === 'html' ? load(node.value).text() : node.value;
  }
  return 'children' in node
    ? node.children
        .map((child) => text(child))
        .join(node.type === 'paragraph' || node.type === 'heading' ? '' : '\n')
    : '';
}

function proseText(node: Root | RootContent, keepInlineCode = false): string {
  if (
    node.type === 'heading' ||
    node.type === 'code' ||
    (node.type === 'inlineCode' && !keepInlineCode)
  )
    return '';
  if (node.type === 'html') {
    // Generated HTML tab containers can still hold Markdown fences as text.
    const html = load(
      node.value.replace(
        /^[ \t]*(`{3,}|~{3,})[^\r\n]*\r?\n[\s\S]*?^[ \t]*\1[ \t]*$/gm,
        '',
      ),
    );
    html('pre,code,script,style,CodeBlockTabsTrigger,TabsTrigger').remove();
    return html.text();
  }
  if ('children' in node)
    return node.children
      .map((child) => proseText(child, keepInlineCode))
      .join(node.type === 'list' || node.type === 'listItem' ? '\n' : '');
  return 'value' in node ? node.value : '';
}

export function extractPublishedCnSections(
  route: PublishedDocsRoute,
  page: SearchEntry,
  markdown: string,
  renderedHeadingIds?: ReadonlySet<string>,
  renderedHtml?: ReturnType<typeof load>,
): SearchSection[] {
  // Metadata/card/FAQ lookups use content paths, regardless of public routing.
  route = {
    ...route,
    canonicalPath: toCnContentSearchUrl(route.canonicalPath),
  };
  markdown = normalizeSearchContainers(markdown);
  let tree = markdownParser.parse(markdown);
  // 平台和折叠容器导出后可能保留四空格缩进，remark 会把正文误当代码。
  // 非平台页必须由真实 HTML 标题确认锚点，不能把普通代码示例提升成章节。
  if (route.platform || renderedHeadingIds?.size) {
    const containerOpening =
      /^[ \t]*<(?:Accordion|TabsContent)\b[^\r\n]*>\r?\n/;
    while (true) {
      const blocks = tree.children.filter((node) => {
        if ((node.type !== 'code' && node.type !== 'html') || !node.position)
          return false;
        const headingIds = [
          ...node.value.matchAll(/^\s*#{1,6}\s+.+\s+\[#(.+)\]\s*$/gm),
        ].map((match) => match[1]);
        if (node.type === 'html') {
          // 紧跟开标签的第一个标题会被 remark 吞进 HTML 节点，而不是缩进代码块。
          return (
            containerOpening.test(node.value) &&
            headingIds.some((id) => renderedHeadingIds?.has(id))
          );
        }
        if (node.lang) return false;
        const start = node.position.start.offset ?? 0;
        const source = markdown.slice(start, node.position.end.offset);
        return (
          /^(?: {4}|\t)/.test(source) &&
          !/^\s*(?:`{3,}|~{3,})/.test(source) &&
          headingIds.some((id) => route.platform || renderedHeadingIds?.has(id))
        );
      });
      if (!blocks.length) break;
      for (const node of blocks.reverse()) {
        if ((node.type !== 'code' && node.type !== 'html') || !node.position)
          continue;
        let value = node.value;
        if (node.type === 'html') {
          value = value.replace(containerOpening, '$&\n');
        }
        // Slot 中的代码被序列化到表格单元格时，闭合 fence 后会残留列分隔符。
        // 只在确认存在表格代码单元格的生成块内恢复两列代码的 fence 边界。
        if (
          node.type === 'code' &&
          /^\s*\|\s*`{3,}[^`\r\n]*$/m.test(value) &&
          /^\s*\|[\s:|-]+\|\s*$/m.test(value)
        ) {
          value = value
            .replace(/^([ \t]*)\|[ \t]*(`{3,}[^`\r\n]*)$/gm, '$1$2')
            .replace(
              /^([ \t]*)(`{3,})[ \t]*\|[ \t]*(`{3,}[^`\r\n]*)$/gm,
              '$1$2\n\n$1$3',
            )
            .replace(/^([ \t]*)(`{3,})\s*\|\s*$/gm, '$1$2');
        }
        markdown =
          markdown.slice(0, node.position.start.offset) +
          value +
          markdown.slice(node.position.end.offset);
      }
      tree = markdownParser.parse(markdown);
    }
  }
  // HTML tab blocks can be split at blank lines before remark sees their closing
  // fences. Remove the whole code container before parsing prose, retaining
  // offsets so summaries still belong to the original document sections.
  const proseMarkdown = stripSearchComponentTags(
    markdown.replace(
      /<(CodeBlockTabs|CodeBlockTab|CodeBlockTabsContent)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      (block) => block.replace(/[^\r\n]/g, ' '),
    ),
    true,
  );
  const proseNodes = unified()
    .use(remarkParse)
    .parse(proseMarkdown)
    .children.map((node) => ({
      start: node.position?.start.offset ?? 0,
      introduction: stripSearchProseMarkers(proseText(node)),
      summary: stripSearchProseMarkers(proseText(node, true)),
    }));
  // Clean the actual indexed body, not only the display summary. Keep offsets
  // and literal code so section anchors and API/example recall remain intact.
  const sourceTree = tree;
  const literalRanges: { start: number; end: number }[] = [];
  visit(sourceTree, (node) => {
    if ((node.type === 'code' || node.type === 'inlineCode') && node.position) {
      literalRanges.push({
        start: node.position.start.offset ?? 0,
        end: node.position.end.offset ?? markdown.length,
      });
    }
  });
  const removedComponents: { start: number; end: number; source: string }[] =
    [];
  tree = markdownParser.parse(
    stripSearchComponentTags(markdown, true, literalRanges, (span) =>
      removedComponents.push(span),
    ),
  );
  const slugger = new GithubSlugger();
  const [, tab] = route.canonicalPath.split('/').filter(Boolean);
  const routeMetadata = getRouteMetadata(route, markdown);
  const faq = getCnFaqMetadata(route.canonicalPath);
  const version = route.canonicalPath
    .split('/')
    .find((segment) => /^v?\d+\.\d+(?:\.\d+)?$/.test(segment));
  const faqProducts = faq
    ? faq.unscoped
      ? ['reference']
      : faq.products
    : routeMetadata.product
      ? [routeMetadata.product]
      : [];
  const products = normalizeCnProductList(faqProducts);
  const metadata = {
    pageTitle: page.title,
    locale: 'zh-CN',
    tab,
    product: products[0],
    products,
    canonicalUrl: route.canonicalPath,
    defaultPlatform: route.defaultPlatform,
    isDefaultPlatform:
      !route.platform || route.platform === route.defaultPlatform,
    ...(route.platform ? { availablePlatforms: [route.platform] } : {}),
    version: routeMetadata.version ?? version,
    platform: faq
      ? faq.platform.length
        ? faq.platform
        : undefined
      : routeMetadata.platforms.length
        ? routeMetadata.platforms
        : page.objectType === 'openapi'
          ? ['restful']
          : page.titlePlatforms
              ?.filter(isKnownPlatform)
              .map((platform) =>
                getCnSearchRoutePlatform(route.canonicalPath, platform),
              ),
    docType:
      page.objectType === 'openapi' ? ('openapi' as const) : ('docs' as const),
    audience: ['developer', 'customer-support'],
    status: 'published',
    hidden: false,
  } as const;
  if (metadata.docType === 'openapi') {
    // Endpoint text remains searchable; field definitions below come from the
    // renderer's catalog and resolve to the exact same published anchors.
    const content = tree.children
      .filter((node, index) => !(index === 0 && node.type === 'heading'))
      .map(text)
      .filter((value) => !value.startsWith('For AI agents:'))
      .join('\n')
      .trim();
    const record: SearchSection = {
      ...metadata,
      audience: [...metadata.audience],
      id: `${route.url}::page`,
      url: route.url,
      sectionTitle: page.title,
      openapiOperation: page.openapiOperation,
      content,
      headingPath: [page.title],
    };
    assertValidSearchSection(record);
    const fields: SearchSection[] = [];
    const catalogAnchors = new Set<string>();
    const fieldIds = new Map<string, number>();
    renderedHtml?.('[id]').each((_, element) => {
      const id = renderedHtml(element).attr('id');
      if (id) fieldIds.set(id, (fieldIds.get(id) ?? 0) + 1);
    });
    renderedHtml?.('script[data-openapi-search-targets]').each((_, script) => {
      const targets = JSON.parse(
        renderedHtml(script).text(),
      ) as import('../openapi/search-targets').PublishedOpenApiFieldTarget[];
      for (const target of targets) {
        // Primitive request/response bodies have no named field declaration.
        if (!target.name && !target.path) continue;
        if (
          !target.name ||
          !target.path ||
          !target.scope ||
          !target.anchor ||
          typeof target.description !== 'string'
        )
          throw new Error(
            `Invalid published OpenAPI field metadata: ${route.url}`,
          );
        if (!fieldIds.has(target.anchor))
          throw new Error(
            `Missing published field target: ${route.url}#${target.anchor}`,
          );
        if (fieldIds.get(target.anchor) !== 1)
          throw new Error(
            `Ambiguous published field target: ${route.url}#${target.anchor}`,
          );
        if (catalogAnchors.has(target.anchor))
          throw new Error(
            `Duplicate published field metadata: ${route.url}#${target.anchor}`,
          );
        catalogAnchors.add(target.anchor);
        const field: SearchSection = {
          ...metadata,
          audience: [...metadata.audience],
          id: `${route.url}::field:${target.anchor}`,
          url: `${route.url}#${target.anchor}`,
          sectionTitle: target.path,
          headingPath: [
            page.title,
            /request-body/.test(target.scope)
              ? '请求体'
              : /parameters/.test(target.scope)
                ? '参数'
                : '响应',
            target.path,
          ],
          openapiOperation: page.openapiOperation,
          openapiField: target,
          content: [target.path, target.type, target.description]
            .filter(Boolean)
            .join('\n'),
          summary: target.description,
        };
        assertValidSearchSection(field);
        fields.push(field);
      }
    });
    return [record, ...fields];
  }
  const records: SearchSection[] = [];
  const parameterOwners = new Map<string, readonly string[]>();
  const componentSourceById = new Map<string, string>();
  const firstProse = proseNodes
    .map((node) => node.introduction)
    .map((value) => value.trim())
    .find((value) => value && !value.startsWith('For AI agents:'));
  let hasComponentContent = false;
  if (!firstProse && page.description?.trim()) {
    // Data-driven components (for example SDK downloads) render useful content
    // without Markdown prose. JSX array props may be parsed as text by remark;
    // code and inlineCode values are deliberately excluded from this check.
    visit(sourceTree, (node) => {
      if (
        (node.type === 'html' || node.type === 'text') &&
        /<[A-Z_][\w.-]*(?=[\s/>]|$)/.test(node.value)
      )
        hasComponentContent = true;
    });
  }
  // API reference chapters keep their symbol entries; guide pages also need a
  // title entry when their maintained body begins directly with a section.
  const visibleSdkDescription =
    route.searchableSdkPage &&
    page.description &&
    renderedHtml &&
    renderedHtml('article p')
      .toArray()
      .some(
        (element) =>
          renderedHtml(element).text().trim() === page.description?.trim(),
      );
  const pageIntroduction =
    firstProse || hasComponentContent || visibleSdkDescription
      ? page.description?.trim() ||
        (firstProse &&
        (route.searchableSdkPage ||
          !toCnPublicSearchUrl(route.url).startsWith('/api-reference/'))
          ? firstProse.slice(0, 700)
          : '')
      : '';
  const hierarchy: { level: number; title: string }[] = [];
  let current = {
    title: page.title,
    anchor: '',
    path: [page.title],
    parts: [] as string[],
    start: 0,
  };
  const flush = (end = markdown.length) => {
    // A maintained description is a real page introduction even when the body
    // starts at H2. Otherwise product pages lose their title-ranking entry.
    const content =
      current.parts.join('\n').trim() ||
      (!current.anchor ? pageIntroduction : '');
    if (
      !content &&
      (current.anchor ||
        !renderedHtml ||
        !removedComponents.some(
          (span) => span.start < end && span.end > current.start,
        ))
    )
      return;
    const record: SearchSection = {
      ...metadata,
      audience: [...metadata.audience],
      id: `${route.url}::${current.anchor ? `heading:${current.anchor}` : 'page'}`,
      url: `${route.url}${current.anchor ? `#${current.anchor}` : ''}`,
      sectionTitle: current.title,
      content,
      summary:
        proseNodes
          .filter((node) => node.start >= current.start && node.start < end)
          .map((node) => node.summary)
          .filter((value) => !value.startsWith('For AI agents:'))
          .join('\n')
          .trim() || (!current.anchor ? pageIntroduction : ''),
      headingPath: current.path,
    };
    if (content) assertValidSearchSection(record);
    records.push(record);
    componentSourceById.set(
      record.id,
      [
        componentSourceById.get(record.id) ?? '',
        ...removedComponents
          .filter((span) => span.start < end && span.end > current.start)
          .map((span) => span.source),
      ].join('\n'),
    );
  };
  const isRenderedHeading = (node: RootContent) => {
    if (node.type !== 'heading') return false;
    const id = text(node)
      .trim()
      .match(/\s*\[#(.+)\]$/)?.[1];
    return !!id && !!renderedHeadingIds?.has(id);
  };
  // 平台块保留的缩进可能让真实标题成为前一个列表的子节点。
  // 只拆开包含已渲染标题的列表，代码示例和未验证的嵌套标题仍作为正文。
  const splitRenderedListHeadings = (node: RootContent): RootContent[] => {
    if (node.type !== 'list' && node.type !== 'listItem') return [node];
    const children = node.children.flatMap(splitRenderedListHeadings);
    return children.some(isRenderedHeading) ? children : [node];
  };
  const topLevelNodes = new Set(tree.children);
  const sectionNodes = tree.children.flatMap(splitRenderedListHeadings);
  for (const [index, node] of sectionNodes.entries()) {
    if (
      node.type !== 'heading' ||
      (!topLevelNodes.has(node) && !isRenderedHeading(node))
    ) {
      const content = text(node);
      if (!content.startsWith('For AI agents:')) current.parts.push(content);
      continue;
    }
    // The generated Markdown starts with a synthetic page title, without a page anchor.
    if (index === 0 && node.depth === 1) continue;
    const headingText = text(node).trim();
    // Fumadocs processed Markdown carries the renderer's actual heading ID.
    const headingWithId = headingText.match(/^(.*?)\s*\[#(.+)\]$/);
    const title = headingWithId?.[1] ?? headingText;
    if (!title) continue;
    flush(node.position?.start.offset);
    const automaticAnchor = slugger.slug(title);
    const prefix = markdown.slice(
      Math.max(0, (node.position?.start.offset ?? 0) - 300),
      node.position?.start.offset,
    );
    const explicitAnchor = prefix.match(
      /<a\s+id=["']([^"']+)["'][^>]*>\s*<\/a>\s*$/,
    )?.[1];
    while (
      hierarchy.length &&
      hierarchy[hierarchy.length - 1].level >= node.depth
    )
      hierarchy.pop();
    current = {
      title,
      // Published renderer IDs match the TOC; preceding anchors remain aliases.
      anchor: headingWithId?.[2] ?? explicitAnchor ?? automaticAnchor,
      path: [page.title, ...hierarchy.map((item) => item.title), title],
      parts: [title],
      start: node.position?.start.offset ?? 0,
    };
    hierarchy.push({ level: node.depth, title });
  }
  flush();
  if (renderedHtml)
    resolveRenderedSearchAnchors(records, renderedHtml, componentSourceById);
  if (renderedHtml && tab === 'api-reference') {
    const $ = renderedHtml;
    const ids = new Map<string, number>();
    $('[id]').each((_, el) => {
      const id = $(el).attr('id');
      if (id) ids.set(id, (ids.get(id) ?? 0) + 1);
    });
    const owners = new Map(
      records.map((record) => [record.url.split('#')[1] ?? '', record]),
    );
    let owner = owners.get('');
    for (const item of $('[data-static-docs-body]')
      .find('h1[id],h2[id],h3[id],h4[id],h5[id],h6[id],[data-parameter-item]')
      .toArray()) {
      if ($(item).closest('[hidden][data-platform-panel]').length) continue;
      if (!$(item).is('[data-parameter-item]')) {
        owner = owners.get($(item).attr('id') ?? '') ?? owner;
        continue;
      }
      const row = $(item).clone();
      row.find('[data-parameter-item]').remove();
      const identity = row
        .find('th[scope="row"], [data-parameter-main]')
        .first();
      const label = identity.length ? identity : row;
      const anchor = label
        .children('a[id]')
        .map((_, el) => $(el).attr('id'))
        .get()
        .find((id) => ids.get(id) === 1);
      const name = label.find('code').first().text().trim().replace(/\?$/, '');
      if (!name) continue;
      if (!anchor) {
        // Multiple elements can share a legacy ID. Keep the name on its owning section.
        if (owner && !owner.content.includes(name))
          owner.content += `\n${name}`;
        continue;
      }
      const summary = row
        .find('[data-parameter-description]')
        .first()
        .text()
        .trim();
      const id = `${route.url}::heading:${anchor}`;
      if (owner) parameterOwners.set(id, owner.headingPath);
      records.push({
        ...metadata,
        audience: [...metadata.audience],
        id,
        url: `${route.url}#${anchor}`,
        sectionTitle: name,
        content: [name, summary].filter(Boolean).join('\n'),
        summary,
        headingPath: [page.title, name],
      });
    }
  }
  const unique = new Map<string, SearchSection>();
  for (const record of records) {
    const existing = unique.get(record.id);
    if (!existing) {
      unique.set(record.id, record);
      continue;
    }
    const content = `${existing.content}\n${record.content}`;
    // Some migrated pages attach a parent heading and child to the same ID.
    unique.set(record.id, {
      ...(record.headingPath.length > existing.headingPath.length
        ? record
        : existing),
      content,
      summary: [existing.summary, record.summary].filter(Boolean).join('\n'),
    });
  }
  const sections = [...unique.values()];
  if (renderedHtml)
    recoverRenderedComponentText(sections, componentSourceById, renderedHtml);
  const published = applyCnRtcCppWindowsApplicability(
    applyCnSearchGuidePlatforms(sections, renderedHtml),
    parameterOwners,
  ).filter((section) => {
    if (!section.content.trim()) return false;
    assertValidSearchSection(section);
    return true;
  });
  if (
    published.length &&
    page.searchAliases?.length &&
    getCnSearchFamily({ pageUrl: route.url, docType: metadata.docType }) ===
      'docs'
  ) {
    let entry = published.find((section) => section.url === route.url);
    if (!entry) {
      // A code-only guide can have searchable sections and no introduction.
      entry = {
        ...metadata,
        audience: [...metadata.audience],
        id: `${route.url}::page`,
        url: route.url,
        sectionTitle: page.title,
        headingPath: [page.title],
        content: page.title,
      };
      published.unshift(entry);
    }
    entry.searchAliases = page.searchAliases;
  }
  return published;
}

function resolveRenderedSearchAnchors(
  sections: SearchSection[],
  $: ReturnType<typeof load>,
  componentSourceById: Map<string, string>,
) {
  const ids = new Set(
    $('[id]')
      .map((_, element) => $(element).attr('id'))
      .get(),
  );
  for (const section of sections) {
    const anchor = section.url.split('#')[1];
    if (!anchor || ids.has(anchor)) continue;
    const title = section.sectionTitle.replace(/\s+/g, ' ').trim();
    const candidates = new Set(
      $('h1,h2,h3,h4,h5,h6')
        .toArray()
        .filter((element) => {
          const heading = $(element).clone();
          if (heading.text().replace(/\s+/g, ' ').trim() === title) return true;
          // Accordion triggers contain the title itself. Only discard auxiliary
          // heading controls when matching copy-anchor chrome as a fallback.
          heading.find('button:not([aria-expanded])').remove();
          return heading.text().replace(/\s+/g, ' ').trim() === title;
        })
        .map((element) => $(element).attr('id'))
        .filter(Boolean),
    );
    if (candidates.size !== 1)
      throw new Error(`Unresolved rendered search anchor: ${section.url}`);
    const sourceId = section.id;
    section.url = `${section.url.split('#')[0]}#${[...candidates][0]}`;
    section.id = `${section.url.split('#')[0]}::heading:${[...candidates][0]}`;
    if (sourceId !== section.id) {
      componentSourceById.set(
        section.id,
        [componentSourceById.get(section.id), componentSourceById.get(sourceId)]
          .filter(Boolean)
          .join('\n'),
      );
      componentSourceById.delete(sourceId);
    }
  }
}

type RenderedSearchNode = {
  type: string;
  name?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: RenderedSearchNode[];
};

// A component may render its title/description from props. Recover only text
// present in this build's published body and in a removed prop span of
// the same section. Never evaluate props or index their keys/URLs/styles.
function recoverRenderedComponentText(
  sections: SearchSection[],
  componentSourceById: ReadonlyMap<string, string>,
  $: ReturnType<typeof load>,
) {
  // Ordinary tabs and closed accordions remain searchable; hidden platform
  // variants belong to another published route and must not supply text here.
  const body = $('[data-static-docs-body]').first().clone();
  if (!body.length) return;
  body
    .find(
      'script,style,template,button,[aria-hidden="true"],[role="tablist"],[data-platform-panel][hidden]',
    )
    .remove();
  const normalize = (value: string) => value.replace(/\s+/g, ' ').trim();
  const records = new Map(
    sections.map((section) => [section.url.split('#')[1] ?? '', section]),
  );
  const sources = new Map(
    sections.map((section) => [
      section.id,
      getComponentSearchText(componentSourceById.get(section.id) ?? '').map(
        (value) =>
          normalize(
            value.replace(/&(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);/gi, (entity) =>
              load(entity).text(),
            ),
          ),
      ),
    ]),
  );
  const content = new Map(
    sections.map((section) => [section.id, normalize(section.content)]),
  );
  const extra = new Map<string, { content: string[]; summary: string[] }>();
  let anchor = '';
  function walk(node: RenderedSearchNode, prose = true) {
    const headingId = node.attribs?.id;
    if (/^h[1-6]$/.test(node.name ?? '') && headingId && records.has(headingId))
      anchor = headingId;
    if (node.type === 'text') {
      const text = normalize(node.data ?? '');
      const section = records.get(anchor);
      if (
        !text ||
        !section ||
        !sources.get(section.id)?.some((value) => value.includes(text)) ||
        content.get(section.id)?.includes(text)
      )
        return;
      const recovered = extra.get(section.id) ?? { content: [], summary: [] };
      recovered.content.push(text);
      if (prose) recovered.summary.push(text);
      extra.set(section.id, recovered);
      content.set(section.id, `${content.get(section.id)} ${text}`);
    }
    for (const child of node.children ?? [])
      walk(child, prose && node.name !== 'pre' && node.name !== 'code');
  }
  for (const node of body.toArray()) walk(node);
  for (const section of sections) {
    const recovered = extra.get(section.id);
    if (!recovered) continue;
    section.content = [section.content, ...recovered.content].join('\n');
    section.summary = [section.summary, ...recovered.summary]
      .filter(Boolean)
      .join('\n');
  }
}

export async function exportPublishedCnRecords({
  routes,
  pages,
  readMarkdown,
  readRenderedHtml,
}: {
  routes: PublishedDocsRoute[];
  pages: SearchEntry[];
  readMarkdown: (markdownPath: string) => Promise<string>;
  readRenderedHtml?: (url: string) => Promise<string>;
}): Promise<SearchSection[]> {
  // The same navigation allowlist used by the site excludes hidden/redirect-only docs.
  const pagesByUrl = new Map(
    pages
      .filter((page) => isPublicCnSearchUrl(page.url))
      .map((page) => [toCnPublicSearchUrl(page.url), page]),
  );
  const records: SearchSection[] = [];
  const variantPages = new Set(
    routes
      .filter((route) => route.platform)
      .map((route) => toCnPublicSearchUrl(route.canonicalPath)),
  );
  for (const route of [...routes].sort((a, b) => a.url.localeCompare(b.url))) {
    const page = pagesByUrl.get(toCnPublicSearchUrl(route.canonicalPath));
    if (!page || !isPublicCnSearchUrl(route.url)) continue;
    // Search a specific rendered platform instead of canonical Markdown containing
    // every hidden tab. Platform links open the matching content directly.
    if (
      !route.platform &&
      page.objectType !== 'openapi' &&
      variantPages.has(toCnPublicSearchUrl(route.canonicalPath))
    )
      continue;
    if (route.platform && !route.defaultPlatform)
      throw new Error(
        `Missing default platform for ${route.canonicalPath}; rebuild static docs payloads`,
      );
    const markdown = await readMarkdown(route.markdownPath);
    const $ = readRenderedHtml
      ? load(await readRenderedHtml(route.url))
      : undefined;
    const renderedHeadingIds =
      $ &&
      new Set(
        $('h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]')
          .map((_, element) => $(element).attr('id'))
          .get(),
      );
    const sections = extractPublishedCnSections(
      route,
      page,
      markdown,
      renderedHeadingIds,
      $,
    );
    // 旧锚点修正后可能与另一记录指向同一章节，统一身份并保留两边正文。
    const byUrl = new Map<string, SearchSection>();
    for (const section of sections) {
      const previous = byUrl.get(section.url);
      if (!previous) {
        byUrl.set(section.url, section);
        continue;
      }
      byUrl.set(section.url, {
        ...(section.headingPath.length > previous.headingPath.length
          ? section
          : previous),
        content:
          previous.content === section.content
            ? previous.content
            : `${previous.content}\n${section.content}`,
      });
    }
    records.push(...byUrl.values());
  }
  if (!records.length)
    throw new Error(
      'No published CN search records; build the CN static artifacts first',
    );
  const availablePlatformsByCanonicalUrl = new Map<string, Set<string>>();
  for (const record of records) {
    if (!record.canonicalUrl || !record.platform) continue;
    const platforms =
      availablePlatformsByCanonicalUrl.get(record.canonicalUrl) ?? new Set();
    for (const platform of record.platform) {
      if (
        isKnownPlatform(platform) ||
        platform === cnRtcCppPlatform ||
        platform === cnClientCppPlatform
      )
        platforms.add(platform);
    }
    availablePlatformsByCanonicalUrl.set(record.canonicalUrl, platforms);
  }
  for (const record of records) {
    if (
      record.defaultPlatform &&
      record.canonicalUrl &&
      !availablePlatformsByCanonicalUrl
        .get(record.canonicalUrl)
        ?.has(
          getCnSearchRoutePlatform(record.canonicalUrl, record.defaultPlatform),
        )
    )
      throw new Error(
        `Default platform ${record.defaultPlatform} has no indexed content: ${record.canonicalUrl}`,
      );
  }

  return records
    .filter((record) => record.products?.length || record.product)
    .map((record) => {
      const platforms = record.canonicalUrl
        ? availablePlatformsByCanonicalUrl.get(record.canonicalUrl)
        : undefined;
      const availablePlatforms = platforms
        ? [...platforms].sort((a, b) => {
            const order = (platform: string) =>
              platform === cnRtcCppPlatform || platform === cnClientCppPlatform
                ? platformRegistry.cpp.order
                : platformRegistry[platform as keyof typeof platformRegistry]
                    .order;
            return order(a) - order(b);
          })
        : record.availablePlatforms;
      const section = availablePlatforms?.length
        ? { ...record, availablePlatforms }
        : record;
      return {
        ...section,
        url: toCnPublicSearchUrl(section.url),
        canonicalUrl: section.canonicalUrl
          ? toCnPublicSearchUrl(section.canonicalUrl)
          : undefined,
      };
    });
}
