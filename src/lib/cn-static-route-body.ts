import { load as parseHtml } from 'cheerio/slim';
import { load as parseYaml } from 'js-yaml';

export type CnSourceBody = { title: string; anchors: string[] };

// A substantive MDX source always requires rendered content. Only a declared
// empty source or a body made entirely of named anchors has a different contract.
export function getCnSourceBody(mdx: string): CnSourceBody | undefined {
  const frontmatter = mdx.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!frontmatter) return;
  const body = mdx.slice(frontmatter[0].length).trim();
  const anchors: string[] = [];
  if (body) {
    if (!body.startsWith('<a')) return;
    const fragment = parseHtml(body, { xml: true }, false);
    for (const node of fragment.root().contents()) {
      if (node.type === 'text' && !node.data.trim()) continue;
      if (
        node.type !== 'tag' ||
        node.name !== 'a' ||
        node.children.some(
          (child) => child.type !== 'text' || child.data.trim(),
        )
      )
        return;
      const attributes = Object.entries(node.attribs);
      if (
        !attributes.length ||
        !attributes.every(
          ([key, value]) =>
            (key === 'id' || key === 'name') &&
            value.trim() &&
            !/[{}]/.test(value),
        )
      )
        return;
      anchors.push(...attributes.map(([, value]) => value));
    }
    if (!anchors.length) return;
  }
  const data = parseYaml(frontmatter[1]) as {
    title?: string;
    _migration?: { warnings?: { code: string }[] };
  } | null;
  if (typeof data?.title !== 'string' || !data.title.trim()) return;
  if (
    !anchors.length &&
    !(
      Array.isArray(data._migration?.warnings) &&
      data._migration.warnings.some(
        (warning) => warning?.code === 'empty-source-body',
      )
    )
  )
    return;
  return { title: data.title, anchors };
}
