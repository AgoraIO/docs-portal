import type { Root } from 'fumadocs-core/page-tree';
import { describe, expect, it } from 'vitest';
import {
  getDocVersionSelections,
  getDocVersionTarget,
  resolveDocVersion,
  withDocVersionMetadata,
} from './doc-versions';
import { resolveDocsNavScope } from './docs-nav-scope';

describe('ConvoAI documentation integration', () => {
  it('defaults to the Platform, restores a saved legacy choice and keeps explicit links pinned', () => {
    expect(
      getDocVersionSelections('/en/ai/documentation-versions')[
        'convoai-guides'
      ],
    ).toBe('v2');
    expect(
      resolveDocVersion('/en/ai/v2/build/managed-mode')?.version.label,
    ).toBe('Legacy');
    expect(
      resolveDocVersion('/en/ai/v2/build/managed-mode')?.version.status,
    ).toBe('legacy');
    expect(
      resolveDocVersion('/en/ai/build/managed-mode')?.version.status,
    ).toBeUndefined();
    expect(
      getDocVersionSelections('/en/ai/documentation-versions', {
        convoai: 'v1',
      })['convoai-guides'],
    ).toBe('v1');
    expect(
      getDocVersionSelections(
        '/en/api-reference/api-ref/conversational-ai/documentation-versions',
      )['convoai-api'],
    ).toBe('v2');
    expect(
      getDocVersionSelections('/en/ai/build/managed-mode', {
        convoai: 'v1',
      })['convoai-guides'],
    ).toBe('v2');
  });

  it.each([
    ['build/managed-mode', 'build/managed-mode'],
    ['best-practices/audio-setup', 'best-practices/audio-setup'],
    ['models/asr/openai', 'models/asr/openai'],
    ['models/tts/elevenlabs', 'models/tts/elevenlabs'],
    ['models/avatar/tavus', 'models/avatar/tavus'],
    ['build/start-stop-agent', 'get-started/start-stop-agent'],
    [
      'build/shape-the-conversation/custom-information',
      'build/shape-the-conversation/personalize-conversations',
    ],
    ['reference/event-types', 'reference/event-types'],
    [
      'build/handle-runtime-events/webhooks',
      'build/handle-runtime-events/webhooks',
    ],
    ['release-notes', 'release-notes'],
  ])('switches the real topic %s in both directions', (voice, platform) => {
    expect(getDocVersionTarget(`/en/ai/v2/${voice}`, 'v2')).toEqual({
      href: `/en/ai/${platform}`,
      fallback: false,
    });
    expect(getDocVersionTarget(`/en/ai/${platform}`, 'v1')).toEqual({
      href: `/en/ai/v2/${voice}`,
      fallback: false,
    });
  });

  it.each([
    'get-started/quickstart',
    'best-practices/get-agent-state',
    'best-practices/manual-turn-control',
    'best-practices/optimize-latency',
    'best-practices/regional-restrictions',
    'build/build-server-client',
    'build/send-multimodal-messages',
    'build/transcripts',
    'build/custom-model-integration/audio-output',
    'build/custom-model-integration/custom-llm',
    'build/custom-model-integration/custom-tts',
    'build/handle-runtime-events/debug-agent-failures',
    'build/handle-runtime-events/event-notifications',
    'build/handle-runtime-events/get-runtime-events',
    'build/handle-runtime-events/monitor-agent-runtime',
    'build/handle-runtime-events/retrieve-session-history',
    'build/tools/custom-tools',
    'build/tools/mcp-tools',
    'models/tts/generic-http',
    'models/mllm/fish-audio',
  ])('never switches %s into an unpublished Platform copy', (path) => {
    expect(getDocVersionTarget(`/en/ai/v2/${path}`, 'v2')).toEqual({
      href: '/en/ai?versionFallback=1',
      fallback: true,
    });
    expect(resolveDocVersion(`/en/ai/${path}`)).toBeUndefined();
  });

  it('keeps the shared TEN Agent extension guides outside both versions', () => {
    const path = '/en/ai/reference/ten-agent/create-asr-extension';
    expect(resolveDocVersion(path)).toBeUndefined();
    expect(getDocVersionTarget(path, 'v2')).toBeUndefined();
  });

  it('uses overview fallback for a Platform-only topic and drops incompatible anchors', () => {
    expect(getDocVersionTarget('/en/ai/build/use-your-own-keys', 'v1')).toEqual(
      { href: '/en/ai/v2?versionFallback=1', fallback: true },
    );
    expect(
      getDocVersionTarget('/en/ai/v2/reference/event-types#legacy-event', 'v2')
        ?.href,
    ).toBe('/en/ai/reference/event-types');
  });

  it('switches between the legacy and Platform pricing pages', () => {
    expect(getDocVersionTarget('/en/ai/v2/reference/pricing', 'v2')?.href).toBe(
      '/en/ai/reference/pricing',
    );
    expect(getDocVersionTarget('/en/ai/reference/pricing', 'v1')?.href).toBe(
      '/en/ai/v2/reference/pricing',
    );
  });

  it.each([
    'models/tts/gemini',
    'models/mllm/openai',
    'models/mllm/google-vertex-ai',
  ])('switches between the legacy and Platform %s pages', (path) => {
    expect(getDocVersionTarget(`/en/ai/v2/${path}`, 'v2')?.href).toBe(
      `/en/ai/${path}`,
    );
    expect(getDocVersionTarget(`/en/ai/${path}`, 'v1')?.href).toBe(
      `/en/ai/v2/${path}`,
    );
  });

  it.each([
    ['/en/ai/v2/studio', '/en/ai/studio'],
    ['/en/ai/v2/studio/quickstart', '/en/ai/studio/quickstart'],
    [
      '/en/ai/v2/studio/build/customize-agent',
      '/en/ai/studio/build/customize-agent',
    ],
    [
      '/en/ai/v2/studio/build/integrations',
      '/en/ai/studio/build/customize-agent#integrations',
    ],
    [
      '/en/ai/v2/studio/build/integrations#mcp-servers',
      '/en/ai/studio/build/mcp-servers',
    ],
    ['/en/ai/v2/studio/build/custom-tools', '/en/ai/studio/build/custom-tools'],
    ['/en/ai/v2/studio/deploy/inbound', '/en/ai/studio/deploy/deploy-inbound'],
    [
      '/en/ai/v2/studio/observe/analytics',
      '/en/ai/studio/observe/agent-overview',
    ],
    [
      '/en/ai/v2/studio/observe/call-history',
      '/en/ai/studio/observe/agent-analytics',
    ],
  ])(
    'switches the Agent Studio page %s to its Preview pair',
    (main, preview) => {
      expect(getDocVersionTarget(main, 'v2')?.href).toBe(preview);
      expect(getDocVersionTarget(preview, 'v1')?.href).toBe(main);
    },
  );

  it.each(['/en/ai/device-kit', '/en/ai/ten-agent', '/zh-CN/ai'])(
    'does not claim the shared or independent product %s',
    (path) => {
      expect(resolveDocVersion(path)).toBeUndefined();
    },
  );

  it('shares real guide/API selection without inventing operation equivalence', () => {
    expect(
      getDocVersionSelections(
        '/en/api-reference/api-ref/conversational-ai/documentation-versions',
        { convoai: 'v1' },
      )['convoai-api'],
    ).toBe('v1');
    expect(
      getDocVersionTarget(
        '/en/api-reference/api-ref/conversational-ai/v2/join',
        'v2',
      ),
    ).toEqual({
      href: '/en/api-reference/api-ref/conversational-ai?versionFallback=1',
      fallback: true,
    });
    expect(
      getDocVersionTarget(
        '/en/api-reference/api-ref/conversational-ai/start-session',
        'v1',
      ),
    ).toEqual({
      href: '/en/api-reference/api-ref/conversational-ai/v2?versionFallback=1',
      fallback: true,
    });
    expect(
      resolveDocVersion(
        '/en/api-reference/api-ref/conversational-ai/client-toolkit/android',
      ),
    ).toBeUndefined();
  });

  it('excludes the other edition even when it contains a shared Pricing link', () => {
    const root: Root = {
      name: 'Docs',
      children: [
        {
          type: 'folder',
          name: 'AI',
          index: { type: 'page', name: 'Voice', url: '/en/ai/v2' },
          children: [
            {
              type: 'page',
              name: 'Managed mode',
              url: '/en/ai/v2/build/managed-mode',
            },
            {
              type: 'page',
              name: 'Pricing',
              url: '/en/ai/v2/reference/pricing',
            },
            {
              type: 'page',
              name: 'REST API',
              url: '/en/api-reference/api-ref/conversational-ai/v2',
            },
            {
              type: 'page',
              name: 'Other edition API',
              url: '/en/api-reference/api-ref/conversational-ai',
            },
            {
              type: 'folder',
              name: 'Platform',
              index: { type: 'page', name: 'Platform', url: '/en/ai' },
              children: [
                { type: 'separator', name: 'API operations' },
                {
                  type: 'page',
                  name: 'Pricing',
                  url: '/en/ai/v2/reference/pricing',
                },
                {
                  type: 'page',
                  name: 'Managed mode',
                  url: '/en/ai/build/managed-mode',
                },
              ],
            },
            { type: 'page', name: 'Device Kit', url: '/en/ai/device-kit' },
          ],
        },
      ],
    };
    const scope = resolveDocsNavScope({
      root,
      tab: 'ai',
      activePath: '/en/ai/v2/build/managed-mode',
      getNodeMeta: () => undefined,
    });
    expect(
      scope?.sidebarRoot.children.map((node) =>
        node.type === 'page' ? node.url : node.name,
      ),
    ).toEqual([
      '/en/ai/v2/build/managed-mode',
      '/en/ai/v2/reference/pricing',
      '/en/api-reference/api-ref/conversational-ai/v2',
    ]);
    expect(scope?.header).not.toHaveProperty('backHref');
  });

  it('gives fixed Markdown URLs the correct edition identity', () => {
    expect(
      withDocVersionMetadata(
        '# Managed mode\n\nBody',
        '/en/ai/v2/build/managed-mode',
      ),
    ).toContain('Documentation version: Legacy');
    expect(
      withDocVersionMetadata(
        '# Managed mode\n\nBody',
        '/en/ai/build/managed-mode',
      ),
    ).toContain('/llms/doc-versions-convoai-guides-v2.txt');
    expect(
      withDocVersionMetadata('# Device Kit\n\nBody', '/en/ai/device-kit'),
    ).toBe('# Device Kit\n\nBody');
  });
});
