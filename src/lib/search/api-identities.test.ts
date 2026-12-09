import { expect, it } from 'vitest';
import { buildOpenApiResponseSchemaAnchorId } from '../openapi/anchors';
import { getApiRecordIdentityKeys } from './api-identities';
import type { SearchSection } from './kb-record';

function field(scope: string): SearchSection {
  return {
    id: 'response-field',
    url: '/api-reference/api-ref/example#field',
    pageTitle: 'Endpoint',
    sectionTitle: 'message',
    content: 'Response message.',
    headingPath: ['Endpoint', 'Response', 'message'],
    locale: 'zh-CN',
    docType: 'openapi',
    audience: ['developer'],
    status: 'published',
    hidden: false,
    openapiField: {
      name: 'message',
      path: 'message',
      scope,
      description: 'Response message.',
      anchor: 'field',
    },
  };
}

it('keeps real HTTP response path qualifiers without treating encoded scope labels as HTTP statuses', () => {
  const numeric = getApiRecordIdentityKeys(
    field('response-200-application-json'),
  );
  expect(numeric).toContain('path:response.200.message');
  expect(numeric).toContain('path:responses.200.message');
  const encoded = buildOpenApiResponseSchemaAnchorId(
    '非 200',
    'application/json',
    ['application/json'],
    ['200', '非 200'],
  );
  expect(getApiRecordIdentityKeys(field(encoded))).toEqual([
    'field:message',
    'path:message',
  ]);
  expect(
    getApiRecordIdentityKeys(
      field('response-headers-status--975e_20_32_30_30'),
    ),
  ).toEqual(['field:message', 'path:message']);
  expect(getApiRecordIdentityKeys(field('response-headers-404'))).toContain(
    'path:response.404.headers.message',
  );
});
