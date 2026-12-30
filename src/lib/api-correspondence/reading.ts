import type { DocsReadingFrame } from '../docs-reading';
import type { ApiPageContext } from './types';

export type ApiReadingState =
  | { status: 'initializing' }
  | { status: 'ready'; member: string | null };

/** Never uses an old URL hash or the TOC's initial first-item highlight. */
export function resolveReadingApi(
  context: ApiPageContext,
  frame: DocsReadingFrame,
): ApiReadingState {
  if (
    frame.positioning ||
    !frame.body ||
    (context.sourcePath && frame.contentPath !== context.sourcePath)
  )
    return { status: 'initializing' };
  const actual = frame.headings.filter((heading) => heading.inBody);
  if (
    actual.length !== context.headings.length ||
    actual.some(
      (heading, index) =>
        heading.id !== context.headings[index].id ||
        heading.depth !== context.headings[index].depth,
    )
  )
    return { status: 'initializing' };
  if (context.singleMember) {
    // A standalone API page has a title outside the body; its H2 parameter and
    // return sections are part of the one member, not overview sections.
    const target = frame.body.querySelectorAll(
      `[id="${CSS.escape(context.singleMember)}"]`,
    );
    if (target.length !== 1) return { status: 'initializing' };
    return {
      status: 'ready',
      member:
        frame.bodyBottom >= frame.apiBoundary ? context.singleMember : null,
    };
  }
  const roots = new Map<string, number>();
  for (const member of context.members) {
    const matches = frame.apiRoots.filter((root) => root.id === member.anchor);
    if (matches.length !== 1) return { status: 'initializing' };
    roots.set(member.anchor, matches[0].top);
  }
  let member: string | null = null;
  for (const [index, heading] of actual.entries()) {
    const identity = context.headings[index];
    const root = context.members.find(
      (candidate) => candidate.headingIndex === index,
    );
    // Legacy root anchors precede the visible heading by its block margin.
    // Following a real member hash must already identify that member there.
    const top = root
      ? Math.min(heading.top, roots.get(root.anchor) ?? heading.top)
      : heading.top;
    if (heading.active && top <= frame.apiBoundary) member = identity.member;
  }
  if (frame.bodyBottom < frame.apiBoundary) member = null;
  return { status: 'ready', member };
}
export function sameReadingApi(a: ApiReadingState, b: ApiReadingState) {
  return (
    a.status === b.status &&
    (a.status === 'initializing' ||
      (b.status === 'ready' && a.member === b.member))
  );
}
