import { describe, expect, it } from 'vitest';
import {
  buildOpenApiAnchorId,
  buildOpenApiResponseSchemaAnchorId,
  buildUniqueOpenApiAnchorIds,
  getOpenApiResponseStatusAnchorSegment,
  getOpenApiSchemaFieldAnchorAliases,
  slugOpenApiAnchorSegment,
} from './anchors';

describe('openapi anchors', () => {
  it('retains unique authored slugs, including an empty slug, and reserves the encoded namespace', () => {
    expect(
      getOpenApiResponseStatusAnchorSegment('非 2XX', ['200', '非 2XX']),
    ).toBe('2-xx');
    expect(getOpenApiResponseStatusAnchorSegment('成功', ['200', '成功'])).toBe(
      '',
    );
    const statuses = ['非', '是', 'status-975e'];
    const segments = statuses.map((status) =>
      getOpenApiResponseStatusAnchorSegment(status, statuses),
    );
    expect(new Set(segments).size).toBe(3);
    expect(segments[2]).toBe('status-975e');
  });
  it('preserves HTTP status URLs and distinguishes authored response labels', () => {
    expect(
      getOpenApiResponseStatusAnchorSegment('200', [
        '200',
        '非 200',
        '2XX',
        '非 2XX',
        'default',
      ]),
    ).toBe('200');
    expect(
      getOpenApiResponseStatusAnchorSegment('2XX', [
        '200',
        '非 200',
        '2XX',
        '非 2XX',
        'default',
      ]),
    ).toBe('2-xx');
    expect(
      getOpenApiResponseStatusAnchorSegment('default', [
        '200',
        '非 200',
        '2XX',
        '非 2XX',
        'default',
      ]),
    ).toBe('default');
    const statuses = [
      '200',
      '非 200',
      '2XX',
      '非 2XX',
      '2xx',
      '2-xx',
      'Non 200',
      'non-200',
      '默认',
      'default',
    ];
    const ids = statuses.map((status) =>
      buildOpenApiResponseSchemaAnchorId(
        status,
        'application/json',
        ['application/json'],
        statuses,
      ),
    );
    expect(new Set(ids).size).toBe(statuses.length);
    expect(
      [...statuses]
        .reverse()
        .map((status) =>
          buildOpenApiResponseSchemaAnchorId(
            status,
            'application/json',
            ['application/json'],
            statuses,
          ),
        ),
    ).toEqual([...ids].reverse());
  });
  it('slugs camel-case and dotted schema paths', () => {
    expect(slugOpenApiAnchorSegment('agentId')).toBe('agent-id');
    expect(slugOpenApiAnchorSegment('properties.llm[0].url')).toBe(
      'properties-llm-0-url',
    );
  });

  it('builds an anchor ID from a prefix and value', () => {
    expect(buildOpenApiAnchorId('request-body', 'agentId')).toBe(
      'request-body-agent-id',
    );
  });

  it('derives legacy aliases for nested OpenAPI schema field paths', () => {
    expect(
      getOpenApiSchemaFieldAnchorAliases('properties.llm.max_history'),
    ).toEqual(['properties.llm.max_history', 'llm-max_history']);
    expect(
      getOpenApiSchemaFieldAnchorAliases('request.body.maxIdleTime'),
    ).toEqual(['request.body.maxIdleTime']);
    expect(
      getOpenApiSchemaFieldAnchorAliases('maxIdleTime', 'request.body'),
    ).toEqual(['request.body.maxIdleTime']);
  });

  it('disambiguates duplicate slugs with stable encoded identities', () => {
    const ids = buildUniqueOpenApiAnchorIds('query-parameters', [
      'pageToken',
      'page-token',
      'cursor',
    ]);

    expect(ids).toEqual([
      'query-parameters-page-token--70_61_67_65_54_6f_6b_65_6e',
      'query-parameters-page-token--70_61_67_65_2d_74_6f_6b_65_6e',
      'query-parameters-cursor',
    ]);
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids[2]).toBe('query-parameters-cursor');
  });

  it('stays globally unique and stable when colliding values are reordered', () => {
    const values = ['pageToken', 'page-token', 'page-token-eg3ove'];
    const first = buildUniqueOpenApiAnchorIds('query-parameters', values);
    const reorderedValues = [...values].reverse();
    const reordered = buildUniqueOpenApiAnchorIds(
      'query-parameters',
      reorderedValues,
    );

    expect(new Set(first).size).toBe(values.length);
    expect(
      Object.fromEntries(values.map((value, index) => [value, first[index]])),
    ).toEqual(
      Object.fromEntries(
        reorderedValues.map((value, index) => [value, reordered[index]]),
      ),
    );
  });
});
