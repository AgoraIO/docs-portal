import { createHash } from 'node:crypto';
import type { Root } from 'mdast';
import type { ApiHeading, ApiMember } from './types';

// Read explicit source identities only. Text similarity and overload suffix
// stripping deliberately play no role in extracting a semantic candidate.
const MEMBER_ID = /^(api|callback)_([^_]+)_.+/;
type Node = {
  type: string;
  name?: string | null;
  value?: unknown;
  lang?: string | null;
  depth?: number;
  children?: Node[];
  attributes?: { type: string; name?: string; value?: unknown }[];
  data?: { hName?: string; hProperties?: Record<string, unknown> };
};
function text(node: Node): string {
  return typeof node.value === 'string'
    ? node.value
    : (node.children?.map(text).join('') ?? '');
}
function anchor(node: Node) {
  if (
    node.type === 'paragraph' &&
    node.data?.hName === 'span' &&
    node.children?.length === 0
  ) {
    const id = node.data.hProperties?.id;
    return typeof id === 'string' ? id : undefined;
  }
  if ((node.name === 'a' || node.name === 'span') && !node.children?.length) {
    const attr = node.attributes?.find(
      (a) =>
        a.type === 'mdxJsxAttribute' && (a.name === 'id' || a.name === 'name'),
    );
    if (typeof attr?.value === 'string') return attr.value;
  }
  return undefined;
}
function allIds(node: Node, counts: Map<string, number>) {
  const id = node.data?.hProperties?.id;
  if (typeof id === 'string') counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const attr of node.attributes ?? []) {
    if (
      attr.type === 'mdxJsxAttribute' &&
      (attr.name === 'id' || attr.name === 'name') &&
      typeof attr.value === 'string'
    ) {
      counts.set(attr.value, (counts.get(attr.value) ?? 0) + 1);
    }
  }
  for (const child of node.children ?? []) allIds(child, counts);
}

/** Called after the same heading/legacy-anchor transforms used by the page. */
export function extractRtcApiMembers(
  tree: Root,
  single?: { name: string; prototype?: string; evidence?: string },
) {
  const headings: ApiHeading[] = [];
  const members: ApiMember[] = [];
  const counts = new Map<string, number>();
  allIds(tree as unknown as Node, counts);
  function flow(children: Node[]) {
    let pending: string[] = [];
    let owner: { id: string; depth: number } | undefined;
    for (let index = 0; index < children.length; index++) {
      const node = children[index];
      const id = anchor(node);
      if (id) {
        pending.push(id);
        continue;
      }
      if (node.type === 'heading') {
        const headingId = node.data?.hProperties?.id;
        if (typeof headingId !== 'string' || !node.depth) {
          pending = [];
          continue;
        }
        if (owner && node.depth <= owner.depth) owner = undefined;
        const candidates = [...pending, headingId].filter(
          (value, i, array) =>
            MEMBER_ID.test(value) &&
            !value.includes('__') &&
            array.indexOf(value) === i,
        );
        let signature = '';
        let end = children.length;
        for (let next = index + 1; next < children.length; next++) {
          const following = children[next];
          if (
            following.type === 'heading' &&
            (following.depth ?? 7) <= node.depth
          ) {
            end = next;
            break;
          }
          if (
            !signature &&
            following.type === 'code' &&
            typeof following.value === 'string'
          )
            signature = following.value;
        }
        const primary = candidates.at(-1);
        if (primary && signature && counts.get(primary) === 1) {
          const identity = MEMBER_ID.exec(primary);
          if (!identity) continue;
          owner = { id: primary, depth: node.depth };
          members.push({
            anchor: primary,
            conceptId: primary,
            aliases: [...new Set([...pending, headingId])].filter(
              (value) => counts.get(value) === 1,
            ),
            headingId,
            headingIndex: headings.length,
            name: text(node).trim(),
            kind: identity[1] === 'callback' ? 'callback' : 'method',
            owner: identity[2],
            signature,
            fingerprint: createHash('sha256')
              .update(
                JSON.stringify(children.slice(index, end), (key, value) =>
                  key === 'position' || key === 'data' ? undefined : value,
                ),
              )
              .digest('hex'),
          });
        }
        headings.push({
          id: headingId,
          depth: node.depth,
          member: owner?.id ?? null,
        });
        pending = [];
      } else {
        pending = [];
        if (
          node.children?.some(
            (child) =>
              child.type === 'heading' || child.type === 'mdxJsxFlowElement',
          )
        )
          flow(node.children);
      }
    }
  }
  flow(tree.children as unknown as Node[]);
  let singleMember: string | undefined;
  const prototypes = [...counts.keys()].filter(
    (id) => MEMBER_ID.test(id) && id.endsWith('__prototype'),
  );
  const prototype =
    single?.prototype ?? (prototypes.length === 1 ? prototypes[0] : undefined);
  if (
    members.length === 0 &&
    single &&
    prototype &&
    counts.get(prototype) === 1
  ) {
    const conceptId = prototype.replace(/__prototype$/, '');
    const identity = MEMBER_ID.exec(conceptId);
    const signature = (tree.children as unknown as Node[]).find(
      (node) => node.type === 'code',
    );
    if (identity && typeof signature?.value === 'string') {
      singleMember = prototype;
      members.push({
        anchor: prototype,
        conceptId,
        aliases: [prototype],
        headingId: '',
        headingIndex: -1,
        name: single.name,
        kind: identity[1] === 'callback' ? 'callback' : 'method',
        owner: identity[2],
        signature: signature.value,
        fingerprint: createHash('sha256')
          .update(single.evidence ?? '')
          .update(
            JSON.stringify(tree, (key, value) =>
              key === 'position' || key === 'data' ? undefined : value,
            ),
          )
          .digest('hex'),
      });
      for (const heading of headings) heading.member = prototype;
    }
  }
  return {
    members,
    headings,
    ...(singleMember ? { singleMember } : {}),
    duplicateIds: [...counts]
      .filter(([, count]) => count > 1)
      .map(([id]) => id)
      .sort(),
  };
}
