import { describe, expect, it } from 'vitest';
import {
  getOpenApiEndpointUrl,
  getOpenApiLaneLocales,
  getOpenApiLanes,
  getOpenApiOperationIds,
  getOpenApiPrerenderPaths,
  resolveOpenApiEndpointRoute,
  resolveOpenApiLaneRoute,
} from './lanes';

describe('openapi lanes', () => {
  it('describes each YAML lane as one IA mapping record', () => {
    expect(
      getOpenApiLanes().filter((lane) =>
        getOpenApiLaneLocales(lane).includes('en'),
      ),
    ).toEqual([
      expect.objectContaining({
        id: 'convoai-v2',
        locales: ['en'],
        publicSourceUrl: {
          en: '/openapi/conversational-ai/rest-api.en.yaml',
          'zh-CN': '/openapi/conversational-ai/rest-api.en.yaml',
        },
        routePrefix: 'api-reference/api-ref/conversational-ai/v2',
        sourcePath: {
          en: 'content/openapi/conversational-ai/rest-api.en.yaml',
          'zh-CN': 'content/openapi/conversational-ai/rest-api.en.yaml',
        },
        tab: 'api-reference',
      }),
      expect.objectContaining({
        id: 'rtc-rest',
        locales: ['en'],
        publicSourceUrl: {
          en: '/openapi/rtc/channel-management.en.yaml',
          'zh-CN': '/openapi/rtc/channel-management.en.yaml',
        },
        routePrefix: 'api-reference/api-ref/rtc',
        sourcePath: {
          en: 'content/openapi/rtc/channel-management.en.yaml',
          'zh-CN': 'content/openapi/rtc/channel-management.en.yaml',
        },
        tab: 'api-reference',
      }),
      expect.objectContaining({
        id: 'signaling-rest',
        routePrefix: 'api-reference/api-ref/signaling',
        tab: 'api-reference',
      }),
      expect.objectContaining({
        id: 'cloud-recording-rest',
        routePrefix: 'api-reference/api-ref/cloud-recording',
        tab: 'api-reference',
      }),
      expect.objectContaining({
        id: 'cloud-transcoding-rest',
        routePrefix: 'api-reference/api-ref/cloud-transcoding',
        tab: 'api-reference',
      }),
      expect.objectContaining({
        id: 'media-gateway-rest',
        locales: ['en'],
        publicSourceUrl: {
          en: '/openapi/media-gateway/media-gateway.en.yaml',
          'zh-CN': '/openapi/media-gateway/media-gateway.en.yaml',
        },
        routePrefix: 'api-reference/api-ref/rtmp-gateway',
        sourcePath: {
          en: 'content/openapi/media-gateway/media-gateway.en.yaml',
          'zh-CN': 'content/openapi/media-gateway/media-gateway.en.yaml',
        },
        tab: 'api-reference',
      }),
      expect.objectContaining({
        id: 'speech-to-text-rest',
        routePrefix: 'api-reference/api-ref/speech-to-text',
        tab: 'api-reference',
      }),
      expect.objectContaining({
        id: 'convoai-platform',
        routePrefix: 'api-reference/api-ref/conversational-ai',
        tab: 'api-reference',
      }),
    ]);
  });

  it('builds endpoint and parent URLs from the lane mapping', () => {
    const [lane] = getOpenApiLanes();

    expect(lane.parentUrl.en).toBe(
      '/en/api-reference/api-ref/conversational-ai/v2',
    );
    expect(getOpenApiEndpointUrl(lane, 'en', 'start-agent')).toBe(
      '/en/api-reference/api-ref/conversational-ai/v2/join',
    );
    const zhCnLane = getOpenApiLanes().find((item) => item.id === 'convoai');
    expect(
      zhCnLane && getOpenApiEndpointUrl(zhCnLane, 'zh-CN', 'start-agent'),
    ).toBe('/zh-CN/api-reference/api-ref/conversational-ai/join');
  });

  it('resolves endpoint routes without product-specific loader logic', () => {
    expect(
      resolveOpenApiEndpointRoute('en', 'api-reference', [
        'api-ref',
        'conversational-ai',
        'v2',
        'join',
      ]),
    ).toMatchObject({
      lane: expect.objectContaining({ id: 'convoai-v2' }),
      operationId: 'start-agent',
      routeLeaf: 'join',
      url: '/en/api-reference/api-ref/conversational-ai/v2/join',
    });
  });

  it('resolves the Platform lane at the root and the legacy lane under /v2', () => {
    const platformSlug = [
      'api-ref',
      'conversational-ai',
      'start-session',
    ];

    expect(
      resolveOpenApiEndpointRoute('en', 'api-reference', platformSlug),
    ).toMatchObject({
      lane: expect.objectContaining({ id: 'convoai-platform' }),
      operationId: 'start-session',
      url: '/en/api-reference/api-ref/conversational-ai/start-session',
    });
    expect(
      resolveOpenApiLaneRoute('en', 'api-reference', platformSlug)?.id,
    ).toBe('convoai-platform');
    expect(
      resolveOpenApiLaneRoute('en', 'api-reference', [
        'api-ref',
        'conversational-ai',
        'v2',
        'join',
      ])?.id,
    ).toBe('convoai-v2');
  });

  it('derives operation order and static paths from lane operations', () => {
    const [lane] = getOpenApiLanes();

    expect(getOpenApiOperationIds(lane)).toEqual([
      'start-agent',
      'stop-agent',
      'agent-update',
      'query-agent-status',
      'get-agent-list',
      'agent-speak',
      'agent-interrupt',
      'agent-think',
      'get-history',
      'get-turns',
    ]);
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/conversational-ai/v2/join',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/conversational-ai/speak-session',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/conversational-ai/inject-session',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/conversational-ai/interrupt-session',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/conversational-ai/get-session-history',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/rtc/query-channel-list',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/signaling/peer-to-peer-message',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/cloud-recording/acquire',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/cloud-transcoding/acquire',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/rtmp-gateway/create-streaming-key',
    );
    expect(getOpenApiPrerenderPaths()).toContain(
      '/en/api-reference/api-ref/speech-to-text/join',
    );
    expect(getOpenApiPrerenderPaths()).not.toContain(
      '/en/api-reference/versioning-demo/v1/widgets',
    );
    expect(getOpenApiPrerenderPaths()).not.toContain(
      '/en/api-reference/versioning-demo/v2/list-widgets',
    );
    expect(
      getOpenApiPrerenderPaths().filter((url) => url.startsWith('/en/')),
    ).toHaveLength(90);
    expect(
      getOpenApiPrerenderPaths().filter((url) => url.startsWith('/zh-CN/')),
    ).toHaveLength(140);
  });

  it('resolves RTC REST endpoint routes in the api-reference tab', () => {
    expect(
      resolveOpenApiEndpointRoute('en', 'api-reference', [
        'api-ref',
        'rtc',
        'query-channel-list',
      ]),
    ).toMatchObject({
      lane: expect.objectContaining({ id: 'rtc-rest' }),
      operationId: 'cma-query-channel-list',
      routeLeaf: 'query-channel-list',
      url: '/en/api-reference/api-ref/rtc/query-channel-list',
    });
  });

  it('resolves signaling REST endpoint routes in the api-reference tab', () => {
    expect(
      resolveOpenApiEndpointRoute('en', 'api-reference', [
        'api-ref',
        'signaling',
        'peer-to-peer-message',
      ]),
    ).toMatchObject({
      lane: expect.objectContaining({ id: 'signaling-rest' }),
      operationId: 'send-peer-message',
      routeLeaf: 'peer-to-peer-message',
      url: '/en/api-reference/api-ref/signaling/peer-to-peer-message',
    });
  });

  it('resolves Cloud Recording REST endpoint routes in the api-reference tab', () => {
    expect(
      resolveOpenApiEndpointRoute('en', 'api-reference', [
        'api-ref',
        'cloud-recording',
        'acquire',
      ]),
    ).toMatchObject({
      lane: expect.objectContaining({ id: 'cloud-recording-rest' }),
      operationId: 'acquire-cloud-recording-resource',
      routeLeaf: 'acquire',
      url: '/en/api-reference/api-ref/cloud-recording/acquire',
    });
  });

  it('keeps Cloud Recording endpoint titles aligned with the legacy REST pages', () => {
    const route = resolveOpenApiEndpointRoute('en', 'api-reference', [
      'api-ref',
      'cloud-recording',
      'acquire',
    ]);

    expect(route?.lane.operations).toMatchObject({
      'acquire-cloud-recording-resource': {
        title: { en: 'Acquire a resource ID' },
      },
      'start-cloud-recording': {
        title: { en: 'Start a cloud recording task' },
      },
      'update-cloud-recording': {
        title: { en: 'Update task settings' },
      },
      'update-cloud-recording-layout': {
        title: { en: 'Update layout' },
      },
      'query-cloud-recording': {
        title: { en: 'Query status' },
      },
      'stop-cloud-recording': {
        title: { en: 'Stop a cloud recording task' },
      },
    });
  });

  it('resolves Cloud Transcoding REST endpoint routes in the api-reference tab', () => {
    expect(
      resolveOpenApiEndpointRoute('en', 'api-reference', [
        'api-ref',
        'cloud-transcoding',
        'acquire',
      ]),
    ).toMatchObject({
      lane: expect.objectContaining({ id: 'cloud-transcoding-rest' }),
      operationId: 'acquire-cloud-transcoding-builder-token',
      routeLeaf: 'acquire',
      url: '/en/api-reference/api-ref/cloud-transcoding/acquire',
    });
  });

  it('resolves Media Gateway REST endpoint routes in the api-reference tab', () => {
    expect(
      resolveOpenApiEndpointRoute('en', 'api-reference', [
        'api-ref',
        'rtmp-gateway',
        'create-streaming-key',
      ]),
    ).toMatchObject({
      lane: expect.objectContaining({ id: 'media-gateway-rest' }),
      operationId: 'create-media-gateway-streaming-key',
      routeLeaf: 'create-streaming-key',
      url: '/en/api-reference/api-ref/rtmp-gateway/create-streaming-key',
    });
  });

  it('does not match the api-reference catalog routes to any lane', () => {
    for (const slug of [['recipes'], ['sdks'], ['faq'], ['api-ref']]) {
      expect(resolveOpenApiLaneRoute('en', 'api-reference', slug)).toBeNull();
    }
  });
});
