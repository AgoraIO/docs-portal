import { compile } from '@mdx-js/mdx';
import type { Root } from 'mdast';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { expect, it } from 'vitest';
import { remarkHttpRequests } from './remark-http-requests';

it.each(['md', 'mdx'] as const)(
  'compiles explicit endpoint fences into the same request component in %s',
  async (format) => {
    const source =
      '```http endpoint\nDELETE https://{host}/rooms/{id}?a=1&b=2\n```';
    const compiled = String(
      await compile(source, { format, remarkPlugins: [remarkHttpRequests] }),
    );
    expect(compiled).toContain('HttpRequest');
    expect(compiled).toContain('method: "DELETE"');
    expect(compiled).toContain('https://{host}/rooms/{id}?a=1&b=2');
  },
);

it('retains the authored URL verbatim, including existing whitespace', async () => {
  const compiled = String(
    await compile('```http endpoint\nGET https://{host} /chatrooms\n```', {
      format: 'md',
      remarkPlugins: [remarkHttpRequests],
    }),
  );
  expect(compiled).toContain('https://{host} /chatrooms');
  expect(compiled).toContain('HttpRequest');
});

it.each([
  '```http\nDELETE https://example.test/a\n```',
  '```bash\ncurl -X DELETE https://example.test/a\n```',
  '```http endpoint\nGET /a HTTP/1.1\nAccept: application/json\n```',
  '```http endpoint\nDELETE /a\nPOST /b\n```',
])('preserves full request examples and ordinary code: %s', (source) => {
  const tree = unified().use(remarkParse).parse(source);
  const before = structuredClone(tree);
  remarkHttpRequests()(tree as Root);
  expect(tree).toEqual(before);
});

// Some existing prototypes start with a placeholder rather than a slash.
// Preserve that authored spelling in either regional MD/MDX pipeline.
it.each(['md', 'mdx'] as const)(
  'preserves placeholder-relative endpoints in %s',
  async (format) => {
    const compiled = String(
      await compile(
        '```http endpoint\nGET {region}/edu/apps/{appId}/rooms/{roomUuid}\n```',
        { format, remarkPlugins: [remarkHttpRequests] },
      ),
    );
    expect(compiled).toContain('HttpRequest');
    expect(compiled).toContain('GET');
    expect(compiled).toContain('{region}/edu/apps/{appId}/rooms/{roomUuid}');
  },
);
