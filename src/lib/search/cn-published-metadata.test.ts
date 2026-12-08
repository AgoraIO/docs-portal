import { describe, expect, it } from 'vitest';
import { getPublishedCnSearchMetadata } from './cn-published-metadata';

describe('published metadata follows the same sidebar as the page', () => {
  it('uses the actual matching navigation node, including nested version scopes', () => {
    expect(
      getPublishedCnSearchMetadata({
        activePath: '/zh-CN/api-reference/sample/entry',
        searchProducts: ['console'],
        sidebar: [
          {
            type: 'section',
            title: 'SDK',
            children: [
              {
                type: 'page',
                url: '/zh-CN/api-reference/sample/entry',
                title: '入口导航名',
              },
            ],
          },
        ],
      }),
    ).toEqual({ searchProducts: ['console'], navigationTitle: '入口导航名' });
  });
  it('does not assign a sibling or folder label to an unlisted page', () => {
    expect(
      getPublishedCnSearchMetadata({
        activePath: '/zh-CN/introduction/security',
        sidebar: [
          {
            type: 'section',
            title: '控制台',
            children: [
              {
                type: 'page',
                url: '/zh-CN/introduction/guide',
                title: '使用控制台',
              },
            ],
          },
        ],
      }),
    ).toEqual({});
  });
});
