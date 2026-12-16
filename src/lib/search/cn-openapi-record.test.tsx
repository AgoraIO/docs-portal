import { load } from 'cheerio';
import type { OpenAPIPageProps } from 'fumadocs-openapi/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FumadocsOpenApiContent } from '@/components/openapi/FumadocsOpenApiContent.zh-cn';
import {
  assertRenderedCnOpenApiOperations,
  type CnOpenApiPageSource,
  extractCnOpenApiFields,
  getCnOpenApiOperations,
  getCnOpenApiPageSource,
} from './cn-openapi-record';

const endpoint = '/v1/things/{thingId}';
const operation = { method: 'post', path: endpoint };
const success = {
  description: '成功',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: '返回的名称。' },
          parts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                size: { type: 'integer', description: '大小。' },
              },
            },
          },
        },
      },
    },
  },
};
const failure = {
  description: '失败',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          message: { type: 'string', description: '错误信息。' },
        },
      },
    },
  },
};
// A synthetic document that exercises references, composition, arrays,
// parameter overrides and response statuses that share one anchor slug.
const document = {
  openapi: '3.2.0',
  info: { title: '示例 API' },
  paths: {
    [endpoint]: {
      parameters: [
        { $ref: '#/components/parameters/ThingId' },
        { in: 'query', name: 'limit', schema: { type: 'integer' } },
      ],
      post: {
        operationId: 'create-thing',
        parameters: [
          {
            in: 'query',
            name: 'limit',
            description: '返回的最大数量。',
            schema: { type: 'integer' },
          },
          {
            in: 'header',
            name: 'X-Trace',
            description: '追踪标识。',
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Thing' },
            },
          },
        },
        responses: { '2XX': success, '非 2XX': failure },
      },
    },
  },
  components: {
    parameters: {
      ThingId: {
        in: 'path',
        name: 'thingId',
        required: true,
        description: '对象 ID。',
        schema: { type: 'string' },
      },
    },
    schemas: {
      Thing: {
        allOf: [
          {
            type: 'object',
            properties: {
              name: { type: 'string', description: '对象名称。' },
              config: {
                type: 'object',
                description: '对象配置。',
                properties: {
                  mode: {
                    type: 'string',
                    description:
                      '运行模式，支持以下值：\n\n- `a`：甲\n- `b`：乙',
                  },
                },
              },
            },
          },
          {
            type: 'object',
            properties: { owner: { type: 'string', description: '所有者。' } },
          },
        ],
      },
    },
  },
};
const source: CnOpenApiPageSource = { operations: [operation], document };

function withOperation(changes: Record<string, unknown>) {
  const post = document.paths[endpoint].post;
  return {
    ...document,
    paths: {
      [endpoint]: {
        ...document.paths[endpoint],
        post: { ...post, ...changes },
      },
    },
  };
}

function renderPage(pageDocument: unknown = document) {
  return load(
    renderToStaticMarkup(
      <FumadocsOpenApiContent
        locale="zh-CN"
        pageProps={
          {
            operations: [operation],
            payload: { bundled: pageDocument },
          } as unknown as OpenAPIPageProps
        }
      />,
    ),
  );
}

const pairs = (fields: ReturnType<typeof extractCnOpenApiFields>) =>
  fields.map(({ path, anchor }) => [path, anchor]);

describe('CN OpenAPI page source', () => {
  it('reads operations and the bundled document from a published page body', () => {
    expect(
      getCnOpenApiPageSource({
        kind: 'openapi',
        pageProps: {
          operations: [operation, { method: 1 }],
          payload: { bundled: document },
        },
      }),
    ).toEqual(source);
    expect(getCnOpenApiPageSource({ kind: 'docs' })).toBeUndefined();
    expect(
      getCnOpenApiPageSource({
        kind: 'openapi',
        pageProps: { operations: [operation], payload: {} },
      }),
    ).toBeUndefined();
  });

  it('takes the operation identity from the bundled document only', () => {
    expect(
      getCnOpenApiOperations({
        document,
        operations: [operation, { method: 'get', path: endpoint }],
      }),
    ).toEqual([
      { method: 'POST', path: endpoint, operationId: 'create-thing' },
    ]);
  });

  it('keeps an endpoint that declares no operationId', () => {
    expect(
      getCnOpenApiOperations({
        document: withOperation({ operationId: undefined }),
        operations: [operation],
      }),
    ).toEqual([{ method: 'POST', path: endpoint }]);
  });
});

