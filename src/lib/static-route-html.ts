import { load } from 'cheerio';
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
  const hasPrerenderedBody = hasPrerenderedDocsBody(
    routeHtml,
    page.allowEmptyBody,
  );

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

function hasPrerenderedDocsBody(routeHtml?: string, allowEmptyBody = false) {
  if (!routeHtml) {
    return false;
  }

  const $ = load(routeHtml);
  const body = $(
    'article[data-static-docs-body], article [data-static-docs-body]',
  )
    .first()
    .clone();

  if (body.length === 0) {
    return false;
  }
  if (body.find('[data-testid="docs-content-skeleton"]').length > 0) {
    return false;
  }

  body.find('script, style').remove();

  return (
    allowEmptyBody ||
    body.text().trim().length > 0 ||
    body.find('audio, code, img, pre, table, video').length > 0
  );
}
