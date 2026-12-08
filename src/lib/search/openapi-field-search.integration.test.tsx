// @vitest-environment node
import { load } from 'cheerio';
import type { OpenAPIPageProps } from 'fumadocs-openapi/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FumadocsOpenApiContent } from '../../components/openapi/FumadocsOpenApiContent';
import { extractPublishedCnSections } from './cn-records.server';
import { queryCnSearch } from './cn-search.server';
import { getCnSearchResultEntries } from './cn-search-presentation';
import {
  createSearchIndexClient,
  prepareSearchIndex,
} from './meilisearch-index.server';
import { buildPublishedCnSearchSettings } from './meilisearch-settings';
import { parseSearchApiQuery } from './search-api.server';

const host = process.env.MEILI_INTEGRATION_URL;
const key = process.env.MEILI_INTEGRATION_KEY ?? 'local-integration-key';
describe.skipIf(!host)(
  'actual rendered OpenAPI fields through the real index and public search query',
  () => {
    let indexUid: string;
    const endpoint = '/api-reference/api-ref/conversational-ai/join';
    beforeAll(async () => {
      const schema = {
        type: 'object',
        properties: {
          properties: {
            type: 'object',
            properties: {
              avatar: {
                type: 'object',
                description: 'Avatar configuration.',
                properties: {
                  enable: {
                    type: 'boolean',
                    description: 'Enable the avatar.',
                  },
                },
              },
            },
          },
        },
      };
      const props = {
        operations: [{ method: 'post', path: '/agents/{project}/join' }],
        payload: {
          bundled: {
            openapi: '3.2.0',
            info: { title: 'Agent API', version: '1' },
            paths: {
              '/agents/{project}/join': {
                post: {
                  operationId: 'start-agent',
                  requestBody: { content: { 'application/json': { schema } } },
                  responses: { '200': { description: 'OK' } },
                },
              },
            },
          },
        },
      } as OpenAPIPageProps;
      const html = renderToStaticMarkup(
        <FumadocsOpenApiContent pageProps={props} locale="zh-CN" />,
      );
      const $ = load(html);
      const ids = new Set(
        $('[id]')
          .toArray()
          .map((e) => $(e).attr('id')!),
      );
      const records = extractPublishedCnSections(
        {
          url: endpoint,
          canonicalPath: endpoint,
          markdownPath: endpoint + '.md',
        },
        {
          url: endpoint,
          title: '创建对话式智能体',
          objectType: 'openapi',
          openapiOperation: {
            operationId: 'start-agent',
            method: 'POST',
            path: '/agents/{project}/join',
          },
        },
        '# 创建对话式智能体\n\nCreate an agent with avatar configuration.',
        ids,
        $,
      );
      const sdk = '/api-reference/conversational-ai/agent-python';
      records.push(
        ...extractPublishedCnSections(
          { url: sdk, canonicalPath: sdk, markdownPath: sdk + '.md' },
          { url: sdk, title: 'Agent Python API' },
          '# Agent Python API\n\n## with_avatar(vendor)\n\nConfigure the avatar.\n\n## start\n\nStart an agent.',
        ),
      );
      const receipt = await prepareSearchIndex({
        client: createSearchIndexClient({ host: host!, writeKey: key }),
        indexUid: 'rest_field_contract',
        records,
        revision: 'rendered-field-contract',
      });
      indexUid = receipt.stagedUid;
    }, 30000);
    afterAll(async () => {
      if (indexUid)
        await fetch(`${host}/indexes/${indexUid}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${key}` },
        });
    });
    const search = async (q: string, extra: Record<string, string> = {}) => {
      const state = parseSearchApiQuery(
        new URLSearchParams({
          q,
          type: 'api',
          product: 'conversational-ai',
          page: '1',
          ...extra,
        }),
      );
      const result = await queryCnSearch(
        { host: host!, indexUid, searchOnlyKey: key },
        state,
      );
      return getCnSearchResultEntries(result.groups, q, state.platform);
    };
    it('ranks an exact field definition before SDK names that merely contain the word', async () => {
      const entries = await search('avatar');
      expect(entries[0].hit.url).toBe(
        endpoint + '#' + entries[0].hit.openapiField?.anchor,
      );
      expect(entries[0].hit.openapiField?.path).toBe('properties.avatar');
    });
    it('returns a full field path with the renderer-authoritative locator', async () => {
      const entries = await search('properties.avatar.enable', {
        platform: 'restful',
      });
      expect(entries[0].hit.openapiField?.path).toBe(
        'properties.avatar.enable',
      );
      expect(entries[0].hit.url).toBe(
        endpoint + '#' + entries[0].hit.openapiField?.anchor,
      );
      expect(
        entries.filter((e) => e.hit.url.startsWith(endpoint)),
      ).toHaveLength(1);
    });
    it('uses the same exact field priority in the overview and dialog API family', async () => {
      const entries = await search('avatar', { type: 'all' });
      expect(entries[0].hit.openapiField?.path).toBe('properties.avatar');
    });
    it('paginates field definitions and ordinary SDK matches without repeating the endpoint', async () => {
      const first = await search('avatar', { pageSize: '1' });
      const second = await search('avatar', { pageSize: '1', page: '2' });
      expect(first[0].hit.openapiField?.path).toBe('properties.avatar');
      expect(second[0].hit.url).toContain('/agent-python#');
      expect(
        new Set(
          [...first, ...second].map((entry) => entry.hit.url.split('#')[0]),
        ).size,
      ).toBe(2);
    });
    it('matches an authored HTTP action name before mentions in related field descriptions', async () => {
      const entries = await search('join', { platform: 'restful' });
      expect(entries[0].hit.url.split('#')[0]).toBe(endpoint);
      expect(entries[0].hit.openapiField).toBeUndefined();
    });
    it('preserves exact SDK symbol discovery', async () => {
      expect((await search('with_avatar'))[0].hit.url).toContain(
        '/agent-python#',
      );
    });
    it('ranks the complete operationId above related SDK start methods', async () => {
      expect((await search('start-agent'))[0].hit.url.split('#')[0]).toBe(
        endpoint,
      );
    });
    it('matches a concrete HTTP method/path to the source path template', async () => {
      expect(
        (await search('POST /agents/my-project/join'))[0].hit.url.split('#')[0],
      ).toBe(endpoint);
    });
    it('keeps the search service usable while the published index still has the old schema', async () => {
      const settings = buildPublishedCnSearchSettings();
      const response = await fetch(`${host}/indexes/${indexUid}/settings`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filterableAttributes: settings.filterableAttributes.filter(
            (field) =>
              ![
                'apiIdentityKeys',
                'apiEntityKind',
                'apiResultGroupKey',
                'openapiOperation.method',
              ].includes(field),
          ),
          displayedAttributes: settings.displayedAttributes.filter(
            (field) =>
              ![
                'apiResultGroupKey',
                'openapiField',
                'openapiOperation',
              ].includes(field),
          ),
        }),
      });
      expect(response.ok).toBe(true);
      await createSearchIndexClient({ host: host!, writeKey: key }).wait(
        (await response.json()).taskUid,
      );
      const entries = await search('avatar');
      expect(entries.length).toBeGreaterThan(0);
      expect((await search('avatar', { type: 'all' })).length).toBeGreaterThan(
        0,
      );
      expect(
        (await search('with avatar')).some((entry) =>
          entry.hit.url.includes('/agent-python'),
        ),
      ).toBe(true);
    });
  },
);