describe('CN OpenAPI field anchors', () => {
  it('indexes error responses and nondefault media with their own unique field targets', () => {
    const alternate = {
      schema: {
        type: 'object',
        properties: {
          traceId: { type: 'string', description: '诊断标识。' },
        },
      },
    };
    const $ = renderPage(
      withOperation({
        responses: {
          '200': success,
          '非 200': {
            ...failure,
            content: {
              ...failure.content,
              'application/problem+json': alternate,
            },
          },
        },
      }),
    );
    const fields = extractCnOpenApiFields($);
    for (const path of ['message', 'traceId']) {
      const field = fields.find((candidate) => candidate.path === path);
      expect(field, path).toBeDefined();
      const target = $('[id]').filter(
        (_, element) => $(element).attr('id') === field?.anchor,
      );
      expect(target).toHaveLength(1);
      expect(
        target
          .closest('[data-openapi-response-schema]')
          .attr('data-openapi-response-schema'),
      ).toBeTruthy();
      expect(
        target
          .closest('[data-openapi-response-status-panel]')
          .attr('data-openapi-response-status-panel'),
      ).toBe('非 200');
      expect(
        target
          .closest('[data-openapi-schema-path]')
          .attr('data-openapi-schema-path'),
      ).toBe(path);
    }
    expect($('[id]')).toHaveLength(
      new Set(
        $('[id]')
          .map((_, el) => $(el).attr('id'))
          .get(),
      ).size,
    );
  });

  it('reads rendered field rows with unique permalinks', () => {
    const $ = renderPage();
    const fields = extractCnOpenApiFields($);
    const ids = $('[id]')
      .map((_, element) => $(element).attr('id'))
      .get();
    for (const field of fields) {
      expect(ids.filter((id) => id === field.anchor)).toHaveLength(1);
    }
    expect(pairs(fields)).toEqual([
      ['thingId', 'parameters.path.thingid'],
      ['limit', 'parameters.query.limit'],
      ['X-Trace', 'parameters.header.x-trace'],
      ['name', 'request.body.name'],
      ['config', 'request.body.config'],
      ['config.mode', 'config.mode'],
      ['owner', 'request.body.owner'],
      ['name', 'response-2-xx-application-json-field-name'],
      ['parts', 'response-2-xx-application-json-field-parts'],
      ['parts.size', 'response-2-xx-application-json-field-parts-size'],
      [
        'message',
        'response-2-xx-application-json--status-975e_20_32_58_58-field-message',
      ],
    ]);
    expect(fields.some((field) => field.path === 'message')).toBe(true);
  });

  it('keeps short rendered descriptions and completes a lead-in with its list', () => {
    const fields = extractCnOpenApiFields(renderPage());
    const description = (path: string) =>
      fields.find((field) => field.path === path)?.description;
    expect(description('thingId')).toBe('对象 ID。');
    expect(description('config.mode')).toBe(
      '运行模式，支持以下值：a：甲；b：乙',
    );
  });

  it('falls back to a qualified anchor when the bare path is not unique', () => {
    const $ = renderPage();
    $('body').append('<div id="config.mode"></div>');
    expect(
      extractCnOpenApiFields($).find((field) => field.path === 'config.mode')
        ?.anchor,
    ).toBe('request.body.config.mode');
  });

  it('omits fields without a permalink or with a different rendered name', () => {
    const $ = renderPage();
    $('[data-openapi-schema-path="owner"] > .openapi-schema-field-row')
      .children('span[aria-hidden="true"][id]')
      .remove();
    $('[data-openapi-schema-path="name"]')
      .first()
      .find('.openapi-schema-field-content > code')
      .first()
      .text('other');
    const request = extractCnOpenApiFields($).filter((field) =>
      field.anchor.startsWith('request.'),
    );
    expect(request.map((field) => field.path)).toEqual(['config']);
  });

  it('uses schema-owned targets when legacy status aliases point to another response', () => {
    // `非 2XX` comes first and shares the `2-xx` slug, so a
    // `responses-2-xx-` hash would open it instead of the rendered `2XX`.
    const fields = extractCnOpenApiFields(
      renderPage(
        withOperation({ responses: { '非 2XX': failure, '2XX': success } }),
      ),
    );
    expect(
      fields
        .filter((field) => !field.anchor.includes('.'))
        .map((field) => field.path),
    ).toEqual(['message', 'name', 'parts', 'parts.size']);
    expect(
      fields.every((field) => !field.anchor.startsWith('responses-2-xx-')),
    ).toBe(true);
    expect(fields.find((field) => field.path === 'parts.size')?.anchor).toBe(
      'response-2-xx-application-json--status-32_58_58-field-parts-size',
    );
  });

  it('reads only the selected variant and no field the renderer leaves ambiguous', () => {
    const variant = (title: string, field: string) => ({
      type: 'object',
      title,
      properties: {
        id: { type: 'string', description: '共有字段。' },
        [field]: { type: 'string', description: `${title}字段。` },
      },
    });
    const $ = renderPage(
      withOperation({
        requestBody: {
          content: {
            'application/json': {
              schema: {
                oneOf: [variant('甲', 'alpha'), variant('乙', 'beta')],
              },
            },
          },
        },
      }),
    );
    // Both variants render an `id` row, so neither gets a permalink.
    expect($('[data-openapi-schema-path="id"]').length).toBe(2);
    const request = extractCnOpenApiFields($).filter((field) =>
      field.anchor.startsWith('request'),
    );
    expect(pairs(request)).toEqual([['alpha', 'request.body.alpha']]);
  });

  it('ignores rows outside the documentation panel', () => {
    const $ = renderPage();
    const row = $('[data-openapi-schema-path="owner"]').first().clone();
    row.find('[id]').each((_, element) => {
      $(element).attr('id', `sample-${$(element).attr('id')}`);
    });
    $('[data-openapi-operation-panel="examples"]').append(row);
    expect(
      extractCnOpenApiFields($).filter((field) => field.path === 'owner'),
    ).toEqual([
      { path: 'owner', anchor: 'request.body.owner', description: '所有者。' },
    ]);
  });

  it('rejects a rendered page that shows another operation', () => {
    const $ = renderPage();
    const operations = getCnOpenApiOperations(source);
    expect(() =>
      assertRenderedCnOpenApiOperations('/page', operations, $),
    ).not.toThrow();
    expect(() =>
      assertRenderedCnOpenApiOperations(
        '/page',
        [{ ...operations[0], path: '/v1/other' }],
        $,
      ),
    ).toThrow('Rendered OpenAPI operation differs from its payload: /page');
  });
});
