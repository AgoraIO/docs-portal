import { describe, expect, it } from 'vitest';
import { parseHttpMethods, withDocsHttpMethods } from './docs-http-method';
import type { DocsSidebarPageNode } from './docs-tree';

const url = '/en/api-reference/example';
const page = (suffix = ''): DocsSidebarPageNode => ({
  id: url + suffix,
  title: 'Example',
  type: 'page',
  url: url + suffix,
});

describe('authored REST HTTP methods', () => {
  it('labels single-operation articles inside nested menus', () => {
    const nodes = withDocsHttpMethods(
      [
        {
          id: 'rest',
          title: 'RESTful API',
          type: 'section',
          children: [page(), page('#limits')],
        },
      ],
      [{ url, data: { httpMethod: 'PATCH' } }],
    );
    expect(nodes[0]).toMatchObject({
      children: [{ method: 'PATCH' }, page('#limits')],
    });
  });
  it('retains a valid single-operation badge when optional fragment entries are invalid', () => {
    expect(
      withDocsHttpMethods(
        [page()],
        [
          {
            url,
            data: {
              httpMethod: 'POST',
              httpMethods: parseHttpMethods({ legacy: 'post' }),
            },
          },
        ],
      ),
    ).toMatchObject([{ method: 'POST', methodSource: 'authored' }]);
  });
  it('retains a multi-operation article as one ordinary link', () => {
    const node = { ...page(), search: { from: '/en/realtime-media/im' } };
    expect(
      withDocsHttpMethods(
        [node],
        [{ url, data: { httpMethods: { create: 'POST', remove: 'DELETE' } } }],
      ),
    ).toEqual([node]);
  });
  it('preserves the selected article platform and product context', () => {
    const node = { ...page(), search: { from: '/en/realtime-media/im' } };
    expect(
      withDocsHttpMethods(
        [node],
        [{ url, data: { httpMethods: { create: 'POST' } } }],
        { url, href: `${url}/ios` },
      ),
    ).toEqual([{ ...node, href: `${url}/ios` }]);
  });
  it('preserves OpenAPI methods and external links', () => {
    const operation = { ...page(), method: 'DELETE' };
    const external = { ...page(), external: true };
    expect(
      withDocsHttpMethods(
        [operation, external],
        [{ url, data: { httpMethod: 'POST' } }],
      ),
    ).toEqual([operation, external]);
  });
  it('leaves guides and unresolved links without badges and does not mutate inputs', () => {
    const node = page();
    expect(withDocsHttpMethods([node], [])).toEqual([node]);
    withDocsHttpMethods([node], [{ url, data: { httpMethod: 'GET' } }]);
    expect(node).not.toHaveProperty('method');
  });
});
