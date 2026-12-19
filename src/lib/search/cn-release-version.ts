import { load as parseHtml } from 'cheerio/slim';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

// One grammar for a published release label, used when a section is indexed
// and when a query is read. A release is two or more dot-separated numbers
// with an optional prerelease suffix. A leading "v", a date such as 2026.11.13
// and the number of components do not change which release is meant.
const release = String.raw`\d+(?:\.\d+)+(?:-[a-z\d]+(?:\.[a-z\d]+)*)?`;
const wholeRelease = new RegExp(`^v?(${release})$`, 'i');
// A label ends at a space, punctuation or Chinese text. "99.99%" and
// "1.2.3x" are quantities, not releases.
const leadingRelease = new RegExp(`^\\s*v?(${release})(?![\\w%.-])`, 'i');
// Release histories are published on release routes: .../release-notes,
// .../release-notes-wb/android, .../extensions/web/release.
const releaseRoute = /\/release(?:-[^/]*)?(?:\/|$)/;

const visibleRelease = new RegExp(
  `(?<![\\w./+-])v?(${release})(?![\\w%+-]|\\.[\\w]|/)`,
  'gi',
);
const markdown = unified().use(remarkParse);

/** Only text a reader can see supplies version evidence. Code samples count;
 * link destinations, HTML attributes, Markdown definitions and URLs do not. */
export function getCnVersionText(content: string) {
  if (!/\d\.\d/.test(content)) return '';
  const parts: string[] = [];
  visit(markdown.parse(content), (node) => {
    if (node.type === 'html' && /\d\.\d/.test(node.value)) {
      const $ = parseHtml(node.value, {}, false);
      $('script,style,template,head').remove();
      parts.push($.root().text());
    } else if (
      node.type === 'text' ||
      node.type === 'inlineCode' ||
      node.type === 'code'
    ) {
      parts.push(node.value);
    }
  });
  return parts
    .join(' ')
    .replace(
      /(?:[a-z][a-z\d.+-]*:\/\/|www\.|(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}:(?=\d)|(?<![\w./])\.{0,2}\/)[^\s<>"'`，。；、！？（）【】]+/gi,
      ' ',
    );
}

export function matchCnVersionMentions(text: string) {
  return text.matchAll(visibleRelease);
}

// Dots in a Meilisearch attribute path denote nesting. Underscores are not in
// the version grammar, so this is a reversible field-name encoding.
export function cnReleaseRankKey(version: string) {
  return version.replaceAll('.', '_');
}

/** The canonical release when the whole text is one release label. */
export function normalizeCnReleaseVersion(value: string): string | undefined {
  return value.trim().match(wholeRelease)?.[1].toLowerCase();
}

/**
 * The release that the last heading of a section publishes. The displayed
 * heading is not changed; this value is only an additional lookup key.
 *
 * A heading that starts with dot-separated numbers is a release label only
 * where the publication says so: on a release route, or when the number is
 * the SDK version that the publication metadata declares for the page. A
 * numbered outline heading elsewhere ("5.4 业务连续性管理") is not a release
 * and stays findable as ordinary text.
 */
export function getCnReleaseHeadingVersion(section: {
  url: string;
  headingPath: readonly string[];
  version?: string;
}): string | undefined {
  const version = section.headingPath
    .at(-1)
    ?.match(leadingRelease)?.[1]
    .toLowerCase();
  if (!version) return undefined;
  return releaseRoute.test(section.url.split(/[?#]/, 1)[0]) ||
    version === section.version?.toLowerCase()
    ? version
    : undefined;
}
