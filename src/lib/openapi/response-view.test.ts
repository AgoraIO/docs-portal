import { describe, expect, it } from 'vitest';
import {
  buildOpenApiResponseViews,
  findOpenApiResponseHashTarget,
  getDefaultOpenApiMediaType,
  getDefaultOpenApiResponseStatus,
  getOpenApiResponseStatusLabel,
} from './response-view';

describe('openapi response view', () => {
  it('matches complete media roots before field prefixes of a shorter media name', () => {
    const responses = buildOpenApiResponseViews(
      {
        '200': {
          content: {
            'application/json': { schema: { type: 'object' } },
            'application/json-field-extra': { schema: { type: 'object' } },
          },
        },
      },
      {},
    );
    expect(
      findOpenApiResponseHashTarget(
        responses,
        'response-200-application-json-field-extra',
      )?.media?.mediaType,
    ).toBe('application/json-field-extra');
    expect(
      findOpenApiResponseHashTarget(
        responses,
        'response-200-application-json-field-extra-field-id',
      )?.media?.mediaType,
    ).toBe('application/json-field-extra');
    expect(
      findOpenApiResponseHashTarget(
        responses,
        'response-200-application-json-field-id',
      )?.media?.mediaType,
    ).toBe('application/json');
  });
  it('resolves actual body/header identities before overlapping status prefixes', () => {
    const responses = buildOpenApiResponseViews(
      {
        '200': {
          headers: { 'extra-X': { schema: { type: 'string' } } },
          content: { 'application/json': { schema: { type: 'object' } } },
        },
        '200-extra': {
          headers: { Y: { schema: { type: 'string' } } },
          content: { 'application/json': { schema: { type: 'object' } } },
        },
      },
      {},
    );
    expect(
      findOpenApiResponseHashTarget(
        responses,
        'response-200-extra-application-json-field-id',
      )?.response.statusCode,
    ).toBe('200-extra');
    expect(
      findOpenApiResponseHashTarget(responses, 'response-headers-200-extra-x')
        ?.response.statusCode,
    ).toBe('200');
    expect(
      findOpenApiResponseHashTarget(responses, 'response-headers-200-extra-y')
        ?.response.statusCode,
    ).toBe('200-extra');
    expect(
      findOpenApiResponseHashTarget(responses, 'responses-200-extra-0')
        ?.response.statusCode,
    ).toBe('200-extra');
  });
  it.each([
    ['200', ['200', 'default'], '200', '200'],
    ['default', ['200', 'default'], '非 200', 'Non-200'],
    ['default', ['201', 'default'], '非 201', 'Non-201'],
    ['default', ['2XX', 'default'], '非 2XX', 'Non-2XX'],
    ['default', ['200', '401', 'default'], '其他响应', 'Other responses'],
    ['default', ['default'], '默认响应', 'Default response'],
    ['非 200', ['200', '非 200'], '非 200', '非 200'],
  ])(
    'labels %s among %j without changing response identity',
    (status, codes, chinese, english) => {
      expect(getOpenApiResponseStatusLabel(status, codes, 'zh-CN')).toBe(
        chinese,
      );
      expect(getOpenApiResponseStatusLabel(status, codes, 'en')).toBe(english);
    },
  );

  it('returns no views for non-record responses', () => {
    expect(buildOpenApiResponseViews(null, {})).toEqual([]);
    expect(buildOpenApiResponseViews([], {})).toEqual([]);
  });

  it('resolves response and header references while preserving siblings and source', () => {
    const document = {
      components: {
        responses: {
          Created: {
            description: 'Created',
            headers: {
              Location: { $ref: '#/components/headers/Location' },
            },
          },
        },
        headers: {
          Location: {
            description: 'Resource URL',
            deprecated: true,
            schema: { type: 'string' },
          },
        },
      },
    };
    const views = buildOpenApiResponseViews(
      {
        '201': {
          $ref: '#/components/responses/Created',
          description: 'Override',
        },
      },
      document,
    );

    expect(views).toEqual([
      {
        description: 'Override',
        hasContent: false,
        headers: [
          {
            description: 'Resource URL',
            deprecated: true,
            name: 'Location',
            schema: { type: 'string' },
            source: {
              description: 'Resource URL',
              deprecated: true,
              schema: { type: 'string' },
            },
          },
        ],
        mediaTypes: [],
        source: {
          description: 'Override',
          headers: { Location: { $ref: '#/components/headers/Location' } },
        },
        statusCode: '201',
      },
    ]);
  });

  it('keeps Object.entries response order', () => {
    const responses = { default: {}, '201': {}, '200': {} };
    expect(
      buildOpenApiResponseViews(responses, {}).map((view) => view.statusCode),
    ).toEqual(Object.keys(responses));
  });

  it('preserves media order and chooses application/json by default', () => {
    const view = buildOpenApiResponseViews(
      {
        '200': {
          content: {
            'text/plain': { schema: { type: 'string' } },
            'application/json': { schema: { type: 'object' } },
          },
        },
      },
      {},
    )[0];

    expect(view.mediaTypes.map((media) => media.mediaType)).toEqual([
      'text/plain',
      'application/json',
    ]);
    expect(getDefaultOpenApiMediaType(view)).toBe('application/json');
  });

  it('selects the first concrete 2xx status or 2XX, otherwise first', () => {
    expect(
      getDefaultOpenApiResponseStatus(
        buildOpenApiResponseViews({ default: {}, '201': {} }, {}),
      ),
    ).toBe('201');
    expect(
      getDefaultOpenApiResponseStatus(
        buildOpenApiResponseViews({ default: {}, '2XX': {} }, {}),
      ),
    ).toBe('2XX');
    expect(
      getDefaultOpenApiResponseStatus(
        buildOpenApiResponseViews({ default: {}, '20': {}, '2000': {} }, {}),
      ),
    ).toBe('20');
    expect(getDefaultOpenApiResponseStatus([])).toBe('');
  });

  it('distinguishes missing, empty, and schema-less content while preserving false', () => {
    const views = buildOpenApiResponseViews(
      {
        '204': {},
        '205': { content: {} },
        '206': { content: { 'application/json': {} } },
        '207': {
          content: { 'application/json': { schema: false, example: { x: 1 } } },
        },
      },
      {},
    );

    expect(views[0]).toMatchObject({ hasContent: false, mediaTypes: [] });
    expect(views[1]).toMatchObject({ hasContent: true, mediaTypes: [] });
    expect(views[2]).toMatchObject({
      hasContent: true,
      mediaTypes: [{ mediaType: 'application/json', source: {} }],
    });
    expect(views[3]).toMatchObject({
      mediaTypes: [
        {
          mediaType: 'application/json',
          schema: false,
          source: { schema: false, example: { x: 1 } },
        },
      ],
    });
  });

  it('does not throw for invalid response, headers, media, and preserves unknown media keys', () => {
    expect(() =>
      buildOpenApiResponseViews(
        {
          '200': {
            headers: { bad: null, good: { description: 'ok' } },
            content: { 'x-custom': 'invalid', 'text/plain': { schema: false } },
          },
          '201': null,
          '202': 'invalid',
        },
        {},
      ),
    ).not.toThrow();

    const views = buildOpenApiResponseViews(
      {
        '200': {
          headers: { bad: null, good: { description: 'ok' } },
          content: { 'x-custom': 'invalid', 'text/plain': { schema: false } },
        },
        '201': null,
      },
      {},
    );
    expect(views[0].headers).toEqual([
      { description: 'ok', name: 'good', source: { description: 'ok' } },
    ]);
    expect(views[0].mediaTypes).toEqual([
      { mediaType: 'x-custom', source: {} },
      { mediaType: 'text/plain', schema: false, source: { schema: false } },
    ]);
    expect(views[1]).toEqual({
      description: undefined,
      hasContent: false,
      headers: [],
      mediaTypes: [],
      source: {},
      statusCode: '201',
    });
  });

  it('preserves response siblings when a local reference cannot be resolved', () => {
    const [view] = buildOpenApiResponseViews(
      {
        '200': {
          $ref: '#/missing',
          description: 'Fallback.',
          content: { 'application/json': { schema: false } },
        },
      },
      {},
    );

    expect(view).toMatchObject({
      description: 'Fallback.',
      hasContent: true,
      mediaTypes: [{ mediaType: 'application/json', schema: false }],
      source: {
        description: 'Fallback.',
      },
    });
  });

  it('preserves header siblings when a local reference cannot be resolved', () => {
    const [view] = buildOpenApiResponseViews(
      {
        '200': {
          headers: {
            'X-Fallback': {
              $ref: '#/missing',
              description: 'Fallback header.',
              deprecated: true,
              schema: { type: 'string' },
            },
          },
        },
      },
      {},
    );

    expect(view.headers).toEqual([
      {
        description: 'Fallback header.',
        deprecated: true,
        name: 'X-Fallback',
        schema: { type: 'string' },
        source: {
          description: 'Fallback header.',
          deprecated: true,
          schema: { type: 'string' },
        },
      },
    ]);
  });

  it('does not fall back to raw response when a reference resolves to a non-record', () => {
    const [view] = buildOpenApiResponseViews(
      { '200': { $ref: '#/components/responses/Invalid', description: 'Raw' } },
      { components: { responses: { Invalid: false } } },
    );

    expect(view).toEqual({
      hasContent: false,
      headers: [],
      mediaTypes: [],
      source: {},
      statusCode: '200',
    });
  });

  it('skips a header whose reference resolves to a non-record', () => {
    const [view] = buildOpenApiResponseViews(
      {
        '200': {
          headers: {
            Invalid: {
              $ref: '#/components/headers/Invalid',
              description: 'Raw',
            },
          },
        },
      },
      { components: { headers: { Invalid: false } } },
    );

    expect(view.headers).toEqual([]);
  });

  it('preserves siblings through a chained dangling response reference', () => {
    const [view] = buildOpenApiResponseViews(
      { '200': { $ref: '#/components/responses/Alias', description: 'Outer' } },
      {
        components: {
          responses: {
            Alias: {
              $ref: '#/missing',
              description: 'Alias fallback',
              content: { 'application/json': { schema: false } },
            },
          },
        },
      },
    );

    expect(view).toMatchObject({
      description: 'Outer',
      hasContent: true,
      mediaTypes: [{ mediaType: 'application/json', schema: false }],
    });
  });

  it('preserves siblings through a chained dangling header reference', () => {
    const [view] = buildOpenApiResponseViews(
      {
        '200': {
          headers: { Alias: { $ref: '#/components/headers/HeaderAlias' } },
        },
      },
      {
        components: {
          headers: {
            HeaderAlias: {
              $ref: '#/missing',
              description: 'Alias header fallback',
              deprecated: true,
              schema: { type: 'string' },
            },
          },
        },
      },
    );

    expect(view.headers).toEqual([
      {
        description: 'Alias header fallback',
        deprecated: true,
        name: 'Alias',
        schema: { type: 'string' },
        source: {
          description: 'Alias header fallback',
          deprecated: true,
          schema: { type: 'string' },
        },
      },
    ]);
  });
});
