import { describe, expect, it } from 'vitest';
import { assertValidSearchSection, type SearchSection } from './kb-record';

const apiSection: SearchSection = {
  id: 'zh-CN:conversationalaiapi:removehandler',
  url: '/zh-CN/api-reference/conversational-ai/android/iconversationalaiapi#removehandler',
  pageTitle: 'ConversationalAIAPI',
  sectionTitle: 'removeHandler',
  content: '移除事件处理器。',
  headingPath: ['ConversationalAIAPI', 'removeHandler'],
  locale: 'zh-CN',
  product: 'conversational-ai',
  platform: ['android'],
  docType: 'docs',
  audience: ['developer', 'customer-support'],
  status: 'published',
  hidden: false,
};

describe('SearchSection contract', () => {
  it('accepts a public anchored API section', () => {
    expect(() => assertValidSearchSection(apiSection)).not.toThrow();
  });

  it('rejects a hidden section from a public KB record', () => {
    expect(() =>
      assertValidSearchSection({ ...apiSection, hidden: true }),
    ).toThrow('hidden records cannot enter the public KB');
  });

  it('rejects a section without a non-empty anchored URL', () => {
    expect(() =>
      assertValidSearchSection({ ...apiSection, url: '/zh-CN/overview' }),
    ).toThrow('section URL must include an anchor');
  });

  it('accepts OpenAPI metadata only on an OpenAPI page record', () => {
    const endpoint: SearchSection = {
      ...apiSection,
      id: '/api-reference/api-ref/items/create::page',
      url: '/api-reference/api-ref/items/create',
      headingPath: ['创建条目'],
      docType: 'openapi',
      openApiOperations: [
        { method: 'POST', path: '/v1/items', operationId: 'create-item' },
      ],
      openApiFields: [
        { path: 'name', anchor: 'request.body.name' },
        { path: 'name', anchor: 'responses-200-name' },
      ],
    };
    expect(() => assertValidSearchSection(endpoint)).not.toThrow();
    expect(() =>
      assertValidSearchSection({ ...endpoint, docType: 'docs' }),
    ).toThrow('OpenAPI metadata belongs to an OpenAPI page record');
    // OpenAPI makes operationId optional, so an endpoint can omit it.
    expect(() =>
      assertValidSearchSection({
        ...endpoint,
        openApiOperations: [{ method: 'POST', path: '/v1/items' }],
      }),
    ).not.toThrow();
    for (const operation of [
      { method: 'post', path: '/v1', operationId: 'x' },
      { method: 'POST', path: 'v1' },
      { method: 'POST', path: '/v1', operationId: ' ' },
    ]) {
      expect(() =>
        assertValidSearchSection({
          ...endpoint,
          openApiOperations: [operation],
        }),
      ).toThrow('OpenAPI operation needs a method, a path');
    }
    expect(() =>
      assertValidSearchSection({
        ...endpoint,
        openApiFields: [{ path: 'name', anchor: '#name' }],
      }),
    ).toThrow('OpenAPI field needs a path and a bare anchor');
    expect(() =>
      assertValidSearchSection({
        ...endpoint,
        openApiFields: [
          { path: 'a', anchor: 'same' },
          { path: 'b', anchor: 'same' },
        ],
      }),
    ).toThrow('OpenAPI field anchor is not unique: same');
  });

  it('rejects an unsupported status or audience', () => {
    expect(() =>
      assertValidSearchSection({
        ...apiSection,
        status: 'draft' as SearchSection['status'],
      }),
    ).toThrow('status must be published, deprecated, or internal');
  });
});
