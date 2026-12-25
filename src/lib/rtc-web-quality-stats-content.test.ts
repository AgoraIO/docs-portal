import { readFileSync } from 'node:fs';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';

// Public Web SDK 4.25.0 statistics contract. A fragment alone is not a member definition.
const members = [
  ['localaudiotrackstats', 'retransmittedBytesSent', 'bytes'],
  ['localvideotrackstats', 'nackCount', null],
  ['localvideotrackstats', 'retransmittedPacketsSent', null],
  ['localvideotrackstats', 'availableOutgoingBitrate', 'bps'],
  ['remoteaudiotrackstats', 'retransmittedPacketsReceived', null],
  ['remoteaudiotrackstats', 'concealedSamples', null],
  ['remoteaudiotrackstats', 'concealmentEvents', null],
  ['remotevideotrackstats', 'framesDropped', null],
  ['remotevideotrackstats', 'framesDecoded', null],
  ['remotevideotrackstats', 'totalInterFrameDelay', '秒'],
  ['remotevideotrackstats', 'totalSquaredInterFrameDelay', '秒²'],
] as const;

const parser = unified().use(remarkParse).use(remarkMdx);

function nodeText(node: unknown): string {
  const item = node as { value?: string; children?: unknown[] };
  return item.value ?? item.children?.map(nodeText).join('') ?? '';
}

describe('Web SDK 4.25.0 statistics reference completeness', () => {
  it.each(members)(
    'documents %s.%s beyond its anchor',
    (page, member, unit) => {
      const source = readFileSync(
        `content/docs/zh-CN/api-reference/rtc/web/(current)/interfaces/${page}.mdx`,
        'utf8',
      ).replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '');
      const nodes = parser.parse(source).children;
      const matching = nodes.filter(
        (node) =>
          node.type === 'heading' &&
          node.depth === 3 &&
          nodeText(node) === member,
      );
      expect(matching, `${member} needs a property heading`).toHaveLength(1);
      const heading = matching[0];
      const start = nodes.indexOf(heading);
      const nextHeading = nodes
        .slice(start + 1)
        .find((node) => node.type === 'heading' && node.depth <= 3);
      const section = source.slice(
        heading.position?.start.offset,
        nextHeading?.position?.start.offset ?? source.length,
      );
      expect(section).toMatch(/<ApiSignature labels="Optional">/);
      expect(section).toContain(`${member}: number`);
      expect(section).toContain('4.25.0');
      const definition = section
        .slice(section.indexOf('</ApiSignature>') + '</ApiSignature>'.length)
        .replace(/:::[\s\S]*?:::/g, '')
        .replace(/<[^>]*>/g, '');
      expect(definition, `${member} needs a readable definition`).toMatch(
        /\p{Script=Han}/u,
      );
      if (unit) expect(definition).toContain(unit);
    },
  );
});
