import { load } from 'cheerio';
import { isPublishedDocsPath } from './site-region';
import { injectStaticSeoHead, type StaticSeoManifestPage } from './static-seo';

export function createStaticRouteHtml({
  allowSpaFallback = false,
  page,
  routeHtml,
  spaHtml,
}: {
  allowSpaFallback?: boolean;
  page: StaticSeoManifestPage;
  routeHtml?: string;
  spaHtml: string;
}) {
  const hasPrerenderedBody = hasPrerenderedDocsBody(routeHtml, page);

  if (!hasPrerenderedBody && !allowSpaFallback) {
    throw new Error(
      `Missing prerendered HTML for canonical route: ${page.url}`,
    );
  }

  const sourceHtml = hasPrerenderedBody ? (routeHtml ?? spaHtml) : spaHtml;

  return prioritizeStaticRouteResources(injectStaticSeoHead(sourceHtml, page));
}

const LINK_TAG_PATTERN = /<link\b[^>]*>/gi;

function prioritizeStaticRouteResources(html: string) {
  return html.replace(LINK_TAG_PATTERN, (tag) => {
    const rel = getHtmlAttribute(tag, 'rel')?.toLowerCase();

    if (rel === 'stylesheet') {
      return setHtmlAttribute(tag, 'fetchpriority', 'high');
    }

    if (rel === 'modulepreload') {
      return setHtmlAttribute(tag, 'fetchpriority', 'low');
    }

    const href = getHtmlAttribute(tag, 'href')?.split(/[?#]/, 1)[0];
    if (
      rel === 'preload' &&
      getHtmlAttribute(tag, 'as')?.toLowerCase() === 'image' &&
      href === '/agora-logo.png'
    ) {
      return setHtmlAttribute(tag, 'fetchpriority', 'low');
    }

    return tag;
  });
}

function getHtmlAttribute(tag: string, name: string) {
  const match = tag.match(
    new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'),
  );

  return match?.[1] ?? match?.[2] ?? match?.[3];
}

function setHtmlAttribute(tag: string, name: string, value: string) {
  const attributePattern = new RegExp(
    `\\s${name}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)`,
    'i',
  );

  if (attributePattern.test(tag)) {
    return tag.replace(attributePattern, ` ${name}="${value}"`);
  }

  const closing = tag.endsWith('/>') ? '/>' : '>';
  return `${tag.slice(0, -closing.length).trimEnd()} ${name}="${value}"${closing}`;
}

export function hasPrerenderedDocsBody(
  routeHtml: string | undefined,
  page: Pick<StaticSeoManifestPage, 'url' | 'allowEmptyBody' | 'cnSourceBody'>,
) {
  if (!routeHtml) return false;
  const $ = load(routeHtml);
  const isCnPage = isPublishedDocsPath(page.url, 'cn');
  const source = isCnPage ? page.cnSourceBody : undefined;
  // Older manifests can declare a complete empty page without a source contract.
  const checkCnBody =
    isCnPage && (source !== undefined || !page.allowEmptyBody);
  const containers = $(
    checkCnBody
      ? 'article [data-static-docs-body]'
      : 'article[data-static-docs-body], article [data-static-docs-body]',
  );
  const body = containers.first();
  if (!body.length || (checkCnBody && containers.length !== 1)) return false;
  if (body.find('[data-testid="docs-content-skeleton"]').length) return false;
  body.find(checkCnBody ? 'script, style, template' : 'script, style').remove();
  if (source) {
    const mdx = body.children('.docs-body');
    if (
      mdx.length !== 1 ||
      mdx.text().trim() ||
      mdx.find('*').not('p, a[id], a[name], span[id]').length ||
      body.closest('article').find('header h1').first().text().trim() !==
        source.title.trim()
    )
      return false;
    const targets = new Set(
      mdx
        .find('[id], a[name]')
        .toArray()
        .flatMap((a) => [$(a).attr('id'), $(a).attr('name')]),
    );
    return source.anchors.every((anchor) => targets.has(anchor));
  }

  return Boolean(
    page.allowEmptyBody ||
      body.text().trim() ||
      body.find('audio, code, img, pre, table, video').length,
  );
}
