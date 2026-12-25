import type { Root } from 'fumadocs-core/page-tree';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { zhCNApiReferenceCards } from './api-reference-cards-data.zh-cn';
import type { DocsSidebarNode } from './docs-tree';

const { resolveDocsLastUpdatedMetadataMock } = vi.hoisted(() => ({
  resolveDocsLastUpdatedMetadataMock: vi.fn(),
}));

vi.mock('./docs-last-updated.server', () => ({
  resolveDocsLastUpdatedMetadata: resolveDocsLastUpdatedMetadataMock,
}));

import {
  loadDocsPagePayload,
  loadDocsSearchIndex,
  loadDocsTabIndex,
  normalizeZhCnEmbeddedApiSidebar,
  revealActiveSidebarPath,
} from './docs-page.server';
import { type PageWithSource, source } from './source.server';
import { resolveZhCnProductIaRedirect } from './zh-cn-product-ia-redirects';

vi.mock('./source.server', () => ({
  getPageMarkdownUrl: (page: { url: string }, platform?: string) => {
    const url = platform ? `${page.url}/${platform}.md` : `${page.url}.md`;

    return {
      segments: url.split('/').filter(Boolean),
      url,
    };
  },
  source: {
    getNodeMeta: vi.fn(),
    getPage: vi.fn(),
    getPages: vi.fn(),
    getPageTree: vi.fn(),
  },
}));

const mockedGetPage = source.getPage as unknown as ReturnType<typeof vi.fn>;
const mockedGetPages = source.getPages as unknown as ReturnType<typeof vi.fn>;
const mockedGetPageTree = source.getPageTree as unknown as ReturnType<
  typeof vi.fn
>;
const mockedGetNodeMeta = source.getNodeMeta as unknown as ReturnType<
  typeof vi.fn
>;

const pageTree: Root = {
  children: [
    {
      $id: 'en-root',
      children: [
        {
          $id: 'introduction-folder',
          children: [
            {
              $id: 'introduction-get-started',
              icon: 'BookOpen',
              name: 'Get started',
              type: 'separator',
            },
            {
              $id: 'introduction-about-agora',
              name: 'About Agora',
              type: 'page',
              url: '/en/introduction/about-agora',
            },
          ],
          name: 'Introduction',
          root: true,
          type: 'folder',
        },
        {
          $id: 'ai-folder',
          children: [
            {
              $id: 'ai-choose-your-path-separator',
              name: 'Get started',
              type: 'separator',
            },
            {
              $id: 'ai-device-kit-entry',
              name: 'Deploy to IoT devices',
              type: 'page',
              url: '/en/ai/v2/choose-your-path/quickstart-device-kit',
            },
            {
              $id: 'ai-device-kit-folder',
              children: [
                {
                  $id: 'device-kit-start-here-separator',
                  name: 'Start here',
                  type: 'separator',
                },
                {
                  $id: 'device-kit-start-here-folder',
                  children: [
                    {
                      $id: 'device-kit-quickstart',
                      name: 'Quickstart',
                      type: 'page',
                      url: '/en/ai/device-kit/start-here/quickstart',
                    },
                    {
                      $id: 'device-kit-enable-services',
                      name: 'Enable services',
                      type: 'page',
                      url: '/en/ai/device-kit/reference/enable-services',
                    },
                  ],
                  name: 'Start here',
                  type: 'folder',
                },
                {
                  $id: 'device-kit-build-separator',
                  name: 'Build',
                  type: 'separator',
                },
                {
                  $id: 'device-kit-build-folder',
                  children: [
                    {
                      $id: 'device-kit-build-baseline-separator',
                      name: 'Baseline bring-up',
                      type: 'separator',
                    },
                    {
                      $id: 'device-kit-run-r1-demo',
                      name: 'Run the R1 demo',
                      type: 'page',
                      url: '/en/ai/device-kit/build/run-the-r1-demo',
                    },
                    {
                      $id: 'device-kit-run-demo-server',
                      name: 'Run the demo server',
                      type: 'page',
                      url: '/en/ai/device-kit/build/run-the-demo-server',
                    },
                    {
                      $id: 'device-kit-demo-server-apis',
                      name: 'Demo server APIs',
                      type: 'page',
                      url: '/en/ai/device-kit/build/demo-server-apis',
                    },
                    {
                      $id: 'device-kit-build-device-setup-separator',
                      name: 'Device setup',
                      type: 'separator',
                    },
                    {
                      $id: 'device-kit-configure-network',
                      name: 'Configure device network',
                      type: 'page',
                      url: '/en/ai/device-kit/build/configure-device-network',
                    },
                    {
                      $id: 'device-kit-device-controls',
                      name: 'Device controls',
                      type: 'page',
                      url: '/en/ai/device-kit/build/device-controls',
                    },
                    {
                      $id: 'device-kit-build-firmware-separator',
                      name: 'Firmware integration',
                      type: 'separator',
                    },
                    {
                      $id: 'device-kit-build-flash',
                      name: 'Build and flash firmware',
                      type: 'page',
                      url: '/en/ai/device-kit/build/build-and-flash-firmware',
                    },
                    {
                      $id: 'device-kit-build-architecture-separator',
                      name: 'System architecture',
                      type: 'separator',
                    },
                    {
                      $id: 'device-kit-architecture-overview',
                      name: 'Architecture overview',
                      type: 'page',
                      url: '/en/ai/device-kit/build/architecture-overview',
                    },
                    {
                      $id: 'device-kit-specs',
                      name: 'Specifications and compatibility',
                      type: 'page',
                      url: '/en/ai/device-kit/build/specifications-and-compatibility',
                    },
                  ],
                  name: 'Build',
                  type: 'folder',
                },
                {
                  $id: 'device-kit-plan-rollout-separator',
                  name: 'Plan rollout',
                  type: 'separator',
                },
                {
                  $id: 'device-kit-plan-rollout-folder',
                  children: [
                    {
                      $id: 'device-kit-pricing',
                      name: 'Pricing',
                      type: 'page',
                      url: '/en/ai/device-kit/plan-rollout/pricing',
                    },
                    {
                      $id: 'device-kit-release-notes',
                      name: 'Release notes',
                      type: 'page',
                      url: '/en/ai/device-kit/plan-rollout/release-notes',
                    },
                  ],
                  name: 'Plan rollout',
                  type: 'folder',
                },
              ],
              index: {
                $id: 'device-kit-index',
                name: 'Convo AI Device Kit',
                type: 'page',
                url: '/en/ai/device-kit',
              },
              name: 'Convo AI Device Kit',
              type: 'folder',
            },
            {
              $id: 'ai-quickstart',
              name: 'Quickstart',
              type: 'page',
              url: '/en/ai/v2/get-started/quickstart',
            },
          ],
          index: {
            $id: 'ai-index',
            name: 'AI',
            type: 'page',
            url: '/en/ai/v2',
          },
          name: 'AI',
          root: true,
          type: 'folder',
        },
      ],
      name: 'English',
      type: 'folder',
    },
  ],
  name: 'Docs',
};

const platformGroupPageTree: Root = {
  children: [
    {
      $id: 'en-root',
      children: [
        {
          $id: 'ai-folder',
          children: [
            {
              $id: 'ai-get-started-separator',
              name: 'Get started',
              type: 'separator',
            },
            {
              $id: 'ai-platform-split-folder',
              children: [
                {
                  $id: 'ai-platform-split-ios',
                  name: 'iOS',
                  type: 'page',
                  url: '/en/ai/v2/get-started/platform-split/ios',
                },
                {
                  $id: 'ai-platform-split-android',
                  name: 'Android',
                  type: 'page',
                  url: '/en/ai/v2/get-started/platform-split/android',
                },
              ],
              index: {
                $id: 'ai-platform-split-index',
                name: 'Split platform page',
                type: 'page',
                url: '/en/ai/v2/get-started/platform-split',
              },
              name: 'Split platform page',
              type: 'folder',
            },
          ],
          index: {
            $id: 'ai-index',
            name: 'AI',
            type: 'page',
            url: '/en/ai/v2',
          },
          name: 'AI',
          root: true,
          type: 'folder',
        },
      ],
      name: 'English',
      type: 'folder',
    },
  ],
  name: 'Docs',
};

const apiReferencePageTree: Root = {
  children: [
    {
      $id: 'en-root',
      children: [
        {
          $id: 'api-reference-folder',
          children: [
            {
              $id: 'api-reference-recipes-entry',
              name: 'Recipes',
              type: 'page',
              url: '/en/api-reference/voice-ai-recipes',
            },
            {
              $id: 'api-reference-recipes-folder',
              children: [
                {
                  $id: 'api-reference-recipes-quickstarts-separator',
                  name: 'Quickstarts',
                  type: 'separator',
                },
                {
                  $id: 'api-reference-recipes-python-quickstart',
                  name: 'Python Quickstart',
                  type: 'page',
                  url: '/en/api-reference/recipes/python-quickstart',
                },
                {
                  $id: 'api-reference-recipes-go-quickstart',
                  name: 'Golang Quickstart',
                  type: 'page',
                  url: '/en/api-reference/recipes/golang-quickstart',
                },
                {
                  $id: 'api-reference-recipes-nextjs-quickstart',
                  name: 'NextJS Quickstart',
                  type: 'page',
                  url: '/en/api-reference/recipes/nextjs-quickstart',
                },
                {
                  $id: 'api-reference-recipes-integration-separator',
                  name: 'Integration patterns',
                  type: 'separator',
                },
                {
                  $id: 'api-reference-recipes-custom-llm',
                  name: 'Custom LLM',
                  type: 'page',
                  url: '/en/api-reference/recipes/custom-llm',
                },
                {
                  $id: 'api-reference-recipes-custom-modalities',
                  name: 'Custom Modalities',
                  type: 'page',
                  url: '/en/api-reference/recipes/custom-modalities',
                },
                {
                  $id: 'api-reference-recipes-use-cases-separator',
                  name: 'Use cases',
                  type: 'separator',
                },
                {
                  $id: 'api-reference-recipes-wellness-coach',
                  name: 'Wellness Coach',
                  type: 'page',
                  url: '/en/api-reference/recipes/wellness-coach',
                },
                {
                  $id: 'api-reference-recipes-thymia-biomarkers',
                  name: 'Thymia Biomarkers',
                  type: 'page',
                  url: '/en/api-reference/recipes/thymia-biomarkers',
                },
              ],
              index: {
                $id: 'api-reference-recipes-index',
                name: 'Recipes',
                type: 'page',
                url: '/en/api-reference/recipes',
              },
              name: 'Recipes',
              type: 'folder',
            },
            {
              $id: 'api-reference-conversational-ai-folder',
              children: [
                {
                  $id: 'api-reference-conversational-ai-authentication',
                  name: 'Authentication',
                  type: 'page',
                  url: '/en/api-reference/api-ref/conversational-ai/v2/authentication',
                },
              ],
              index: {
                $id: 'api-reference-conversational-ai-index',
                name: 'Conversational AI',
                type: 'page',
                url: '/en/api-reference/api-ref/conversational-ai/v2',
              },
              name: 'Conversational AI',
              type: 'folder',
            },
            {
              $id: 'api-reference-rtc-folder',
              children: [
                {
                  $id: 'api-reference-rtc-android-folder',
                  children: [
                    {
                      $id: 'api-reference-rtc-android-current-folder',
                      children: [
                        {
                          $id: 'api-reference-rtc-android-current-overview',
                          name: 'Overview',
                          type: 'page',
                          url: '/en/api-reference/rtc/android/overview',
                        },
                      ],
                      index: {
                        $id: 'api-reference-rtc-android-current-index',
                        name: 'Android API Reference',
                        type: 'page',
                        url: '/en/api-reference/rtc/android',
                      },
                      name: 'Current',
                      type: 'folder',
                    },
                    {
                      $id: 'api-reference-rtc-android-4-6-0-folder',
                      children: [
                        {
                          $id: 'api-reference-rtc-android-4-6-0-overview',
                          name: 'Overview',
                          type: 'page',
                          url: '/en/api-reference/rtc/android/4.6.0/overview',
                        },
                      ],
                      index: {
                        $id: 'api-reference-rtc-android-4-6-0-index',
                        name: 'Android API Reference',
                        type: 'page',
                        url: '/en/api-reference/rtc/android/4.6.0',
                      },
                      name: '4.6.0',
                      type: 'folder',
                    },
                  ],
                  index: {
                    $id: 'api-reference-rtc-android-index',
                    name: 'Android API Reference',
                    type: 'page',
                    url: '/en/api-reference/rtc/android',
                  },
                  name: 'Android API Reference',
                  type: 'folder',
                },
              ],
              index: {
                $id: 'api-reference-rtc-index',
                name: 'RTC API Reference',
                type: 'page',
                url: '/en/api-reference/api-ref/rtc',
              },
              name: 'RTC',
              type: 'folder',
            },
          ],
          index: {
            $id: 'api-reference-index',
            name: 'API Reference',
            type: 'page',
            url: '/en/api-reference',
          },
          name: 'API Reference',
          root: true,
          type: 'folder',
        },
      ],
      name: 'English',
      type: 'folder',
    },
  ],
  name: 'Docs',
};

function createChatApiReferencePageTree(): Root {
  return {
    children: [
      {
        $id: 'en-root',
        children: [
          {
            $id: 'api-reference-folder',
            children: [
              {
                $id: 'api-reference-api-ref-folder',
                children: [
                  {
                    $id: 'api-reference-api-ref-im-folder',
                    children: [
                      {
                        $id: 'api-reference-api-ref-im-model-separator',
                        icon: 'Play',
                        name: 'Understand the server-side model',
                        type: 'separator',
                      },
                      {
                        $id: 'api-reference-api-ref-im-limitations',
                        name: 'Limitations',
                        type: 'page',
                        url: '/en/api-reference/api-ref/im/limitations',
                      },
                      {
                        $id: 'api-reference-api-ref-im-messaging-separator',
                        icon: 'MessageSquare',
                        name: 'Manage messaging and users',
                        type: 'separator',
                      },
                      {
                        $id: 'api-reference-api-ref-im-message-management',
                        name: 'Message management',
                        type: 'page',
                        url: '/en/api-reference/api-ref/im/message-management',
                      },
                      {
                        $id: 'api-reference-api-ref-im-groups-separator',
                        icon: 'Users',
                        name: 'Manage groups, rooms, and threads',
                        type: 'separator',
                      },
                      {
                        $id: 'api-reference-api-ref-im-chat-group-management',
                        name: 'Chat group management',
                        type: 'page',
                        url: '/en/api-reference/api-ref/im/chat-group-management',
                      },
                    ],
                    index: {
                      $id: 'api-reference-api-ref-im-index',
                      name: 'Chat',
                      type: 'page',
                      url: '/en/api-reference/api-ref/im',
                    },
                    name: 'Chat',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'api-reference-api-ref-index',
                  name: 'API reference',
                  type: 'page',
                  url: '/en/api-reference/api-ref',
                },
                name: 'API Reference',
                type: 'folder',
              },
            ],
            index: {
              $id: 'api-reference-index',
              name: 'API Reference',
              type: 'page',
              url: '/en/api-reference',
            },
            name: 'API Reference',
            root: true,
            type: 'folder',
          },
        ],
        name: 'English',
        type: 'folder',
      },
    ],
    name: 'Docs',
  };
}

const realtimeMediaPageTree: Root = {
  children: [
    {
      $id: 'en-root',
      children: [
        {
          $id: 'realtime-media-folder',
          children: [
            {
              $id: 'realtime-media-build-live-interaction-separator',
              name: 'Build Live Interaction',
              type: 'separator',
            },
            {
              $id: 'realtime-media-rtc-folder',
              children: [
                {
                  $id: 'realtime-media-rtc-android-folder',
                  children: [
                    {
                      $id: 'realtime-media-rtc-android-quick-start-folder',
                      children: [
                        {
                          $id: 'realtime-media-rtc-android-quick-start-build',
                          name: 'Build from scratch',
                          type: 'page',
                          url: '/en/realtime-media/rtc/android/quick-start/build-from-scratch',
                        },
                        {
                          $id: 'realtime-media-rtc-android-quick-start-ai',
                          name: 'Integrate with AI tools',
                          type: 'page',
                          url: '/en/realtime-media/rtc/android/quick-start/integrate-with-ai-tools',
                        },
                      ],
                      index: {
                        $id: 'realtime-media-rtc-android-quick-start-index',
                        name: 'Quick Start',
                        type: 'page',
                        url: '/en/realtime-media/rtc/android/quick-start',
                      },
                      name: 'Quick Start',
                      type: 'folder',
                    },
                    {
                      $id: 'realtime-media-rtc-android-audio-folder',
                      children: [
                        {
                          $id: 'realtime-media-rtc-android-audio-profiles',
                          name: 'Audio profiles and quality',
                          type: 'page',
                          url: '/en/realtime-media/rtc/android/audio/audio-profiles-and-quality',
                        },
                      ],
                      index: {
                        $id: 'realtime-media-rtc-android-audio-index',
                        name: 'Audio',
                        type: 'page',
                        url: '/en/realtime-media/rtc/android/audio',
                      },
                      name: 'Audio',
                      type: 'folder',
                    },
                    {
                      $id: 'realtime-media-rtc-android-video-folder',
                      children: [
                        {
                          $id: 'realtime-media-rtc-android-video-profiles',
                          name: 'Video profiles and quality',
                          type: 'page',
                          url: '/en/realtime-media/rtc/android/video/video-profiles-and-quality',
                        },
                      ],
                      index: {
                        $id: 'realtime-media-rtc-android-video-index',
                        name: 'Video',
                        type: 'page',
                        url: '/en/realtime-media/rtc/android/video',
                      },
                      name: 'Video',
                      type: 'folder',
                    },
                  ],
                  index: {
                    $id: 'realtime-media-rtc-android-index',
                    name: 'Android',
                    type: 'page',
                    url: '/en/realtime-media/rtc/android',
                  },
                  name: 'Android',
                  type: 'folder',
                },
                {
                  $id: 'realtime-media-rtc-macos-folder',
                  children: [
                    {
                      $id: 'realtime-media-rtc-macos-audio-folder',
                      children: [
                        {
                          $id: 'realtime-media-rtc-macos-audio-profiles',
                          name: 'Audio profiles and quality',
                          type: 'page',
                          url: '/en/realtime-media/rtc/macOS/audio/audio-profiles-and-quality',
                        },
                      ],
                      index: {
                        $id: 'realtime-media-rtc-macos-audio-index',
                        name: 'Audio',
                        type: 'page',
                        url: '/en/realtime-media/rtc/macOS/audio',
                      },
                      name: 'Audio',
                      type: 'folder',
                    },
                  ],
                  index: {
                    $id: 'realtime-media-rtc-macos-index',
                    name: 'macOS',
                    type: 'page',
                    url: '/en/realtime-media/rtc/macOS',
                  },
                  name: 'macOS',
                  type: 'folder',
                },
                {
                  $id: 'realtime-media-rtc-quick-start-folder',
                  children: [
                    {
                      $id: 'realtime-media-rtc-quick-start-build',
                      name: 'Build from scratch',
                      type: 'page',
                      url: '/en/realtime-media/rtc/quick-start/build-from-scratch',
                    },
                  ],
                  index: {
                    $id: 'realtime-media-rtc-quick-start-index',
                    name: 'Quick Start',
                    type: 'page',
                    url: '/en/realtime-media/rtc/quick-start',
                  },
                  name: 'Quick Start',
                  type: 'folder',
                },
                {
                  $id: 'realtime-media-rtc-audio-folder',
                  children: [
                    {
                      $id: 'realtime-media-rtc-audio-profiles',
                      name: 'Audio profiles and quality',
                      type: 'page',
                      url: '/en/realtime-media/rtc/audio/audio-profiles-and-quality',
                    },
                  ],
                  index: {
                    $id: 'realtime-media-rtc-audio-index',
                    name: 'Audio',
                    type: 'page',
                    url: '/en/realtime-media/rtc/audio',
                  },
                  name: 'Audio',
                  type: 'folder',
                },
                {
                  $id: 'realtime-media-rtc-video-folder',
                  children: [
                    {
                      $id: 'realtime-media-rtc-video-profiles',
                      name: 'Video profiles and quality',
                      type: 'page',
                      url: '/en/realtime-media/rtc/video/video-profiles-and-quality',
                    },
                  ],
                  index: {
                    $id: 'realtime-media-rtc-video-index',
                    name: 'Video',
                    type: 'page',
                    url: '/en/realtime-media/rtc/video',
                  },
                  name: 'Video',
                  type: 'folder',
                },
              ],
              index: {
                $id: 'realtime-media-rtc-index',
                name: 'Voice & Video',
                type: 'page',
                url: '/en/realtime-media/rtc',
              },
              name: 'Voice & Video',
              type: 'folder',
            },
            {
              $id: 'realtime-media-rtm-folder',
              children: [],
              index: {
                $id: 'realtime-media-rtm-index',
                name: 'RTM',
                type: 'page',
                url: '/en/realtime-media/rtm',
              },
              name: 'Signaling',
              type: 'folder',
            },
          ],
          index: {
            $id: 'realtime-media-index',
            name: 'Overview',
            type: 'page',
            url: '/en/realtime-media',
          },
          name: 'Realtime & Media',
          root: true,
          type: 'folder',
        },
      ],
      name: 'English',
      type: 'folder',
    },
  ],
  name: 'Docs',
};

function createRealtimeMediaApiReferenceJumpPageTree(): Root {
  return {
    children: [
      {
        $id: 'en-root',
        children: [
          {
            $id: 'realtime-media-folder',
            children: [
              {
                $id: 'realtime-media-rtc-folder',
                children: [
                  {
                    $id: 'realtime-media-rtc-voice-quickstart',
                    name: 'Voice Quickstart',
                    type: 'page',
                    url: '/en/realtime-media/rtc/voice-quickstart',
                  },
                  {
                    $id: 'realtime-media-rtc-reference-separator',
                    name: 'Reference',
                    type: 'separator',
                  },
                  {
                    $id: 'realtime-media-rtc-reference-folder',
                    children: [
                      {
                        $id: 'realtime-media-rtc-release-notes',
                        name: 'Release Notes',
                        type: 'page',
                        url: '/en/realtime-media/rtc/reference/release-notes',
                      },
                    ],
                    name: 'Reference',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'realtime-media-rtc-index',
                  name: 'Voice & Video',
                  type: 'page',
                  url: '/en/realtime-media/rtc',
                },
                name: 'Voice & Video',
                type: 'folder',
              },
              {
                $id: 'realtime-media-broadcast-streaming-folder',
                children: [
                  {
                    $id: 'realtime-media-broadcast-streaming-reference-separator',
                    name: 'Reference',
                    type: 'separator',
                  },
                  {
                    $id: 'realtime-media-broadcast-streaming-reference-folder',
                    children: [
                      {
                        $id: 'realtime-media-broadcast-streaming-pricing',
                        name: 'Pricing',
                        type: 'page',
                        url: '/en/realtime-media/broadcast-streaming/reference/pricing',
                      },
                    ],
                    name: 'Reference',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'realtime-media-broadcast-streaming-index',
                  name: 'Broadcast Streaming',
                  type: 'page',
                  url: '/en/realtime-media/broadcast-streaming',
                },
                name: 'Broadcast Streaming',
                type: 'folder',
              },
              {
                $id: 'realtime-media-interactive-live-streaming-folder',
                children: [
                  {
                    $id: 'realtime-media-interactive-live-streaming-reference-separator',
                    name: 'Reference',
                    type: 'separator',
                  },
                  {
                    $id: 'realtime-media-interactive-live-streaming-reference-folder',
                    children: [
                      {
                        $id: 'realtime-media-interactive-live-streaming-pricing',
                        name: 'Pricing',
                        type: 'page',
                        url: '/en/realtime-media/interactive-live-streaming/reference/pricing',
                      },
                      {
                        $id: 'realtime-media-interactive-live-streaming-agora-console-rest-api',
                        name: 'Agora Console REST API',
                        type: 'page',
                        url: '/en/realtime-media/interactive-live-streaming/reference/agora-console-rest-api',
                      },
                    ],
                    name: 'Reference',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'realtime-media-interactive-live-streaming-index',
                  name: 'Interactive Live Streaming',
                  type: 'page',
                  url: '/en/realtime-media/interactive-live-streaming',
                },
                name: 'Interactive Live Streaming',
                type: 'folder',
              },
              {
                $id: 'realtime-media-cloud-recording-folder',
                children: [
                  {
                    $id: 'realtime-media-cloud-recording-reference-separator',
                    name: 'Reference',
                    type: 'separator',
                  },
                  {
                    $id: 'realtime-media-cloud-recording-reference-folder',
                    children: [
                      {
                        $id: 'realtime-media-cloud-recording-pricing',
                        name: 'Pricing',
                        type: 'page',
                        url: '/en/realtime-media/cloud-recording/reference/pricing',
                      },
                      {
                        $id: 'realtime-media-cloud-recording-restful-authentication',
                        name: 'RESTful authentication',
                        type: 'page',
                        url: '/en/realtime-media/cloud-recording/reference/restful-authentication',
                      },
                    ],
                    name: 'Reference',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'realtime-media-cloud-recording-index',
                  name: 'Cloud Recording',
                  type: 'page',
                  url: '/en/realtime-media/cloud-recording',
                },
                name: 'Cloud Recording',
                type: 'folder',
              },
              {
                $id: 'realtime-media-whiteboard-folder',
                children: [
                  {
                    $id: 'realtime-media-whiteboard-reference-separator',
                    name: 'Reference',
                    type: 'separator',
                  },
                  {
                    $id: 'realtime-media-whiteboard-reference-folder',
                    children: [
                      {
                        $id: 'realtime-media-whiteboard-pricing',
                        name: 'Pricing',
                        type: 'page',
                        url: '/en/realtime-media/whiteboard/reference/pricing',
                      },
                      {
                        $id: 'realtime-media-whiteboard-rest-api',
                        name: 'REST API',
                        type: 'page',
                        url: '/en/realtime-media/whiteboard/reference/rest-api',
                      },
                    ],
                    name: 'Reference',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'realtime-media-whiteboard-index',
                  name: 'Whiteboard',
                  type: 'page',
                  url: '/en/realtime-media/whiteboard',
                },
                name: 'Whiteboard',
                type: 'folder',
              },
              {
                $id: 'realtime-media-on-premise-recording-folder',
                children: [
                  {
                    $id: 'realtime-media-on-premise-recording-reference-separator',
                    name: 'Reference',
                    type: 'separator',
                  },
                  {
                    $id: 'realtime-media-on-premise-recording-reference-folder',
                    children: [
                      {
                        $id: 'realtime-media-on-premise-recording-pricing',
                        name: 'Pricing',
                        type: 'page',
                        url: '/en/realtime-media/on-premise-recording/reference/pricing',
                      },
                    ],
                    name: 'Reference',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'realtime-media-on-premise-recording-index',
                  name: 'On-Premise Recording',
                  type: 'page',
                  url: '/en/realtime-media/on-premise-recording',
                },
                name: 'On-Premise Recording',
                type: 'folder',
              },
              {
                $id: 'realtime-media-video-folder',
                children: [
                  {
                    $id: 'realtime-media-video-quickstart',
                    name: 'Quickstart',
                    type: 'page',
                    url: '/en/realtime-media/video/get-started-sdk',
                  },
                  {
                    $id: 'realtime-media-video-reference-separator',
                    name: 'Reference',
                    type: 'separator',
                  },
                  {
                    $id: 'realtime-media-video-reference-folder',
                    children: [
                      {
                        $id: 'realtime-media-video-release-notes',
                        name: 'Release Notes',
                        type: 'page',
                        url: '/en/realtime-media/video/reference/release-notes',
                      },
                    ],
                    name: 'Reference',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'realtime-media-video-index',
                  name: 'Video Calling',
                  type: 'page',
                  url: '/en/realtime-media/video',
                },
                name: 'Video Calling',
                type: 'folder',
              },
              {
                $id: 'realtime-media-rtm-folder',
                children: [
                  {
                    $id: 'realtime-media-rtm-reference-separator',
                    name: 'Reference',
                    type: 'separator',
                  },
                  {
                    $id: 'realtime-media-rtm-reference-folder',
                    children: [
                      {
                        $id: 'realtime-media-rtm-rest-api',
                        name: 'Signaling REST API',
                        type: 'page',
                        url: '/en/realtime-media/rtm/reference/rest-api',
                      },
                      {
                        $id: 'realtime-media-rtm-downloads',
                        name: 'Downloads',
                        type: 'page',
                        url: '/en/realtime-media/rtm/reference/downloads',
                      },
                    ],
                    name: 'Reference',
                    type: 'folder',
                  },
                ],
                index: {
                  $id: 'realtime-media-rtm-index',
                  name: 'Signaling',
                  type: 'page',
                  url: '/en/realtime-media/rtm',
                },
                name: 'Signaling',
                type: 'folder',
              },
            ],
            index: {
              $id: 'realtime-media-index',
              name: 'Overview',
              type: 'page',
              url: '/en/realtime-media',
            },
            name: 'Realtime & Media',
            root: true,
            type: 'folder',
          },
        ],
        name: 'English',
        type: 'folder',
      },
    ],
    name: 'Docs',
  };
}

function createApiReferenceOverviewPageTree(): Root {
  const productFolders = [
    [
      'api-reference-api-ref-conversational-ai-folder',
      'Conversational AI',
      '/en/api-reference/api-ref/conversational-ai/v2',
    ],
    [
      'api-reference-api-ref-rtc-folder',
      'RTC',
      '/en/api-reference/api-ref/rtc',
    ],
    [
      'api-reference-api-ref-video-folder',
      'Video Calling',
      '/en/api-reference/api-ref/video',
    ],
    [
      'api-reference-api-ref-voice-folder',
      'Voice Calling',
      '/en/api-reference/api-ref/voice',
    ],
    [
      'api-reference-api-ref-broadcast-streaming-folder',
      'Broadcast Streaming',
      '/en/api-reference/api-ref/broadcast-streaming',
    ],
    ['api-reference-api-ref-im-folder', 'Chat', '/en/api-reference/api-ref/im'],
    [
      'api-reference-api-ref-signaling-folder',
      'Signaling',
      '/en/api-reference/api-ref/signaling',
    ],
    [
      'api-reference-api-ref-cloud-recording-folder',
      'Cloud Recording',
      '/en/api-reference/api-ref/cloud-recording',
    ],
    [
      'api-reference-api-ref-cloud-transcoding-folder',
      'Cloud Transcoding',
      '/en/api-reference/api-ref/cloud-transcoding',
    ],
    [
      'api-reference-api-ref-speech-to-text-folder',
      'Speech-to-Text',
      '/en/api-reference/api-ref/speech-to-text',
    ],
    [
      'api-reference-api-ref-rtmp-gateway-folder',
      'Media Gateway',
      '/en/api-reference/api-ref/rtmp-gateway',
    ],
    [
      'api-reference-api-ref-whiteboard-folder',
      'Interactive Whiteboard REST API',
      '/en/api-reference/api-ref/whiteboard',
    ],
    [
      'api-reference-api-ref-uikit-sdk-folder',
      'Fastboard API',
      '/en/api-reference/api-ref/uikit-sdk',
    ],
    [
      'api-reference-api-ref-media-pull-folder',
      'Media Pull',
      '/en/api-reference/api-ref/media-pull',
    ],
    [
      'api-reference-api-ref-media-push-folder',
      'Media Push',
      '/en/api-reference/api-ref/media-push',
    ],
    [
      'api-reference-api-ref-on-premise-recording-folder',
      'On-Premise Recording',
      '/en/api-reference/api-ref/on-premise-recording',
    ],
  ].map(([id, name, url]) => ({
    $id: id,
    children: [],
    index: {
      $id: `${id}-index`,
      name,
      type: 'page' as const,
      url,
    },
    name,
    type: 'folder' as const,
  }));

  return {
    children: [
      {
        $id: 'en-root',
        children: [
          {
            $id: 'api-reference-folder',
            children: [
              {
                $id: 'api-reference-recipes-folder',
                children: [],
                index: {
                  $id: 'api-reference-recipes-index',
                  name: 'Recipes',
                  type: 'page',
                  url: '/en/api-reference/recipes',
                },
                name: 'Recipes',
                type: 'folder',
              },
              {
                $id: 'api-reference-api-ref-folder',
                children: productFolders,
                index: {
                  $id: 'api-reference-api-ref-index',
                  name: 'API reference',
                  type: 'page',
                  url: '/en/api-reference/api-ref',
                },
                name: 'API Reference',
                type: 'folder',
              },
            ],
            index: {
              $id: 'api-reference-index',
              name: 'API Reference',
              type: 'page',
              url: '/en/api-reference',
            },
            name: 'API Reference',
            root: true,
            type: 'folder',
          },
        ],
        name: 'English',
        type: 'folder',
      },
    ],
    name: 'Docs',
  };
}

function createPage(): PageWithSource {
  return {
    data: {
      _exports: {},
      body: vi.fn(),
      description:
        'Build a working mental model of Agora by understanding what it is.',
      getMDAST: vi.fn(async () => ({
        children: [],
        type: 'root' as const,
      })),
      getText: vi.fn(
        async () => `## What is

Agora overview.

## Why

Why teams use it.`,
      ),
      info: {
        fullPath: '/virtual/content/docs/en/introduction/about-agora.md',
        path: 'en/introduction/about-agora.md',
      },
      structuredData: {
        headings: [],
        contents: [],
      },
      title: 'About Agora',
      toc: [],
      type: 'docs',
    },
    path: 'en/introduction/about-agora.md',
    slugs: ['en', 'introduction', 'about-agora'],
    type: 'docs',
    url: '/en/introduction/about-agora',
  } as unknown as PageWithSource;
}

function createZhPage(): PageWithSource {
  return {
    ...createPage(),
    data: {
      ...createPage().data,
      info: {
        fullPath: '/virtual/content/docs/zh-CN/introduction/about-agora.mdx',
        path: 'zh-CN/introduction/about-agora.mdx',
      },
    },
    path: 'zh-CN/introduction/about-agora.mdx',
    slugs: ['zh-CN', 'introduction', 'about-agora'],
    type: 'docs',
    url: '/zh-CN/introduction/about-agora',
  } as unknown as PageWithSource;
}

function mockPagesByRequestedSlugs() {
  mockedGetPage.mockImplementation((slugs: string[], locale = 'en') => {
    const slugPath = slugs.join('/');

    return {
      ...createPage(),
      path: `${locale}/${slugPath}.md`,
      slugs: [locale, ...slugs],
      url: `/${locale}/${slugPath}`,
    };
  });
}

function createOpenApiPage(): PageWithSource {
  return {
    data: {
      _openapi: {
        method: 'post',
      },
      description: 'Create and join a conversational AI agent.',
      getOpenAPIPageProps: vi.fn(async () => ({
        document: 'convoai-en',
        operations: [
          {
            method: 'post' as const,
            path: '/v2/projects/{appid}/join',
          },
        ],
        payload: {
          bundled: {
            info: {
              title: 'Conversational AI Agent API Overview',
            },
            openapi: '3.2.0',
            paths: {},
          },
        },
      })),
      getText: vi.fn(async () => ''),
      structuredData: {
        contents: [],
        headings: [],
      },
      title: 'Start a conversational AI agent',
      toc: [
        {
          depth: 2,
          title: 'Request',
          url: '#request',
        },
      ],
      type: 'openapi',
    },
    path: 'en/api-reference/api-ref/conversational-ai/v2/join.mdx',
    slugs: [
      'en',
      'api-reference',
      'api-ref',
      'conversational-ai',
      'v2',
      'join',
    ],
    type: 'openapi',
    url: '/en/api-reference/api-ref/conversational-ai/v2/join',
  } as unknown as PageWithSource;
}

function createOpenApiStaticPage(): PageWithSource {
  return {
    ...createPage(),
    data: {
      ...createPage().data,
      title: 'RESTful authentication',
    },
    path: 'en/api-reference/api-ref/cloud-recording/authentication.md',
    slugs: [
      'en',
      'api-reference',
      'api-ref',
      'cloud-recording',
      'authentication',
    ],
    url: '/en/api-reference/api-ref/cloud-recording/authentication',
  } as unknown as PageWithSource;
}

function createZhOpenApiPage(): PageWithSource {
  return {
    ...createOpenApiPage(),
    path: 'zh-CN/api-reference/api-ref/conversational-ai/join.mdx',
    slugs: ['zh-CN', 'api-reference', 'api-ref', 'conversational-ai', 'join'],
    url: '/zh-CN/api-reference/api-ref/conversational-ai/join',
  } as unknown as PageWithSource;
}

function createPlatformGroupPage(): PageWithSource {
  return {
    ...createPage(),
    data: {
      ...createPage().data,
      defaultPlatform: 'ios',
      layout: 'platform-group',
      platforms: ['ios', 'android'],
      title: 'Split platform page',
    },
    path: 'en/ai/get-started/platform-split/index.mdx',
    slugs: ['en', 'ai', 'get-started', 'platform-split'],
    url: '/en/ai/v2/get-started/platform-split',
  } as unknown as PageWithSource;
}

function createPlatformPanelPage(platform: 'android' | 'ios'): PageWithSource {
  return {
    ...createPage(),
    data: {
      ...createPage().data,
      title: platform === 'ios' ? 'iOS panel' : 'Android panel',
    },
    path: `en/ai/get-started/platform-split/${platform}.mdx`,
    slugs: ['en', 'ai', 'get-started', 'platform-split', platform],
    url: `/en/ai/v2/get-started/platform-split/${platform}`,
  } as unknown as PageWithSource;
}

describe('loadDocsTabIndex', () => {
  beforeEach(() => {
    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale !== 'en' || slugs.join('/') !== 'ai') {
        return undefined;
      }

      return {
        ...createPage(),
        path: 'en/ai/index.md',
        slugs: ['en', 'ai', 'index'],
        url: '/en/ai/v2',
      };
    });
    mockedGetPages.mockReturnValue([]);
    mockedGetPageTree.mockReturnValue(pageTree);
  });

  it('uses the real tab index page when the tab has index content', async () => {
    await expect(loadDocsTabIndex('en', 'ai')).resolves.toMatchObject({
      locale: 'en',
      tab: 'ai',
      url: '/en/ai/v2',
    });
  });

  it('falls back to the first real page when the tab has no index content', async () => {
    await expect(loadDocsTabIndex('en', 'introduction')).resolves.toMatchObject(
      {
        locale: 'en',
        tab: 'introduction',
        url: '/en/introduction/about-agora',
      },
    );
  });

  it('redirects tab roots without index content to the first descendant page', async () => {
    const nestedProductTree: Root = {
      children: [
        {
          $id: 'en-root',
          children: [
            {
              $id: 'realtime-media-folder',
              children: [
                {
                  $id: 'rtc-folder',
                  children: [],
                  index: {
                    $id: 'rtc-index',
                    name: 'RTC',
                    type: 'page',
                    url: '/en/realtime-media/rtc',
                  },
                  name: 'RTC',
                  type: 'folder',
                },
              ],
              name: 'Realtime Media',
              root: true,
              type: 'folder',
            },
          ],
          name: 'English',
          type: 'folder',
        },
      ],
      name: 'Docs',
    };

    mockedGetPage.mockReturnValue(undefined);
    mockedGetPageTree.mockReturnValue(nestedProductTree);

    await expect(
      loadDocsTabIndex('en', 'realtime-media'),
    ).resolves.toMatchObject({
      locale: 'en',
      tab: 'realtime-media',
      url: '/en/realtime-media/rtc',
    });
  });
});

describe('loadDocsSearchIndex', () => {
  beforeEach(() => {
    mockedGetPages.mockReturnValue([createPage()]);
    mockedGetPageTree.mockReturnValue({
      children: [
        {
          children: [
            {
              children: [
                {
                  name: 'About Agora',
                  type: 'page',
                  url: '/en/introduction/about-agora',
                },
              ],
              name: 'Introduction',
              root: true,
              type: 'folder',
            },
            {
              children: [
                {
                  children: [
                    {
                      name: 'Start a conversational AI agent',
                      type: 'page',
                      url: '/en/api-reference/api-ref/conversational-ai/v2/join',
                    },
                  ],
                  name: 'Conversational AI',
                  type: 'folder',
                },
              ],
              name: 'API Reference',
              root: true,
              type: 'folder',
            },
          ],
          name: 'English',
          type: 'folder',
        },
      ],
      name: 'Docs',
    });
  });

  it('returns locale page entries and generated OpenAPI endpoints for the static docs search index', async () => {
    const page = createPage();

    mockedGetPages.mockReturnValue([page, createOpenApiPage()]);

    await expect(loadDocsSearchIndex('en')).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          breadcrumbs: ['Introduction'],
          content: expect.stringContaining('Why teams use it.'),
          description:
            'Build a working mental model of Agora by understanding what it is.',
          objectType: 'docs',
          product: 'about-agora',
          tab: 'introduction',
          title: 'About Agora',
          url: '/en/introduction/about-agora',
        }),
        expect.objectContaining({
          breadcrumbs: ['API Reference', 'Conversational AI'],
          content: expect.stringContaining('/v2/projects/{appid}/join'),
          objectType: 'openapi',
          tab: 'api-reference',
          title: 'Start a conversational AI agent',
          url: '/en/api-reference/api-ref/conversational-ai/v2/join',
        }),
      ]),
    );
    expect('getText' in page.data && page.data.getText).toHaveBeenCalledWith(
      'raw',
    );
    const pages = await loadDocsSearchIndex('en');

    expect(
      pages.filter(
        (item) =>
          item.url === '/en/api-reference/api-ref/conversational-ai/v2/join',
      ),
    ).toHaveLength(1);
  });

  it('excludes source pages absent from the canonical page tree', async () => {
    const hiddenPage = {
      ...createPage(),
      path: 'en/introduction/hidden.md',
      slugs: ['en', 'introduction', 'hidden'],
      url: '/en/introduction/hidden',
    } as PageWithSource;

    mockedGetPages.mockReturnValue([createPage(), hiddenPage]);

    const pages = await loadDocsSearchIndex('en');

    expect(pages.map((page) => page.url)).not.toContain(hiddenPage.url);
  });

  it('returns an empty index for unsupported locales', async () => {
    await expect(loadDocsSearchIndex('fr')).resolves.toEqual([]);
  });

  it('returns an empty index for locales outside the deployment region', async () => {
    await expect(loadDocsSearchIndex('zh-CN')).resolves.toEqual([]);
  });

  it('indexes split-file platform panels at their deep links', async () => {
    const parentPage = createPlatformGroupPage();
    const iosPage = createPlatformPanelPage('ios');
    const androidPage = createPlatformPanelPage('android');

    mockedGetPages.mockReturnValue([parentPage, iosPage, androidPage]);
    mockedGetPageTree.mockReturnValue(platformGroupPageTree);

    await expect(loadDocsSearchIndex('en')).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          description:
            'Build a working mental model of Agora by understanding what it is.',
          title: 'Split platform page',
          url: '/en/ai/v2/get-started/platform-split',
        }),
      ]),
    );
    const pages = await loadDocsSearchIndex('en');

    expect(pages.map((page) => page.url)).toContain(
      '/en/ai/v2/get-started/platform-split/ios',
    );
    expect(pages.map((page) => page.url)).toContain(
      '/en/ai/v2/get-started/platform-split/android',
    );
    expect(
      pages.find(
        (page) => page.url === '/en/ai/v2/get-started/platform-split/ios',
      )?.breadcrumbs,
    ).toEqual(['AI', 'Get started', 'Split platform page']);
  });
});

describe('loadDocsPagePayload', () => {
  beforeEach(() => {
    const page = createPage();

    resolveDocsLastUpdatedMetadataMock.mockReset();
    resolveDocsLastUpdatedMetadataMock.mockResolvedValue({
      formatted: '2026/07/06 13:32:13',
      iso: '2026-07-06T13:32:13.000Z',
      source: 'git',
    });
    mockedGetPage.mockImplementation((_slugs, locale) =>
      locale === 'zh-CN' ? undefined : page,
    );
    mockedGetPages.mockReturnValue([page]);
    mockedGetPageTree.mockReturnValue(pageTree);
    mockedGetNodeMeta.mockReturnValue(undefined);
  });

  it.each(['go', 'java'])(
    'includes page navigation context for cloud recording %s server SDKs',
    async (platform) => {
      const path = `zh-CN/api-reference/cloud-recording/${platform}-api/struct.${platform}.mdx`;
      const url = `/${path.slice(0, -4)}`;
      const base = createPage();
      const page = {
        ...base,
        path,
        url,
        slugs: url.slice(1).split('/'),
        data: {
          ...base.data,
          title: '结构体',
          info: { path, fullPath: `/virtual/content/docs/${path}` },
          load: async () => ({
            _exports: {
              apiPageMetadata: {
                schemaVersion: 1,
                sourcePath: path,
                fingerprint: 'a'.repeat(64),
              },
            },
          }),
        },
      } as unknown as PageWithSource;
      mockedGetPage.mockImplementation((_slugs, locale) =>
        locale === 'zh-CN' ? page : undefined,
      );
      mockedGetPages.mockReturnValue([page]);
      mockedGetPageTree.mockReturnValue({
        name: 'Docs',
        children: [
          {
            $id: 'api-reference-root',
            type: 'folder',
            name: 'API 参考',
            root: true,
            children: [
              {
                $id: 'cloud-sdk',
                type: 'folder',
                name: '云端录制',
                children: [{ type: 'page', name: '结构体', url }],
                index: {
                  type: 'page',
                  name: 'API 概览',
                  url: `/zh-CN/api-reference/cloud-recording/${platform}-api/overview.${platform}`,
                },
              },
            ],
          },
        ],
      });
      mockedGetNodeMeta.mockImplementation((node) =>
        node.$id === 'cloud-sdk'
          ? { data: { title: '云端录制', navScope: {} } }
          : undefined,
      );
      const payload = unwrapPayload(
        await loadDocsPagePayload('zh-CN', 'api-reference', [
          'cloud-recording',
          `${platform}-api`,
          `struct.${platform}`,
        ]),
      );
      expect(payload.sidebarHeader?.apiPageNavigation).toMatchObject({
        sourceUrl: url,
      });
    },
  );

  it.each(
    ['rtc', 'cloud-recording'].flatMap((product) =>
      ['zh-CN', 'en'].map((locale) => ({ product, locale })),
    ),
  )(
    'preserves a missing sidebar header for $locale / $product API pages',
    async ({ locale, product }) => {
      const catalog = zhCNApiReferenceCards.all.find(
        (entry) =>
          entry.productId === product &&
          entry.href.startsWith('/zh-CN/') &&
          entry.apiType !== 'restful-api',
      );
      if (!catalog) throw new Error('Missing maintained local API catalog');
      const root = catalog.href
        .slice(0, catalog.href.lastIndexOf('/'))
        .replace(/^\/zh-CN/, `/${locale}`);
      const path = `${root.slice(1)}/unscoped-api.mdx`;
      const url = `/${path.slice(0, -4)}`;
      const base = createPage();
      const page = {
        ...base,
        path,
        url,
        slugs: url.slice(1).split('/'),
        data: {
          ...base.data,
          title: 'RTC API',
          info: { path, fullPath: `/virtual/content/docs/${path}` },
          load: async () => ({
            _exports: {
              apiPageMetadata: {
                schemaVersion: 1,
                sourcePath: path,
                fingerprint: 'a'.repeat(64),
              },
            },
          }),
        },
      } as unknown as PageWithSource;
      mockedGetPage.mockImplementation((_slugs, selected) =>
        selected === locale ? page : undefined,
      );
      mockedGetPages.mockReturnValue([page]);
      const payload = unwrapPayload(
        await loadDocsPagePayload(
          locale,
          'api-reference',
          url.split('/').filter(Boolean).slice(2),
        ),
      );
      expect(payload.sidebarHeader).toBeUndefined();
    },
  );

  it('redirects an OpenAPI product root to its first endpoint when no index exists', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'api-reference', [
        'api-ref',
        'conversational-ai',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/api-reference/api-ref/conversational-ai/join',
    });
  });

  it.each([
    ['/en/ai/v2/build/managed-mode', '/en/ai/v2', '/en/ai'],
    ['/en/ai/build/managed-mode', '/en/ai', '/en/ai/v2'],
  ])(
    'scopes the actual AI payload sidebar for %s',
    async (url, current, other) => {
      const voice = '/en/ai/v2';
      const platform = '/en/ai';
      const item = (url: string) => ({ type: 'page' as const, name: url, url });
      const tree: Root = {
        name: 'Docs',
        children: [
          {
            type: 'folder',
            name: 'AI',
            index: item(platform),
            children: [
              item(`${platform}/build/managed-mode`),
              item(`${platform}/studio`),
              item(`${platform}/device-kit`),
              {
                type: 'folder',
                name: 'Voice Agent API (v2 Engine)',
                index: item(voice),
                children: [item(`${voice}/build/managed-mode`)],
              },
            ],
          },
        ],
      };
      const page = { ...createPage(), url, slugs: url.split('/').slice(2) };
      mockedGetPage.mockReturnValue(page);
      mockedGetPages.mockReturnValue([page]);
      mockedGetPageTree.mockReturnValue(tree);
      const payload = await loadDocsPagePayload(
        'en',
        'ai',
        url.split('/').slice(3),
      );
      if (!payload || 'redirectUrl' in payload)
        throw new Error('expected AI payload');
      expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
        current === platform
          ? [
              current,
              `${current}/build/managed-mode`,
              `${platform}/studio`,
              `${platform}/device-kit`,
            ]
          : [current, `${current}/build/managed-mode`],
      );
      expect(flattenSidebarPageUrls(payload.sidebar)).not.toContain(other);
      expect(payload.sidebarHeader?.backHref).toBeUndefined();
    },
  );

  it('falls back to generating TOC from processed markdown', async () => {
    await expect(
      loadDocsPagePayload('en', 'introduction', ['about-agora']),
    ).resolves.toMatchObject({
      activePath: '/en/introduction/about-agora',
      activeTab: 'introduction',
      body: {
        contentPath: 'en/introduction/about-agora.md',
        kind: 'mdx',
      },
      breadcrumb: [
        {
          title: 'Get started',
        },
        {
          title: 'About Agora',
          url: '/en/introduction/about-agora',
        },
      ],
      contentPath: 'en/introduction/about-agora.md',
      localeLinks: [
        {
          href: '/en/introduction/about-agora',
          isActive: true,
          locale: 'en',
        },
      ],
      lastUpdated: {
        formatted: '2026/07/06 13:32:13',
        iso: '2026-07-06T13:32:13.000Z',
        source: 'git',
      },
      markdownUrl: '/en/introduction/about-agora.md',
      slug: 'about-agora',
      title: 'About Agora',
      toc: [
        {
          depth: 2,
          title: 'What is',
          url: '#what-is',
        },
        {
          depth: 2,
          title: 'Why',
          url: '#why',
        },
      ],
    });
    expect(resolveDocsLastUpdatedMetadataMock).toHaveBeenCalledWith([
      'content/docs/en/introduction/about-agora.md',
    ]);
  });

  it('generates TOC from shared content plus canonical platform headings only', async () => {
    const page = createPage();

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };

    docsPage.data.getText = vi.fn(
      async () => `## Shared intro

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
## Install Android SDK
Android body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
## Install Web SDK
Web body
<_PlatformProcessedMarker close="true" />

## Shared follow-up`,
    );

    mockedGetPage.mockImplementation((_slugs, locale) =>
      locale === 'zh-CN' ? undefined : page,
    );

    await expect(
      loadDocsPagePayload('en', 'introduction', ['about-agora']),
    ).resolves.toMatchObject({
      body: {
        kind: 'mdx',
        platformTabs: {
          canonicalPlatform: 'web',
          defaultPlatform: 'android',
          platforms: '["android","web"]',
        },
      },
      markdownUrl: '/en/introduction/about-agora/android.md',
      toc: [
        {
          depth: 2,
          title: 'Shared intro',
          url: '#shared-intro',
        },
        {
          depth: 2,
          title: 'Install Android SDK',
          url: '#install-android-sdk',
        },
        {
          depth: 2,
          title: 'Shared follow-up',
          url: '#shared-follow-up',
        },
      ],
    });
  });

  it('defaults a no-explicit-platform structured page to Android when Android is present', async () => {
    const page = createPage();

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };

    docsPage.data.getText = vi.fn(
      async () => `## Shared intro

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="windows" />
## Windows setup
Windows body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
## Android setup
Android body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
## Web setup
Web body
<_PlatformProcessedMarker close="true" />`,
    );

    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale === 'zh-CN') {
        return undefined;
      }

      return slugs.join('/') === 'introduction/about-agora' ? page : undefined;
    });
    mockedGetPages.mockReturnValue([page]);

    const canonicalPayload = await loadDocsPagePayload('en', 'introduction', [
      'about-agora',
    ]);

    expect(canonicalPayload).toMatchObject({
      body: {
        kind: 'mdx',
        platformTabs: {
          canonicalPlatform: 'web',
          defaultPlatform: 'android',
          platforms: '["windows","android","web"]',
        },
      },
      markdownUrl: '/en/introduction/about-agora/android.md',
      toc: [
        {
          depth: 2,
          title: 'Shared intro',
          url: '#shared-intro',
        },
        {
          depth: 2,
          title: 'Android setup',
          url: '#android-setup',
        },
      ],
    });
    expect(unwrapPayload(canonicalPayload).toc).not.toContainEqual(
      expect.objectContaining({ title: 'Windows setup' }),
    );

    const windowsPayload = await loadDocsPagePayload('en', 'introduction', [
      'about-agora',
      'windows',
    ]);

    expect(windowsPayload).toMatchObject({
      activePath: '/en/introduction/about-agora',
      body: {
        kind: 'mdx',
        platformTabs: {
          canonicalPlatform: 'web',
          defaultPlatform: 'android',
          initialPlatform: 'windows',
          platforms: '["windows","android","web"]',
        },
      },
      markdownUrl: '/en/introduction/about-agora/windows.md',
      toc: [
        {
          depth: 2,
          title: 'Shared intro',
          url: '#shared-intro',
        },
        {
          depth: 2,
          title: 'Windows setup',
          url: '#windows-setup',
        },
      ],
    });
  });

  it('resolves a trailing platform URL segment to the canonical docs page', async () => {
    const page = createPage();

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };

    docsPage.data.getText = vi.fn(
      async () => `## Shared intro

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
## Android setup
Android body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
## Web setup
Web body
<_PlatformProcessedMarker close="true" />`,
    );

    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale === 'zh-CN') {
        return undefined;
      }

      return slugs.join('/') === 'introduction/about-agora' ? page : undefined;
    });

    await expect(
      loadDocsPagePayload('en', 'introduction', ['about-agora', 'android']),
    ).resolves.toMatchObject({
      activePath: '/en/introduction/about-agora',
      body: {
        kind: 'mdx',
        platformTabs: {
          canonicalPlatform: 'web',
          defaultPlatform: 'android',
          initialPlatform: 'android',
          platforms: '["android","web"]',
        },
      },
      markdownUrl: '/en/introduction/about-agora/android.md',
      toc: [
        {
          depth: 2,
          title: 'Shared intro',
          url: '#shared-intro',
        },
        {
          depth: 2,
          title: 'Android setup',
          url: '#android-setup',
        },
      ],
    });
  });

  it('adds title platform badges for zh-CN selected platform routes', async () => {
    const page = createZhPage();
    Object.assign(page.data, { searchAliases: [' 另一个标题 ', ''] });

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };

    docsPage.data.getText = vi.fn(
      async () => `## 共享内容

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
## Android 设置
Android body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
## Web 设置
Web body
<_PlatformProcessedMarker close="true" />`,
    );

    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale !== 'zh-CN') {
        return undefined;
      }

      return slugs.join('/') === 'introduction/about-agora' ? page : undefined;
    });
    mockedGetPages.mockReturnValue([page]);

    const payload = await loadDocsPagePayload('zh-CN', 'introduction', [
      'about-agora',
      'web',
    ]);

    expect(payload).toMatchObject({
      activePath: '/zh-CN/introduction/about-agora',
      markdownUrl: '/zh-CN/introduction/about-agora/web.md',
      titlePlatforms: ['web'],
      // Authored alternate titles reach the Chinese search export.
      searchAliases: ['另一个标题'],
    });
  });

  it('adds the default platform badge for a canonical zh-CN structured page', async () => {
    const page = createZhPage();

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };

    docsPage.data.getText = vi.fn(
      async () => `## 共享内容

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
## Android 设置
Android body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
## Web 设置
Web body
<_PlatformProcessedMarker close="true" />`,
    );

    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale !== 'zh-CN') {
        return undefined;
      }

      return slugs.join('/') === 'introduction/about-agora' ? page : undefined;
    });
    mockedGetPages.mockReturnValue([page]);

    const payload = await loadDocsPagePayload('zh-CN', 'introduction', [
      'about-agora',
    ]);

    expect(payload).toMatchObject({
      body: {
        platformTabs: {
          defaultPlatform: 'android',
          initialPlatform: undefined,
        },
      },
      titlePlatforms: ['android'],
    });
  });

  it('keeps the badge for a zh-CN page with one structured platform', async () => {
    const page = {
      ...createZhPage(),
      data: {
        ...createZhPage().data,
        info: {
          fullPath:
            '/virtual/content/docs/zh-CN/realtime-media/rtc/reference/browser-compatibility.mdx',
          path: 'zh-CN/realtime-media/rtc/reference/browser-compatibility.mdx',
        },
      },
      path: 'zh-CN/realtime-media/rtc/reference/browser-compatibility.mdx',
      slugs: [
        'zh-CN',
        'realtime-media',
        'rtc',
        'reference',
        'browser-compatibility',
      ],
      url: '/zh-CN/realtime-media/rtc/reference/browser-compatibility',
    } as unknown as PageWithSource;

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };
    docsPage.data.getText = vi.fn(
      async () => `<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
## 浏览器兼容性
Web body
<_PlatformProcessedMarker close="true" />`,
    );

    mockedGetPage.mockImplementation((_slugs, locale) =>
      locale === 'zh-CN' ? page : undefined,
    );
    mockedGetPages.mockReturnValue([page]);

    await expect(
      loadDocsPagePayload('zh-CN', 'realtime-media', [
        'rtc',
        'reference',
        'browser-compatibility',
      ]),
    ).resolves.toMatchObject({
      titlePlatforms: ['web'],
    });
  });

  it('does not add title platform badges for non-zh-CN selected platform routes', async () => {
    const page = createPage();

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };

    docsPage.data.getText = vi.fn(
      async () => `## Shared intro

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
## Android setup
Android body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
## Web setup
Web body
<_PlatformProcessedMarker close="true" />`,
    );

    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale !== 'en') {
        return undefined;
      }

      return slugs.join('/') === 'introduction/about-agora' ? page : undefined;
    });
    mockedGetPages.mockReturnValue([page]);

    const payload = await loadDocsPagePayload('en', 'introduction', [
      'about-agora',
      'web',
    ]);

    expect(unwrapPayload(payload)).not.toHaveProperty('titlePlatforms');
    expect(unwrapPayload(payload)).not.toHaveProperty('searchAliases');
  });

  it('resolves React.js URL segments to their platform tabs', async () => {
    const page = createPage();

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };

    docsPage.data.getText = vi.fn(
      async () => `## Shared intro

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="react-js" platform="react-js" />
## React setup
React body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="react-js" platform="web" />
## Web setup
Web body
<_PlatformProcessedMarker close="true" />`,
    );

    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale === 'zh-CN') {
        return undefined;
      }

      return slugs.join('/') === 'introduction/about-agora' ? page : undefined;
    });

    await expect(
      loadDocsPagePayload('en', 'introduction', ['about-agora', 'react-js']),
    ).resolves.toMatchObject({
      activePath: '/en/introduction/about-agora',
      body: {
        kind: 'mdx',
        platformTabs: {
          canonicalPlatform: 'react-js',
          defaultPlatform: 'react-js',
          initialPlatform: 'react-js',
          platforms: '["react-js","web"]',
        },
      },
      markdownUrl: '/en/introduction/about-agora/react-js.md',
      toc: [
        {
          depth: 2,
          title: 'Shared intro',
          url: '#shared-intro',
        },
        {
          depth: 2,
          title: 'React setup',
          url: '#react-setup',
        },
      ],
    });
  });

  it('keeps the selected platform route but marks opted-out pages to hide platform labels', async () => {
    const page = {
      ...createPage(),
      data: {
        ...createPage().data,
        hidePlatformTabs: true,
      },
    };

    const docsPage = page as PageWithSource & {
      data: { getText: (kind: 'processed') => Promise<string> };
    };

    docsPage.data.getText = vi.fn(
      async () => `## Shared intro

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="android" />
## Android setup
Android body
<_PlatformProcessedMarker close="true" />

<_PlatformProcessedMarker groupMode="structured" canonicalPlatform="web" platform="web" />
## Web setup
Web body
<_PlatformProcessedMarker close="true" />`,
    );

    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale === 'zh-CN') {
        return undefined;
      }

      return slugs.join('/') === 'introduction/about-agora' ? page : undefined;
    });

    await expect(
      loadDocsPagePayload('en', 'introduction', ['about-agora', 'android']),
    ).resolves.toMatchObject({
      activePath: '/en/introduction/about-agora',
      body: {
        hidePlatformTabs: true,
        kind: 'mdx',
        platformTabs: {
          canonicalPlatform: 'web',
          initialPlatform: 'android',
          platforms: '["android","web"]',
        },
      },
    });
  });

  it('builds split-file platform group body payloads and hides panel pages', async () => {
    const parentPage = createPlatformGroupPage();
    const iosPage = createPlatformPanelPage('ios');
    const androidPage = createPlatformPanelPage('android');

    mockedGetPage.mockImplementation((slugs, locale) => {
      if (locale === 'zh-CN') {
        return undefined;
      }

      if (slugs.join('/') === 'ai/get-started/platform-split') {
        return parentPage;
      }

      return undefined;
    });
    mockedGetPages.mockReturnValue([parentPage, iosPage, androidPage]);
    mockedGetPageTree.mockReturnValue(platformGroupPageTree);

    const payload = await loadDocsPagePayload('en', 'ai', [
      'get-started',
      'platform-split',
    ]);

    expect(payload).toMatchObject({
      body: {
        canonicalPlatform: 'ios',
        contentPath: 'en/ai/get-started/platform-split/index.mdx',
        kind: 'platform-group',
        panels: [
          {
            contentPath: 'en/ai/get-started/platform-split/ios.mdx',
            platform: 'ios',
          },
          {
            contentPath: 'en/ai/get-started/platform-split/android.mdx',
            platform: 'android',
          },
        ],
        platformTabs: {
          canonicalPlatform: 'ios',
          defaultPlatform: 'ios',
          initialPlatform: undefined,
          platforms: '["ios","android"]',
        },
        platforms: ['ios', 'android'],
      },
      navigation: {
        next: undefined,
        previous: undefined,
      },
    });
    expect(
      flattenSidebarPageUrls(unwrapPayload(payload).sidebar),
    ).not.toContain('/en/ai/v2/get-started/platform-split/ios');
  });

  it('resolves split-file platform panel routes with the selected platform active', async () => {
    const parentPage = createPlatformGroupPage();
    const iosPage = createPlatformPanelPage('ios');

    mockedGetPage.mockImplementation((slugs) =>
      slugs.includes('ios') ? iosPage : parentPage,
    );
    mockedGetPages.mockReturnValue([parentPage, iosPage]);
    mockedGetPageTree.mockReturnValue(pageTree);

    const payload = await loadDocsPagePayload('en', 'ai', [
      'get-started',
      'platform-split',
      'ios',
    ]);

    expect(payload).toMatchObject({
      activePath: '/en/ai/v2/get-started/platform-split',
      body: {
        contentPath: 'en/ai/get-started/platform-split/index.mdx',
        kind: 'platform-group',
        platformTabs: {
          initialPlatform: 'ios',
        },
      },
      markdownUrl: '/en/ai/v2/get-started/platform-split/ios.md',
    });
  });

  it('keeps the requested panel when source slugs already exclude the locale', async () => {
    const parentPage = {
      ...createPlatformGroupPage(),
      slugs: ['ai', 'get-started', 'platform-split'],
    };
    const iosPage = {
      ...createPlatformPanelPage('ios'),
      slugs: ['ai', 'get-started', 'platform-split', 'ios'],
    };
    const pages = [parentPage, iosPage];
    mockedGetPage.mockImplementation((slugs) =>
      pages.find((page) => page.slugs.join('/') === slugs?.join('/')),
    );
    mockedGetPages.mockReturnValue(pages);
    mockedGetPageTree.mockReturnValue(pageTree);

    const payload = await loadDocsPagePayload('en', 'ai', [
      'get-started',
      'platform-split',
      'ios',
    ]);
    expect(payload).toMatchObject({
      body: {
        kind: 'platform-group',
        platformTabs: { initialPlatform: 'ios' },
      },
    });
  });

  it('infers zh-CN title platform badges from API reference platform paths', async () => {
    const page = {
      ...createZhPage(),
      path: 'zh-CN/api-reference/rtc/android/(current)/overview.mdx',
      slugs: ['zh-CN', 'api-reference', 'rtc', 'android', 'overview'],
      url: '/zh-CN/api-reference/rtc/android/overview',
    } as unknown as PageWithSource;

    mockedGetPage.mockImplementation((_slugs, locale) =>
      locale === 'zh-CN' ? page : undefined,
    );
    mockedGetPages.mockReturnValue([page]);

    const payload = await loadDocsPagePayload('zh-CN', 'api-reference', [
      'rtc',
      'android',
      'overview',
    ]);

    expect(payload).toMatchObject({
      activePath: '/zh-CN/api-reference/rtc/android/overview',
      titlePlatforms: ['android'],
    });
  });

  it('keeps lane-authored pages beside generated operations in the docs shell', async () => {
    mockedGetPage.mockImplementation((_slugs, locale) =>
      locale === 'zh-CN' ? createZhOpenApiPage() : createOpenApiPage(),
    );
    const conversationalAiPage = {
      ...createPage(),
      data: {
        ...createPage().data,
        info: {
          fullPath:
            '/virtual/content/docs/en/api-reference/api-ref/conversational-ai/v2/index.mdx',
          path: 'en/api-reference/api-ref/conversational-ai/v2/index.mdx',
        },
        title: 'Conversational AI',
      },
      path: 'en/api-reference/api-ref/conversational-ai/v2/index.mdx',
      slugs: [
        'en',
        'api-reference',
        'api-ref',
        'conversational-ai',
        'v2',
        'index',
      ],
      url: '/en/api-reference/api-ref/conversational-ai/v2',
    } as unknown as PageWithSource;
    const authenticationPage = {
      ...createPage(),
      data: {
        ...createPage().data,
        info: {
          fullPath:
            '/virtual/content/docs/en/api-reference/api-ref/conversational-ai/v2/authentication.md',
          path: 'en/api-reference/api-ref/conversational-ai/v2/authentication.md',
        },
        title: 'RESTful authentication',
      },
      path: 'en/api-reference/api-ref/conversational-ai/v2/authentication.md',
      slugs: [
        'en',
        'api-reference',
        'api-ref',
        'conversational-ai',
        'v2',
        'authentication',
      ],
      url: '/en/api-reference/api-ref/conversational-ai/v2/authentication',
    } as unknown as PageWithSource;
    mockedGetPages.mockReturnValue([conversationalAiPage, authenticationPage]);
    mockedGetPageTree.mockReturnValue(apiReferencePageTree);

    const payload = await loadDocsPagePayload('en', 'api-reference', [
      'api-ref',
      'conversational-ai',
      'v2',
      'join',
    ]);

    expect(payload).toMatchObject({
      activePath: '/en/api-reference/api-ref/conversational-ai/v2/join',
      activeTab: 'api-reference',
      analyticsPageType: 'sdk-api-reference',
      body: {
        kind: 'openapi',
        pageProps: {
          document: 'convoai-en',
          operations: [
            {
              method: 'post',
              path: '/v2/projects/{appid}/join',
            },
          ],
        },
      },
      contentPath: 'en/api-reference/api-ref/conversational-ai/v2/join.mdx',
      layoutMode: 'openapi',
      localeLinks: [
        {
          href: '/en/api-reference/api-ref/conversational-ai/v2/join',
          isActive: true,
          locale: 'en',
        },
      ],
      markdownUrl: '/en/api-reference/api-ref/conversational-ai/v2/join.md',
      tabs: [
        {
          id: 'api-reference',
          title: 'API Reference',
          url: '/en/api-reference',
        },
      ],
      title: 'Start a conversational AI agent',
      toc: [
        {
          depth: 2,
          title: 'Request',
          url: '#request',
        },
      ],
    });
    expect(resolveDocsLastUpdatedMetadataMock).toHaveBeenCalledWith([
      'content/docs/en/api-reference/api-ref/conversational-ai/v2/join.mdx',
      'content/openapi/conversational-ai/rest-api.en.yaml',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected an OpenAPI docs page payload');
    }

    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
      expect.arrayContaining([
        '/en/api-reference/api-ref/conversational-ai/v2',
        '/en/api-reference/api-ref/conversational-ai/v2/authentication',
        '/en/api-reference/api-ref/conversational-ai/v2/join',
      ]),
    );
    expect(
      findSidebarPage(
        payload.sidebar,
        '/en/api-reference/api-ref/conversational-ai/v2/join',
      ),
    ).toMatchObject({
      method: 'POST',
      title: 'Start a conversational AI agent',
    });
    expect(
      flattenSidebarPageUrls(payload.sidebar).filter(
        (url) => url === '/en/api-reference/api-ref/conversational-ai/v2/join',
      ),
    ).toHaveLength(1);
    expect(flattenSidebarPageUrls(payload.sidebar)).not.toContain(
      '/en/api-reference',
    );
    expect(payload.navigation).toEqual({
      next: {
        title: 'Stop a conversational AI agent',
        url: '/en/api-reference/api-ref/conversational-ai/v2/leave',
      },
      previous: undefined,
    });
  });

  it('removes category icons from scoped Chat Reference sidebars', async () => {
    const page = createPage();
    const chatPage = {
      ...page,
      data: {
        ...page.data,
        info: {
          fullPath:
            '/virtual/content/docs/en/api-reference/api-ref/im/index.mdx',
          path: 'en/api-reference/api-ref/im/index.mdx',
        },
        title: 'Chat',
      },
      path: 'en/api-reference/api-ref/im/index.mdx',
      slugs: ['en', 'api-reference', 'api-ref', 'im', 'index'],
      url: '/en/api-reference/api-ref/im',
    };

    mockedGetPage.mockReturnValue(chatPage);
    mockedGetPages.mockReturnValue([chatPage]);
    mockedGetPageTree.mockReturnValue(createChatApiReferencePageTree());
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'api-reference-api-ref-im-folder'
        ? ({
            data: {
              navScope: {},
              title: 'Chat',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('en', 'api-reference', [
      'api-ref',
      'im',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    const sidebarSections = flattenSidebarSections(payload.sidebar);
    const categoryTitles = [
      'Understand the server-side model',
      'Manage messaging and users',
      'Manage groups, rooms, and threads',
    ];

    for (const title of categoryTitles) {
      const section = sidebarSections.find((node) => node.title === title);

      expect(section).toBeDefined();
      expect(section).not.toHaveProperty('icon');
    }
    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
      expect.arrayContaining([
        '/en/api-reference/api-ref/im',
        '/en/api-reference/api-ref/im/message-management',
        '/en/api-reference/api-ref/im/chat-group-management',
      ]),
    );
  });

  it('renders static pages inside OpenAPI lanes with the docs layout and TOC', async () => {
    const staticPage = createOpenApiStaticPage();

    mockedGetPage.mockReturnValue(staticPage);
    mockedGetPages.mockReturnValue([staticPage]);
    mockedGetPageTree.mockReturnValue(apiReferencePageTree);

    const payload = await loadDocsPagePayload('en', 'api-reference', [
      'api-ref',
      'cloud-recording',
      'authentication',
    ]);

    expect(payload).toMatchObject({
      activePath: '/en/api-reference/api-ref/cloud-recording/authentication',
      activeTab: 'api-reference',
      body: {
        kind: 'mdx',
      },
      layoutMode: 'docs',
      title: 'RESTful authentication',
    });
  });

  it('returns scoped Chinese OpenAPI lanes to the reference center', async () => {
    const basePage = createPage();
    const consolePage = {
      ...basePage,
      data: {
        ...basePage.data,
        info: {
          fullPath:
            '/virtual/content/docs/zh-CN/api-reference/api-ref/console/index.mdx',
          path: 'zh-CN/api-reference/api-ref/console/index.mdx',
        },
        title: '控制台 RESTful API',
      },
      path: 'zh-CN/api-reference/api-ref/console/index.mdx',
      slugs: ['zh-CN', 'api-reference', 'api-ref', 'console', 'index'],
      url: '/zh-CN/api-reference/api-ref/console',
    } as unknown as PageWithSource;
    const zhCnApiReferenceTree: Root = {
      children: [
        {
          $id: 'zh-cn-root',
          children: [
            {
              $id: 'api-reference-folder',
              children: [
                {
                  $id: 'api-reference-console-folder',
                  children: [],
                  index: {
                    $id: 'api-reference-console-index',
                    name: '控制台 RESTful API',
                    type: 'page',
                    url: consolePage.url,
                  },
                  name: '控制台 RESTful API',
                  type: 'folder',
                },
              ],
              index: {
                $id: 'api-reference-overview',
                name: '参考概览',
                type: 'page',
                url: '/zh-CN/api-reference/overview',
              },
              name: '参考中心',
              root: true,
              type: 'folder',
            },
          ],
          name: '简体中文',
          type: 'folder',
        },
      ],
      name: 'Docs',
    };

    mockedGetPage.mockReturnValue(consolePage);
    mockedGetPages.mockReturnValue([consolePage]);
    mockedGetPageTree.mockReturnValue(zhCnApiReferenceTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'api-reference-console-folder'
        ? ({
            data: {
              navScope: {},
              title: '控制台 RESTful API',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = unwrapPayload(
      await loadDocsPagePayload('zh-CN', 'api-reference', [
        'api-ref',
        'console',
      ]),
    );

    expect(payload.sidebarHeader).toMatchObject({
      backHref: '/zh-CN/api-reference/api',
      backLabel: 'API 参考',
    });

    mockedGetNodeMeta.mockReturnValue(undefined);

    const unscopedPayload = unwrapPayload(
      await loadDocsPagePayload('zh-CN', 'api-reference', [
        'api-ref',
        'console',
      ]),
    );

    expect(unscopedPayload.sidebarHeader).toEqual({
      apiNavigation: expect.objectContaining({ productId: 'console' }),
      backHref: '/zh-CN/api-reference/api',
      backLabel: 'API 参考',
      productDocsHref: '/zh-CN/introduction/quickstart',
      title: '控制台 · RESTful API',
      productTitle: '控制台',
      platform: { id: 'restful-api', label: 'RESTful API' },
    });
  });

  it('uses generated meta groups only for opted-in focused OpenAPI sidebars', async () => {
    const parentUrl = '/zh-CN/api-reference/api-ref/cloud-transcoding';
    const eventUrl = `${parentUrl}/ncs-events`;
    const guideUrl =
      '/zh-CN/realtime-media/transcoding/build/enable-event-notification';
    const makePage = (url: string, title: string) => ({
      ...createPage(),
      data: {
        ...createPage().data,
        info: {
          fullPath: `/virtual/content/docs${url}.mdx`,
          path: `${url.slice(1)}.mdx`,
        },
        title,
      },
      path: `${url.slice(1)}.mdx`,
      slugs: url.split('/').filter(Boolean),
      url,
    });
    const parentPage = makePage(parentUrl, '概览');
    const eventPage = makePage(eventUrl, '事件类型');
    const guidePage = makePage(guideUrl, '接收 Webhook 事件');
    const laneFolder = {
      $id: 'cloud-transcoding-folder',
      children: [
        {
          $id: 'cloud-transcoding-index',
          name: '概览',
          type: 'page' as const,
          url: parentUrl,
        },
        {
          $id: 'webhook-group',
          name: 'Webhook 回调事件',
          type: 'separator' as const,
        },
        {
          $id: 'webhook-guide',
          name: '接入指南',
          type: 'page' as const,
          url: guideUrl,
        },
        {
          $id: 'cloud-transcoding-events',
          name: '事件类型',
          type: 'page' as const,
          url: eventUrl,
        },
        {
          $id: 'webhook-group-end',
          name: '{flat}',
          type: 'separator' as const,
        },
      ],
      name: '云端转码',
      type: 'folder' as const,
    };
    const focusedTree: Root = {
      children: [
        {
          $id: 'zh-cn-root',
          children: [
            {
              $id: 'api-reference-folder',
              children: [laneFolder],
              name: '参考中心',
              root: true,
              type: 'folder',
            },
          ],
          name: '简体中文',
          type: 'folder',
        },
      ],
      name: 'Docs',
    };

    mockedGetPage.mockReturnValue(eventPage);
    mockedGetPages.mockReturnValue([parentPage, eventPage, guidePage]);
    mockedGetPageTree.mockReturnValue(focusedTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === laneFolder.$id
        ? ({
            data: {
              openApiSidebarFromMeta: true,
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = unwrapPayload(
      await loadDocsPagePayload('zh-CN', 'api-reference', [
        'api-ref',
        'cloud-transcoding',
        'ncs-events',
      ]),
    );
    const webhookGroup = flattenSidebarSections(payload.sidebar).find(
      (node) => node.title === 'Webhook 回调事件',
    );

    expect(webhookGroup?.children).toMatchObject([
      { title: '接入指南', type: 'page', url: guideUrl },
      { title: '事件类型', type: 'page', url: eventUrl },
    ]);

    mockedGetNodeMeta.mockReturnValue(undefined);
    const unchangedPayload = unwrapPayload(
      await loadDocsPagePayload('zh-CN', 'api-reference', [
        'api-ref',
        'cloud-transcoding',
        'ncs-events',
      ]),
    );

    expect(
      flattenSidebarSections(unchangedPayload.sidebar).some(
        (node) => node.title === 'Webhook 回调事件',
      ),
    ).toBe(false);
  });

  it('redirects legacy Conversational AI REST endpoint URLs to the OpenAPI lane', async () => {
    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'conversational-ai',
        'rest-api',
        'agent',
        'join',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/conversational-ai/v2/join',
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'api-reference', [
        'conversational-ai',
        'rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/api-reference/api-ref/conversational-ai',
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'api-reference', [
        'conversational-ai',
        'rest-api',
        'authentication',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/ai/build/http-basic-auth',
    });
  });

  it('redirects the retired zh-CN aggregate API reference page to the merged API page', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'api-reference', ['api-ref']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/api-reference/api',
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'api-reference', ['api-ref', 'rtc']),
    ).resolves.not.toEqual({
      redirectUrl: '/zh-CN/api-reference/api',
    });
  });

  it('includes OpenAPI endpoint sidebar items on the real MDX parent page', async () => {
    const overviewPage = {
      ...createPage(),
      data: {
        ...createPage().data,
        info: {
          fullPath:
            '/virtual/content/docs/en/api-reference/api-ref/conversational-ai/v2/index.mdx',
          path: 'en/api-reference/api-ref/conversational-ai/index.mdx',
        },
        title: 'Overview',
      },
      path: 'en/api-reference/api-ref/conversational-ai/index.mdx',
      slugs: ['en', 'api-reference', 'api-ref', 'conversational-ai', 'index'],
      url: '/en/api-reference/api-ref/conversational-ai/v2',
    };

    mockedGetPage.mockReturnValue(overviewPage);
    mockedGetPages.mockReturnValue([overviewPage]);
    mockedGetPageTree.mockReturnValue(apiReferencePageTree);

    const payload = await loadDocsPagePayload('en', 'api-reference', [
      'api-ref',
      'conversational-ai',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(payload).toMatchObject({
      activePath: '/en/api-reference/api-ref/conversational-ai/v2',
      body: {
        kind: 'mdx',
      },
      title: 'Overview',
    });
    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
      expect.arrayContaining([
        '/en/api-reference/api-ref/conversational-ai/v2',
        '/en/api-reference/api-ref/conversational-ai/v2/join',
      ]),
    );
    expect(
      findSidebarPage(
        payload.sidebar,
        '/en/api-reference/api-ref/conversational-ai/v2/join',
      ),
    ).toMatchObject({
      method: 'POST',
    });
  });

  it('shows only current platform entries in a parent versioned API reference scope', async () => {
    const page = createPage();
    const rtcPage = {
      ...page,
      data: {
        ...page.data,
        info: {
          fullPath:
            '/virtual/content/docs/en/api-reference/api-ref/rtc/index.md',
          path: 'en/api-reference/api-ref/rtc/index.md',
        },
        title: 'RTC API Reference',
      },
      path: 'en/api-reference/api-ref/rtc/index.md',
      slugs: ['en', 'api-reference', 'api-ref', 'rtc', 'index'],
      url: '/en/api-reference/api-ref/rtc',
    };

    mockedGetPage.mockReturnValue(rtcPage);
    mockedGetPages.mockReturnValue([rtcPage]);
    mockedGetPageTree.mockReturnValue(apiReferencePageTree);
    mockedGetNodeMeta.mockImplementation((node) => {
      if (node.$id === 'api-reference-rtc-folder') {
        return {
          data: {
            navScope: {},
            title: 'RTC',
          },
        } as unknown as ReturnType<typeof source.getNodeMeta>;
      }

      if (node.$id === 'api-reference-rtc-android-folder') {
        return {
          data: {
            navScope: {
              defaultVersion: 'current',
              versions: [
                { id: 'current', label: 'v4.6.2', path: '(current)' },
                { id: '4.6.0', label: 'v4.6.0', path: '4.6.0' },
              ],
            },
            title: 'Android API Reference',
          },
        } as unknown as ReturnType<typeof source.getNodeMeta>;
      }

      return undefined;
    });

    const payload = await loadDocsPagePayload('en', 'api-reference', [
      'api-ref',
      'rtc',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(payload.sidebarHeader).toEqual({
      backHref: '/en/api-reference',
      backLabel: 'API Reference',
      title: 'RTC',
    });
    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual([
      '/en/api-reference/api-ref/rtc',
      '/en/api-reference/rtc/android',
    ]);
    expect(payload.sidebar).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          url: '/en/api-reference/rtc/android/4.6.0',
        }),
      ]),
    );
  });

  it('returns a shared platform sidebar for a realtime-media navScope with shared sidebar metadata', async () => {
    const page = createPage();
    const rtcPage = {
      ...page,
      data: {
        ...page.data,
        info: {
          fullPath: '/virtual/content/docs/en/realtime-media/rtc/index.md',
          path: 'en/realtime-media/rtc/index.md',
        },
        title: 'Voice & Video',
      },
      path: 'en/realtime-media/rtc/index.md',
      slugs: ['en', 'realtime-media', 'rtc', 'index'],
      url: '/en/realtime-media/rtc',
    };

    mockedGetPage.mockReturnValue(rtcPage);
    mockedGetPages.mockReturnValue([rtcPage]);
    mockedGetPageTree.mockReturnValue(realtimeMediaPageTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'realtime-media-rtc-folder'
        ? ({
            data: {
              navScope: {
                defaultVersion: 'android',
                platformTabs: true,
                sharedSidebar: true,
                versions: [
                  { id: 'android', label: 'Android', path: 'android' },
                  { id: 'macOS', label: 'macOS', path: 'macOS' },
                ],
              },
              title: 'Voice & Video',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('en', 'realtime-media', ['rtc']);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(payload.sidebarHeader).toEqual({
      backHref: '/en/realtime-media',
      backLabel: 'Realtime & Media',
      title: 'Voice & Video',
      versionSwitcher: undefined,
    });
    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
      expect.arrayContaining([
        '/en/realtime-media/rtc',
        '/en/realtime-media/rtc/android/quick-start',
        '/en/realtime-media/rtc/android/audio/audio-profiles-and-quality',
      ]),
    );
    expect(flattenSidebarPageUrls(payload.sidebar)).not.toContain(
      '/en/realtime-media/rtm',
    );
  });

  it('only exposes platform tabs for realtime-media guide pages that exist on that platform', async () => {
    const page = {
      ...createPage(),
      data: {
        ...createPage().data,
        info: {
          fullPath:
            '/virtual/content/docs/en/realtime-media/rtc/android/quick-start/build-from-scratch.md',
          path: 'en/realtime-media/rtc/android/quick-start/build-from-scratch.md',
        },
        title: 'Build from scratch',
      },
      path: 'en/realtime-media/rtc/android/quick-start/build-from-scratch.md',
      slugs: [
        'en',
        'realtime-media',
        'rtc',
        'android',
        'quick-start',
        'build-from-scratch',
      ],
      url: '/en/realtime-media/rtc/android/quick-start/build-from-scratch',
    };

    mockedGetPage.mockReturnValue(page);
    mockedGetPages.mockReturnValue([page]);
    mockedGetPageTree.mockReturnValue(realtimeMediaPageTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'realtime-media-rtc-folder'
        ? ({
            data: {
              navScope: {
                defaultVersion: 'android',
                platformTabs: true,
                sharedSidebar: true,
                versions: [
                  { id: 'android', label: 'Android', path: 'android' },
                  { id: 'macOS', label: 'macOS', path: 'macOS' },
                ],
              },
              title: 'Voice & Video',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('en', 'realtime-media', [
      'rtc',
      'android',
      'quick-start',
      'build-from-scratch',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(payload.sidebarHeader?.versionSwitcher).toEqual({
      currentId: 'android',
      presentation: 'tabs',
      versions: [
        {
          href: '/en/realtime-media/rtc/android/quick-start/build-from-scratch',
          id: 'android',
          label: 'Android',
        },
      ],
    });
  });

  it('allows a realtime-media platform page to opt out of platform tabs with page frontmatter', async () => {
    const page = {
      ...createPage(),
      data: {
        ...createPage().data,
        hidePlatformTabs: true,
        info: {
          fullPath:
            '/virtual/content/docs/en/realtime-media/rtc/android/quick-start/build-from-scratch.md',
          path: 'en/realtime-media/rtc/android/quick-start/build-from-scratch.md',
        },
        title: 'Build from scratch',
      },
      path: 'en/realtime-media/rtc/android/quick-start/build-from-scratch.md',
      slugs: [
        'en',
        'realtime-media',
        'rtc',
        'android',
        'quick-start',
        'build-from-scratch',
      ],
      url: '/en/realtime-media/rtc/android/quick-start/build-from-scratch',
    };

    mockedGetPage.mockReturnValue(page);
    mockedGetPages.mockReturnValue([page]);
    mockedGetPageTree.mockReturnValue(realtimeMediaPageTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'realtime-media-rtc-folder'
        ? ({
            data: {
              navScope: {
                defaultVersion: 'android',
                platformTabs: true,
                sharedSidebar: true,
                versions: [
                  { id: 'android', label: 'Android', path: 'android' },
                  { id: 'macOS', label: 'macOS', path: 'macOS' },
                ],
              },
              title: 'Voice & Video',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('en', 'realtime-media', [
      'rtc',
      'android',
      'quick-start',
      'build-from-scratch',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(payload.sidebarHeader?.versionSwitcher).toBeUndefined();
  });

  it('propagates hidePlatformTabs into mdx body payloads for opted-out pages', async () => {
    const page = {
      ...createPage(),
      data: {
        ...createPage().data,
        hidePlatformTabs: true,
      },
    };

    mockedGetPage.mockImplementation((_slugs, locale) =>
      locale === 'zh-CN' ? undefined : page,
    );
    mockedGetPages.mockReturnValue([page]);

    await expect(
      loadDocsPagePayload('en', 'introduction', ['about-agora']),
    ).resolves.toMatchObject({
      body: {
        hidePlatformTabs: true,
        kind: 'mdx',
      },
    });
  });

  it('keeps a plain nav scope as a linked folder group in the parent Realtime & Media sidebar', async () => {
    const page = createPage();
    const realtimePage = {
      ...page,
      data: {
        ...page.data,
        info: {
          fullPath: '/virtual/content/docs/en/realtime-media/index.md',
          path: 'en/realtime-media/index.md',
        },
        title: 'Overview',
      },
      path: 'en/realtime-media/index.md',
      slugs: ['en', 'realtime-media', 'index'],
      url: '/en/realtime-media',
    };

    mockedGetPage.mockReturnValue(realtimePage);
    mockedGetPages.mockReturnValue([realtimePage]);
    mockedGetPageTree.mockReturnValue(realtimeMediaPageTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'realtime-media-rtc-folder'
        ? ({
            data: {
              navScope: {
                defaultVersion: 'android',
                platformTabs: true,
                sharedSidebar: true,
                versions: [
                  { id: 'android', label: 'Android', path: 'android' },
                  { id: 'macOS', label: 'macOS', path: 'macOS' },
                ],
              },
              title: 'Voice & Video',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('en', 'realtime-media', []);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(payload.sidebar).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          children: expect.arrayContaining([
            expect.objectContaining({
              children: [],
              title: 'Voice & Video',
              type: 'section',
              url: '/en/realtime-media/rtc',
            }),
          ]),
          title: 'Build Live Interaction',
          type: 'section',
        }),
      ]),
    );
    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
      expect.arrayContaining([
        '/en/realtime-media',
        '/en/realtime-media/rtc',
        '/en/realtime-media/rtm',
      ]),
    );
    expect(flattenSidebarPageUrls(payload.sidebar)).not.toEqual(
      expect.arrayContaining([
        '/en/realtime-media/rtc/quick-start',
        '/en/realtime-media/rtc/audio/audio-profiles-and-quality',
      ]),
    );
  });

  it('redirects legacy quick-start slugs to the default Android platform scope', async () => {
    const basePage = createPage();
    const nestedPage = {
      ...basePage,
      data: {
        ...basePage.data,
        analyticsPageType: 'task-guide' as const,
        info: {
          fullPath:
            '/virtual/content/docs/en/realtime-media/rtc/quick-start.md',
          path: 'en/realtime-media/rtc/quick-start.md',
        },
        title: 'RTC Quick Start',
      },
      path: 'en/realtime-media/rtc/quick-start.md',
      slugs: ['en', 'realtime-media', 'rtc', 'quick-start'],
      url: '/en/realtime-media/rtc/quick-start',
    };
    const androidPage = {
      ...nestedPage,
      path: 'en/realtime-media/rtc/android/quick-start/integrate-with-ai-tools.md',
      slugs: [
        'en',
        'realtime-media',
        'rtc',
        'android',
        'quick-start',
        'integrate-with-ai-tools',
      ],
      url: '/en/realtime-media/rtc/quick-start/android/integrate-with-ai-tools',
    };

    mockedGetPage.mockImplementation((slugs: string[]) => {
      const normalizedSlugs = slugs.join('/');

      if (
        normalizedSlugs ===
        'realtime-media/rtc/quick-start/android/integrate-with-ai-tools'
      ) {
        return androidPage;
      }

      return nestedPage;
    });
    mockedGetPages.mockReturnValue([
      nestedPage as ReturnType<typeof createPage>,
      androidPage as ReturnType<typeof createPage>,
    ]);

    await expect(
      loadDocsPagePayload('en', 'realtime-media', ['rtc', 'quick-start']),
    ).resolves.toEqual({
      redirectUrl:
        '/en/realtime-media/rtc/quick-start/android/integrate-with-ai-tools',
    });
  });

  it('keeps realtime media quick-start pages when the hardcoded scoped redirect target is missing', async () => {
    const zhPage = {
      ...createPage(),
      path: 'zh-CN/realtime-media/rtc/quick-start/build-from-scratch.md',
      slugs: [
        'zh-CN',
        'realtime-media',
        'rtc',
        'quick-start',
        'build-from-scratch',
      ],
      url: '/zh-CN/realtime-media/rtc/quick-start/build-from-scratch',
    };

    mockedGetPage.mockImplementation((slugs: string[]) =>
      slugs.join('/') === 'realtime-media/rtc/quick-start/build-from-scratch'
        ? zhPage
        : undefined,
    );
    mockedGetPages.mockReturnValue([zhPage as ReturnType<typeof createPage>]);
    mockedGetPageTree.mockReturnValue(realtimeMediaPageTree);

    const payload = await loadDocsPagePayload('zh-CN', 'realtime-media', [
      'rtc',
      'quick-start',
      'build-from-scratch',
    ]);

    expect(payload).toMatchObject({
      activePath: '/zh-CN/realtime-media/rtc/quick-start/build-from-scratch',
    });
  });

  it('redirects the legacy video quickstart path to the get-started-sdk path', async () => {
    mockPagesByRequestedSlugs();

    await expect(
      loadDocsPagePayload('en', 'realtime-media', ['video', 'quickstart']),
    ).resolves.toEqual({
      redirectUrl: '/en/realtime-media/rtc/get-started-sdk',
    });
  });

  it('redirects the removed Server Gateway Cloud Proxy page to the RTC guide', async () => {
    const cloudProxyPage = {
      ...createPage(),
      path: 'en/realtime-media/rtc/build/manage-connection-and-quality/cloud-proxy.mdx',
      slugs: [
        'en',
        'realtime-media',
        'rtc',
        'build',
        'manage-connection-and-quality',
        'cloud-proxy',
      ],
      url: '/en/realtime-media/rtc/build/manage-connection-and-quality/cloud-proxy',
    } as PageWithSource;
    mockedGetPage.mockReturnValue(cloudProxyPage);
    mockedGetPages.mockReturnValue([cloudProxyPage]);

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'rtc-server-sdk',
        'build',
        'secure-and-optimize-connections',
        'cloud-proxy',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/realtime-media/rtc/build/manage-connection-and-quality/cloud-proxy',
    });
  });

  it('redirects the removed Cloud Recording billing page to the shared billing policies', async () => {
    const billingPage = {
      ...createPage(),
      path: 'en/introduction/billing/billing-policies.md',
      slugs: ['en', 'introduction', 'billing', 'billing-policies'],
      url: '/en/introduction/billing/billing-policies',
    } as PageWithSource;
    mockedGetPage.mockReturnValue(billingPage);
    mockedGetPages.mockReturnValue([billingPage]);

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'cloud-recording',
        'reference',
        'billing-policies',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/introduction/billing/billing-policies',
    });
  });

  it('does not expose locale links outside the deployment region', async () => {
    const page = createPage();
    const zhPageTree: Root = {
      children: [
        {
          $id: 'zh-root',
          children: [
            {
              $id: 'zh-ai-folder',
              children: [
                {
                  $id: 'zh-ai-quickstart',
                  name: '快速开始',
                  type: 'page',
                  url: '/zh-CN/ai/quick-start',
                },
              ],
              name: 'AI',
              root: true,
              type: 'folder',
            },
          ],
          name: 'Chinese',
          type: 'folder',
        },
      ],
      name: 'Docs',
    };

    mockedGetPage.mockImplementation((_slugs, locale) => {
      if (locale === 'zh-CN') {
        return undefined;
      }

      return {
        ...page,
        path: 'en/ai/v2/get-started/quickstart.md',
        slugs: ['en', 'ai', 'v2', 'get-started', 'quickstart'],
        url: '/en/ai/v2/get-started/quickstart',
      };
    });
    mockedGetPageTree.mockImplementation((locale) =>
      locale === 'zh-CN' ? zhPageTree : pageTree,
    );

    await expect(
      loadDocsPagePayload('en', 'ai', ['v2', 'get-started', 'quickstart']),
    ).resolves.toMatchObject({
      localeLinks: [
        {
          href: '/en/ai/v2/get-started/quickstart',
          isActive: true,
          locale: 'en',
        },
      ],
    });
  });

  it('redirects migrated legacy best-practices pages to their new product paths', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'best-practices', ['http-basic-auth']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/ai/build/http-basic-auth',
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'best-practices', ['release-notes']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/ai/release-notes',
    });
  });

  it.each([
    ['conversational-ai/authentication', '/zh-CN/ai/build/http-basic-auth'],
    [
      'cloud-recording/authentication',
      '/zh-CN/realtime-media/cloud-recording/build/setup-and-access/http-basic-auth',
    ],
    [
      'media-pull/restful-authentication',
      '/zh-CN/realtime-media/media-pull/build/http-basic-auth',
    ],
    [
      'media-push/restful-authentication',
      '/zh-CN/realtime-media/media-push/build/enable-media-push/http-basic-auth',
    ],
    [
      'rtc/authentication',
      '/zh-CN/realtime-media/rtc/build/setup-and-access/http-basic-auth',
    ],
    [
      'voip-callkit/authentication',
      '/zh-CN/solutions/voip-call/build/http-basic-auth',
    ],
  ] as const)(
    'redirects deleted Chinese API authentication page %s to %s',
    async (legacyPath, redirectUrl) => {
      await expect(
        loadDocsPagePayload('zh-CN', 'api-reference', [
          'api-ref',
          ...legacyPath.split('/'),
        ]),
      ).resolves.toEqual({ redirectUrl });
    },
  );

  it('redirects merged platform suffix pages to the canonical page with platform selection', async () => {
    mockedGetPage.mockImplementation((slugs: string[], locale = 'en') => {
      if (
        locale === 'zh-CN' &&
        slugs.join('/') ===
          'api-reference/conversational-ai/client-toolkit/overview'
      ) {
        return {
          ...createPage(),
          path: 'zh-CN/api-reference/conversational-ai/client-toolkit/overview.mdx',
          slugs: [
            'zh-CN',
            'api-reference',
            'conversational-ai',
            'client-toolkit',
            'overview',
          ],
          url: '/zh-CN/api-reference/conversational-ai/client-toolkit/overview',
        };
      }

      return undefined;
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'api-reference', [
        'conversational-ai',
        'client-toolkit',
        'overview.go',
      ]),
    ).resolves.toEqual({
      preserveSearch: false,
      redirectUrl:
        '/zh-CN/api-reference/conversational-ai/client-toolkit/overview?platform=go',
    });
  });

  it.each([
    ['toc-configuration', 'configuration'],
    [null, 'enumv'],
  ])(
    'keeps the C++ SDK for a legacy RTM suffix link (%s)',
    async (folder, leaf) => {
      const canonical = `/zh-CN/api-reference/rtm/cpp/${leaf}`;
      const genericSlugs = [
        'api-reference',
        'rtm',
        ...(folder ? [folder] : []),
        leaf,
      ].join('/');
      mockedGetPage.mockImplementation((slugs: string[], locale = 'en') => {
        if (locale !== 'zh-CN') return undefined;
        if (
          slugs.join('/') === `api-reference/rtm/cpp/${leaf}` ||
          slugs.join('/') === genericSlugs
        ) {
          return {
            ...createPage(),
            url:
              slugs.join('/') === genericSlugs
                ? `/zh-CN/${genericSlugs}`
                : canonical,
          };
        }
        return undefined;
      });
      await expect(
        loadDocsPagePayload('zh-CN', 'api-reference', [
          'rtm',
          ...(folder ? [folder] : []),
          `${leaf}.cpp`,
        ]),
      ).resolves.toEqual({
        preserveSearch: true,
        redirectUrl: canonical,
      });
    },
  );

  it('retains the shared-page fallback when a scoped suffix target does not exist', async () => {
    const generic = 'api-reference/rtm/toc-configuration/configuration';
    mockedGetPage.mockImplementation((slugs: string[], locale = 'en') =>
      locale === 'zh-CN' && slugs.join('/') === generic
        ? { ...createPage(), url: `/zh-CN/${generic}` }
        : undefined,
    );
    await expect(
      loadDocsPagePayload('zh-CN', 'api-reference', [
        'rtm',
        'toc-configuration',
        'configuration.cpp',
      ]),
    ).resolves.toEqual({
      preserveSearch: false,
      redirectUrl: `/zh-CN/${generic}?platform=cpp`,
    });
  });

  it('redirects legacy docs.agora.io sitemap URLs to article-level targets when available', async () => {
    await expect(
      loadDocsPagePayload(
        'en',
        'video-calling',
        ['get-started', 'get-started-sdk'],
        '?platform=android',
      ),
    ).resolves.toEqual({
      preserveSearch: true,
      redirectUrl: '/en/realtime-media/rtc/get-started-sdk',
    });

    await expect(
      loadDocsPagePayload(
        'en',
        'agora-chat',
        ['client-api', 'messages', 'send-receive-messages'],
        '?platform=android',
      ),
    ).resolves.toEqual({
      preserveSearch: true,
      redirectUrl:
        '/en/realtime-media/im/build/build-core-messaging/messages/send-receive-messages',
    });

    await expect(
      loadDocsPagePayload('en', 'convo-ai-device-kit', [
        'overview',
        'product-overview',
      ]),
    ).resolves.toEqual({
      preserveSearch: true,
      redirectUrl: '/en/ai/device-kit',
    });
  });

  it('redirects legacy sitemap URLs with platform query to platform-specific targets', async () => {
    await expect(
      loadDocsPagePayload(
        'en',
        'broadcast-streaming',
        ['overview', 'release-notes'],
        '?platform=ios',
      ),
    ).resolves.toEqual({
      preserveSearch: false,
      redirectUrl: '/en/realtime-media/rtc/reference/release-notes/ios',
    });

    await expect(
      loadDocsPagePayload(
        'en',
        'broadcast-streaming',
        ['overview', 'release-notes'],
        '?platform=react-js',
      ),
    ).resolves.toEqual({
      preserveSearch: false,
      redirectUrl: '/en/realtime-media/rtc/reference/release-notes/react-js',
    });
  });

  it('redirects the Deploy to IoT devices path entry to the Device Kit product space', async () => {
    await expect(
      loadDocsPagePayload('en', 'ai', [
        'choose-your-path',
        'quickstart-device-kit',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/device-kit/start-here/quickstart',
    });
  });

  it('redirects the voice agent path entry to the canonical quickstart page', async () => {
    await expect(
      loadDocsPagePayload('en', 'ai', [
        'choose-your-path',
        'quickstart-coding',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/get-started/start-stop-agent',
    });
  });

  it('redirects the conversational AI overview path to the canonical quickstart page', async () => {
    await expect(
      loadDocsPagePayload('en', 'ai', ['conversational-ai']),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/get-started/start-stop-agent',
    });
  });

  it('redirects the Device Kit overview path to the canonical quickstart page', async () => {
    await expect(
      loadDocsPagePayload('en', 'ai', ['device-kit']),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/device-kit/start-here/quickstart',
    });
  });

  it('redirects the zh-CN Device Kit overview path to the product overview page', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'ai', ['device-kit']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/ai/device-kit/overview/product-overview',
    });
  });

  it('redirects legacy zh-CN Device Kit quickstart paths to the R1 demo page', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'ai', [
        'device-kit',
        'get-started',
        'quickstart',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/ai/device-kit/build/run-r1-demo',
    });
  });

  it('redirects the Recipes path entry to the scoped recipes tree', async () => {
    await expect(
      loadDocsPagePayload('en', 'api-reference', ['voice-ai-recipes']),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/recipes',
    });
  });

  it('redirects legacy Conversational AI client toolkit URLs to the API reference lane', async () => {
    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'conversational-ai',
        'client-toolkit',
        'android',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/conversational-ai/client-toolkit/android',
    });

    await expect(
      loadDocsPagePayload('en', 'conversational-ai', [
        'reference',
        'toolkot',
        'android',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/conversational-ai/client-toolkit/android',
    });
  });

  it('redirects the legacy SDKs tab to the API Reference SDKs page', async () => {
    await expect(loadDocsTabIndex('en', 'sdks')).resolves.toEqual({
      locale: 'en',
      tab: 'sdks',
      url: '/en/api-reference/sdks',
    });
  });

  it('keeps Recipes visible in the API Reference root sidebar while hiding the legacy alias', async () => {
    const page = createPage();
    mockedGetPage.mockReturnValue({
      ...page,
      path: 'en/api-reference/index.mdx',
      slugs: ['en', 'api-reference', 'index'],
      url: '/en/api-reference',
      data: {
        ...page.data,
        info: {
          fullPath: '/virtual/content/docs/en/api-reference/index.mdx',
          path: 'en/api-reference/index.mdx',
        },
        title: 'API Reference',
      },
    });
    mockedGetPageTree.mockReturnValue(apiReferencePageTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'api-reference-recipes-folder'
        ? ({
            data: {
              navScope: {},
              title: 'Recipes',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('en', 'api-reference', []);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
      expect.arrayContaining([
        '/en/api-reference',
        '/en/api-reference/recipes',
        '/en/api-reference/api-ref/conversational-ai/v2',
      ]),
    );
    expect(flattenSidebarPageUrls(payload.sidebar)).not.toEqual(
      expect.arrayContaining([
        '/en/api-reference/voice-ai-recipes',
        '/en/api-reference/recipes/python-quickstart',
        '/en/api-reference/recipes/custom-llm',
        '/en/api-reference/recipes/ivr-agent',
      ]),
    );
  });

  it('renders the catalog page without the legacy "RESTful API" grouping when the api-ref folder is hidden', async () => {
    const page = createPage();
    mockedGetPage.mockReturnValue({
      ...page,
      path: 'en/api-reference/api-ref/index.mdx',
      slugs: ['en', 'api-reference', 'api-ref', 'index'],
      url: '/en/api-reference/api-ref',
      data: {
        ...page.data,
        info: {
          fullPath: '/virtual/content/docs/en/api-reference/api-ref/index.mdx',
          path: 'en/api-reference/api-ref/index.mdx',
        },
        title: 'API reference',
      },
    });
    mockedGetPageTree.mockReturnValue(createApiReferenceOverviewPageTree());
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'api-reference-api-ref-folder'
        ? ({
            data: {
              sidebarHidden: true,
              sidebarIndexTitle: 'Overview',
              title: 'API Reference',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('en', 'api-reference', [
      'api-ref',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    // The legacy "All SDK versions"/"RESTful API" grouping is gone: nothing
    // wraps the lanes under a synthesized "RESTful API" section anymore.
    expect(
      payload.sidebar.find((node) => node.title === 'RESTful API'),
    ).toBeUndefined();
    expect(
      payload.sidebar.find(
        (node) =>
          node.type === 'section' && node.id === 'api-reference-restful-api',
      ),
    ).toBeUndefined();
  });

  it('redirects moved Realtime Media API reference pages to the API Reference tab', async () => {
    await expect(
      loadDocsPagePayload('en', 'api-reference', ['api-ref', 'video']),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/rtc',
    });

    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'api-ref',
        'solutions-agora-console-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/console/solutions-agora-console-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'api-ref',
        'analytics-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/agora-analytics/analytics-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'api-ref',
        'analytics-restful-authentication',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/agora-analytics/analytics-restful-authentication',
    });

    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'api-ref',
        'classroom-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/flexible-classroom/classroom-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'api-ref',
        'broadcast-streaming',
        'agora-console-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/console/solutions-agora-console-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'api-ref',
        'video',
        'agora-console-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/console/solutions-agora-console-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'api-reference', [
        'api-ref',
        'voice',
        'agora-console-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/console/solutions-agora-console-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'broadcast-streaming',
        'reference',
        'agora-console-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/console/solutions-agora-console-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'video',
        'reference',
        'agora-console-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/console/solutions-agora-console-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'voice',
        'reference',
        'agora-console-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/console/solutions-agora-console-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'broadcast-streaming',
        'reference',
        'restful-api',
        'stream-management',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/broadcast-streaming/stream-management',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'video',
        'reference',
        'api-sunset',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/rtc',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'im',
        'reference',
        'server-api',
        'chatroom-management',
        'manage-chatrooms',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/im/chatroom-management/manage-chatrooms',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'rtm',
        'reference',
        'rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/signaling',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'whiteboard',
        'reference',
        'uikit-sdk',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/uikit-sdk',
    });
  });

  it('redirects moved Solutions API reference pages to the API reference', async () => {
    await expect(
      loadDocsPagePayload('en', 'solutions', [
        'agora-analytics',
        'reference',
        'api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/agora-analytics/analytics-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'solutions', [
        'agora-analytics',
        'reference',
        'restful-authentication',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/agora-analytics/analytics-restful-authentication',
    });

    await expect(
      loadDocsPagePayload('en', 'solutions', [
        'flexible-classroom',
        'reference',
        'restful-authentication',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/flexible-classroom/classroom-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'solutions', [
        'interactive-live-streaming',
        'reference',
        'agora-console-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/console/solutions-agora-console-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'solutions', [
        'flexible-classroom',
        'reference',
        'classroom-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/api-reference/api-ref/flexible-classroom/classroom-rest-api',
    });

    await expect(
      loadDocsPagePayload('en', 'solutions', [
        'iot',
        'reference',
        'restful-authentication',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/rtc/authentication',
    });

    await expect(
      loadDocsPagePayload('en', 'solutions', [
        'iot',
        'reference',
        'channel-management-rest-api',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/iot-channel-management-rest-api',
    });
  });

  it('redirects the legacy Solutions root to the Realtime Media overview', async () => {
    await expect(loadDocsPagePayload('en', 'solutions', [])).resolves.toEqual({
      preserveSearch: true,
      redirectUrl: '/en/realtime-media/overview',
    });
  });

  it('redirects legacy Solutions product routes to realtime-media', async () => {
    await expect(
      loadDocsPagePayload('en', 'solutions', [
        'interactive-live-streaming',
        'quickstart',
      ]),
    ).resolves.toEqual({
      preserveSearch: true,
      redirectUrl: '/en/realtime-media/interactive-live-streaming/quickstart',
    });
  });

  it('redirects legacy standalone REST reference pages to canonical targets', async () => {
    await expect(
      loadDocsPagePayload('en', 'interactive-whiteboard', [
        'develop',
        'generate-token-rest',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/realtime-media/whiteboard/build/generate-token-rest',
    });

    await expect(
      loadDocsPagePayload('en', 'media-gateway', [
        'reference',
        'restful-authentication',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/rtmp-gateway/authentication',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'rtmp-gateway',
        'reference',
        'restful-authentication',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/api-reference/api-ref/rtmp-gateway/authentication',
    });
  });

  it('redirects the Chinese Whiteboard RESTful product root to its API overview', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'api-reference', ['api-ref', 'whiteboard']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/api-reference/api-ref/whiteboard/restful',
    });
  });

  it('reveals only the embedded service API section matching the product source', () => {
    const activeApiUrl =
      '/zh-CN/api-reference/api-ref/whiteboard/restful/create-room';
    const productPath = '/zh-CN/realtime-media/whiteboard';
    const whiteboardScope = '/zh-CN/realtime-media/whiteboard/whiteboard-sdk';
    const fastboardScope = '/zh-CN/realtime-media/whiteboard/fastboard-sdk';
    const nodes: DocsSidebarNode[] = [
      {
        children: [
          {
            children: [
              {
                children: [
                  {
                    id: 'whiteboard-api-page',
                    search: { from: productPath, fromScope: whiteboardScope },
                    title: '创建房间',
                    type: 'page',
                    url: activeApiUrl,
                  },
                ],
                collapsible: true,
                defaultOpen: false,
                id: 'whiteboard-service-api',
                title: '服务端 API',
                type: 'section',
              },
            ],
            collapsible: true,
            id: 'whiteboard-reference',
            title: '参考',
            type: 'section',
          },
        ],
        id: 'whiteboard-sdk',
        title: '互动白板 SDK',
        type: 'section',
      },
      {
        children: [
          {
            children: [
              {
                children: [
                  {
                    id: 'fastboard-api-page',
                    search: { from: productPath, fromScope: fastboardScope },
                    title: '创建房间',
                    type: 'page',
                    url: activeApiUrl,
                  },
                ],
                collapsible: true,
                defaultOpen: false,
                id: 'fastboard-service-api',
                title: '服务端 API',
                type: 'section',
              },
            ],
            collapsible: true,
            id: 'fastboard-reference',
            title: '参考',
            type: 'section',
          },
        ],
        id: 'fastboard-sdk',
        title: 'Fastboard SDK',
        type: 'section',
      },
    ];

    const revealed = revealActiveSidebarPath(
      nodes,
      activeApiUrl,
      productPath,
      whiteboardScope,
    );

    expect(revealed[0]).toMatchObject({
      children: [
        {
          activePathOpen: true,
          children: [{ activePathOpen: true, defaultOpen: false }],
        },
      ],
    });
    expect(revealed[1]).toMatchObject({
      children: [
        {
          activePathOpen: false,
          children: [{ activePathOpen: false, defaultOpen: false }],
        },
      ],
    });
    expect(revealed[0]).not.toHaveProperty('defaultOpen');
    expect(revealed[1]).not.toHaveProperty('defaultOpen');
    expect(
      revealed[0].type === 'section' && revealed[0].children[0],
    ).not.toHaveProperty('defaultOpen');
  });

  it('preserves REST fallback links when the API tree is unavailable and keeps SDK links unchanged', async () => {
    const rtcPayload = await loadRealtimeMediaProductPayload(
      'rtc',
      'Voice & Video',
    );
    const rtcReference = getSidebarSection(rtcPayload, 'Reference');

    expect.soft(rtcReference.children.slice(0, 2)).toEqual([
      {
        external: true,
        href: '/en/api-reference/api-ref/rtc',
        id: '/en/api-reference/api-ref/rtc',
        linked: true,
        title: 'RESTful API',
        type: 'page',
        url: '/en/api-reference/api-ref/rtc',
      },
      {
        external: true,
        href: '/en/api-reference/api-ref?product=realtime-communication',
        id: '/en/api-reference/api-ref?product=realtime-communication',
        linked: true,
        title: 'SDK API reference',
        type: 'page',
        url: '/en/api-reference/api-ref?product=realtime-communication',
      },
    ]);
    expect(flattenSidebarPageUrls(rtcPayload.sidebar)).not.toContain(
      '/en/api-reference/api-ref/video',
    );
    expect(flattenSidebarPageUrls(rtcPayload.sidebar)).toContain(
      '/en/realtime-media/rtc/reference/release-notes',
    );

    const voiceQuickstartPayload = await loadRealtimeMediaProductPayload(
      'rtc',
      'Voice & Video',
      ['voice-quickstart'],
    );
    const voiceQuickstartReference = getSidebarSection(
      voiceQuickstartPayload,
      'Reference',
    );

    expect.soft(voiceQuickstartReference.children.slice(0, 2)).toEqual([
      {
        external: true,
        href: '/en/api-reference/api-ref/rtc',
        id: '/en/api-reference/api-ref/rtc',
        linked: true,
        title: 'RESTful API',
        type: 'page',
        url: '/en/api-reference/api-ref/rtc',
      },
      {
        external: true,
        href: '/en/api-reference/api-ref?product=realtime-communication&sdk=voice',
        id: '/en/api-reference/api-ref?product=realtime-communication&sdk=voice',
        linked: true,
        title: 'SDK API reference',
        type: 'page',
        url: '/en/api-reference/api-ref?product=realtime-communication&sdk=voice',
      },
    ]);
    expect(flattenSidebarPageUrls(voiceQuickstartPayload.sidebar)).toContain(
      '/en/realtime-media/rtc/reference/release-notes',
    );

    const cloudRecordingPayload = await loadRealtimeMediaProductPayload(
      'cloud-recording',
      'Cloud Recording',
    );
    const cloudRecordingReference = getSidebarSection(
      cloudRecordingPayload,
      'Reference',
    );

    expect.soft(cloudRecordingReference.children[0]).toEqual({
      external: true,
      href: '/en/api-reference/api-ref/cloud-recording',
      id: '/en/api-reference/api-ref/cloud-recording',
      linked: true,
      title: 'RESTful API',
      type: 'page',
      url: '/en/api-reference/api-ref/cloud-recording',
    });
    expect(cloudRecordingReference.children).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: 'SDK API reference' }),
      ]),
    );
    expect(flattenSidebarPageUrls(cloudRecordingPayload.sidebar)).toContain(
      '/en/realtime-media/cloud-recording/reference/pricing',
    );
    expect(flattenSidebarPageUrls(cloudRecordingPayload.sidebar)).toContain(
      '/en/realtime-media/cloud-recording/reference/restful-authentication',
    );

    const whiteboardPayload = await loadRealtimeMediaProductPayload(
      'whiteboard',
      'Whiteboard',
    );
    const whiteboardReference = getSidebarSection(
      whiteboardPayload,
      'Reference',
    );

    expect.soft(whiteboardReference.children.slice(0, 2)).toEqual([
      {
        external: true,
        href: '/en/api-reference/api-ref/whiteboard',
        id: '/en/api-reference/api-ref/whiteboard',
        linked: true,
        title: 'RESTful API',
        type: 'page',
        url: '/en/api-reference/api-ref/whiteboard',
      },
      {
        external: true,
        href: '/en/api-reference/api-ref?product=interactive-whiteboard',
        id: '/en/api-reference/api-ref?product=interactive-whiteboard',
        linked: true,
        title: 'SDK API reference',
        type: 'page',
        url: '/en/api-reference/api-ref?product=interactive-whiteboard',
      },
    ]);
    expect(flattenSidebarPageUrls(whiteboardPayload.sidebar)).not.toContain(
      '/en/realtime-media/whiteboard/reference/rest-api',
    );
    expect(flattenSidebarPageUrls(whiteboardPayload.sidebar)).toContain(
      '/en/realtime-media/whiteboard/reference/pricing',
    );

    const onPremiseRecordingPayload = await loadRealtimeMediaProductPayload(
      'on-premise-recording',
      'On-Premise Recording',
    );
    const onPremiseRecordingReference = getSidebarSection(
      onPremiseRecordingPayload,
      'Reference',
    );

    expect.soft(onPremiseRecordingReference.children[0]).toEqual({
      external: true,
      href: '/en/api-reference/api-ref?product=on-premise-recording',
      id: '/en/api-reference/api-ref?product=on-premise-recording',
      linked: true,
      title: 'SDK API reference',
      type: 'page',
      url: '/en/api-reference/api-ref?product=on-premise-recording',
    });
    expect(
      onPremiseRecordingReference.children.some(
        (node) => node.type === 'page' && node.title === 'RESTful API',
      ),
    ).toBe(false);
    expect(flattenSidebarPageUrls(onPremiseRecordingPayload.sidebar)).toContain(
      '/en/realtime-media/on-premise-recording/reference/pricing',
    );

    const rtmPayload = await loadRealtimeMediaProductPayload(
      'rtm',
      'Signaling',
    );

    expect(flattenSidebarPageUrls(rtmPayload.sidebar)).not.toContain(
      '/en/realtime-media/rtm/reference/rest-api',
    );
  });

  it('places the dynamic client API after downloads in a Chinese product reference sidebar', async () => {
    const page = {
      ...createPage(),
      data: {
        ...createPage().data,
        info: {
          fullPath:
            '/virtual/content/docs/zh-CN/realtime-media/meeting/reference/api-usage-and-limits/call-api.mdx',
          path: 'zh-CN/realtime-media/meeting/reference/api-usage-and-limits/call-api.mdx',
        },
        title: '如何调用 API',
      },
      path: 'zh-CN/realtime-media/meeting/reference/call-api.mdx',
      slugs: [
        'zh-CN',
        'realtime-media',
        'meeting',
        'reference',
        'api-usage-and-limits',
        'call-api',
      ],
      url: '/zh-CN/realtime-media/meeting/reference/api-usage-and-limits/call-api',
    };

    mockedGetPage.mockReturnValue(page);
    mockedGetPages.mockReturnValue([page]);
    mockedGetPageTree.mockReturnValue({
      children: [
        {
          $id: 'zh-root',
          children: [
            {
              $id: 'realtime-media-folder',
              children: [
                {
                  $id: 'meeting-folder',
                  children: [
                    {
                      $id: 'reference-separator',
                      name: '参考',
                      type: 'separator',
                    },
                    {
                      $id: 'reference-folder',
                      children: [
                        {
                          $id: 'downloads',
                          name: '下载',
                          type: 'page',
                          url: '/zh-CN/realtime-media/meeting/reference/downloads',
                        },
                        {
                          $id: 'service-api',
                          name: '服务端 API',
                          type: 'page',
                          url: '/zh-CN/api-reference/meeting/restful/api/create-room',
                        },
                        {
                          $id: 'api-usage-and-limits',
                          children: [
                            {
                              $id: 'call-api',
                              name: '如何调用 API',
                              type: 'page',
                              url: '/zh-CN/realtime-media/meeting/reference/api-usage-and-limits/call-api',
                            },
                          ],
                          name: 'API 使用与限制',
                          type: 'folder',
                        },
                      ],
                      name: '参考',
                      type: 'folder',
                    },
                  ],
                  index: {
                    $id: 'meeting-index',
                    name: '智能云会议引擎',
                    type: 'page',
                    url: '/zh-CN/realtime-media/meeting',
                  },
                  name: '智能云会议引擎',
                  type: 'folder',
                },
              ],
              index: {
                $id: 'realtime-media-index',
                name: '实时互动',
                type: 'page',
                url: '/zh-CN/realtime-media/overview',
              },
              name: '实时互动',
              root: true,
              type: 'folder',
            },
          ],
          name: '简体中文',
          type: 'folder',
        },
      ],
      name: 'Docs',
    } as Root);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'meeting-folder'
        ? ({
            data: { navScope: {}, title: '智能云会议引擎' },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('zh-CN', 'realtime-media', [
      'meeting',
      'reference',
      'api-usage-and-limits',
      'call-api',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    const findReferenceSection = (
      nodes: typeof payload.sidebar,
    ): (typeof payload.sidebar)[number] | undefined => {
      for (const node of nodes) {
        if (node.type === 'section') {
          if (
            node.title === '参考' &&
            node.children.some(
              (child) => child.type === 'page' && child.title === '下载',
            )
          ) {
            return node;
          }

          const nested = findReferenceSection(node.children);
          if (nested) {
            return nested;
          }
        }
      }

      return undefined;
    };

    const referenceSection = findReferenceSection(payload.sidebar);

    if (!referenceSection || referenceSection.type !== 'section') {
      throw new Error('expected the reference section');
    }

    expect(referenceSection.children.slice(0, 3)).toEqual([
      expect.objectContaining({ title: '下载', type: 'page' }),
      expect.objectContaining({ title: '客户端 API', type: 'page' }),
      expect.objectContaining({ title: '服务端 API', type: 'page' }),
    ]);
  });

  it('removes deleted source-backed API directory indexes from scoped Chinese RESTful navigation', async () => {
    const basePage = createPage();
    const publishPage = {
      ...basePage,
      data: {
        ...basePage.data,
        info: {
          fullPath:
            '/virtual/content/docs/zh-CN/api-reference/api-ref/signaling/publish.mdx',
          path: 'zh-CN/api-reference/api-ref/signaling/publish.mdx',
        },
        title: '发送消息',
      },
      path: 'zh-CN/api-reference/api-ref/signaling/publish.mdx',
      slugs: ['zh-CN', 'api-reference', 'api-ref', 'signaling', 'publish'],
      url: '/zh-CN/api-reference/api-ref/signaling/publish',
    } as unknown as PageWithSource;
    const receivePage = {
      ...publishPage,
      data: {
        ...publishPage.data,
        title: '接收历史消息',
      },
      path: 'zh-CN/api-reference/api-ref/signaling/receive.mdx',
      slugs: ['zh-CN', 'api-reference', 'api-ref', 'signaling', 'receive'],
      url: '/zh-CN/api-reference/api-ref/signaling/receive',
    } as unknown as PageWithSource;
    const zhCnApiReferenceTree: Root = {
      children: [
        {
          $id: 'zh-cn-root',
          children: [
            {
              $id: 'api-reference-folder',
              children: [
                {
                  $id: 'api-reference-api-ref-folder',
                  children: [
                    {
                      $id: 'api-reference-api-ref-signaling-folder',
                      children: [
                        {
                          $id: 'api-reference-api-ref-signaling-publish',
                          name: '发送消息',
                          type: 'page',
                          url: publishPage.url,
                        },
                        {
                          $id: 'api-reference-api-ref-signaling-receive',
                          name: '接收历史消息',
                          type: 'page',
                          url: receivePage.url,
                        },
                      ],
                      index: {
                        $id: 'api-reference-api-ref-signaling-index',
                        name: 'Signaling Overview',
                        type: 'page',
                        url: '/zh-CN/api-reference/api-ref/signaling',
                      },
                      name: '实时消息 RTM',
                      type: 'folder',
                    },
                  ],
                  name: 'API',
                  type: 'folder',
                },
              ],
              index: {
                $id: 'api-reference-overview',
                name: '参考概览',
                type: 'page',
                url: '/zh-CN/api-reference/overview',
              },
              name: '参考中心',
              root: true,
              type: 'folder',
            },
          ],
          name: '简体中文',
          type: 'folder',
        },
      ],
      name: 'Docs',
    };
    const pages = [publishPage, receivePage];

    mockedGetPage.mockImplementation((slugs: string[], locale = 'en') => {
      if (locale !== 'zh-CN') {
        return undefined;
      }

      const url = `/zh-CN/${slugs.join('/')}`;
      return pages.find((page) => page.url === url);
    });
    mockedGetPages.mockReturnValue(pages);
    mockedGetPageTree.mockReturnValue(zhCnApiReferenceTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'api-reference-api-ref-signaling-folder'
        ? ({
            data: {
              navScope: {},
              title: '实时消息 RTM',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = unwrapPayload(
      await loadDocsPagePayload('zh-CN', 'api-reference', [
        'api-ref',
        'signaling',
        'publish',
      ]),
    );

    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual([
      publishPage.url,
      receivePage.url,
    ]);
    expect(payload.sidebarHeader).toEqual({
      apiNavigation: expect.objectContaining({ productId: 'rtm' }),
      backHref: '/zh-CN/realtime-media/rtm',
      backLabel: '实时消息 RTM',
      productDocsHref: '/zh-CN/realtime-media/rtm',
      title: '实时消息 RTM · RESTful API',
      productTitle: '实时消息 RTM',
      platform: { id: 'restful-api', label: 'RESTful API' },
      platformVersions: expect.objectContaining({
        '/zh-CN/api-reference/rtm/android/configuration': 'v2.3.1',
        '/zh-CN/api-reference/rtm/flutter/configuration': 'v2.2.6',
        '/zh-CN/api-reference/rtm/web/configuration': 'v2.3.0',
      }),
    });
    expect(payload.breadcrumb).toEqual([
      {
        title: 'API 参考',
        url: '/zh-CN/api-reference/api',
      },
      {
        title: '实时消息 RTM',
        url: '/zh-CN/api-reference/api?product=rtm#api-reference-product-rtm',
      },
      {
        title: 'RESTful API',
      },
      {
        title: '发送消息',
        url: '/zh-CN/api-reference/api-ref/signaling/publish',
      },
    ]);
    expect(payload.navigation.previous).toBeUndefined();
    expect(payload.navigation.next).toEqual({
      title: '接收历史消息',
      url: receivePage.url,
    });

    const futureSignalingPage = {
      ...publishPage,
      data: {
        ...publishPage.data,
        title: '未来的 Signaling API 页面',
      },
      path: 'zh-CN/api-reference/api-ref/signaling/future.mdx',
      slugs: ['zh-CN', 'api-reference', 'api-ref', 'signaling', 'future'],
      url: '/zh-CN/api-reference/api-ref/signaling/future',
    } as unknown as PageWithSource;

    mockedGetPage.mockReturnValue(futureSignalingPage);
    mockedGetPages.mockReturnValue([futureSignalingPage]);
    mockedGetNodeMeta.mockReturnValue(undefined);

    const futurePayload = unwrapPayload(
      await loadDocsPagePayload('zh-CN', 'api-reference', [
        'api-ref',
        'signaling',
        'future',
      ]),
    );

    expect(futurePayload.sidebarHeader).not.toEqual(
      expect.objectContaining({
        backHref: '/zh-CN/realtime-media/rtm',
        backLabel: '实时消息 RTM',
      }),
    );
  });

  it('uses the get-started-sdk page as the video quickstart sidebar entry', async () => {
    const basePage = createPage();
    const videoPage = {
      ...basePage,
      data: {
        ...basePage.data,
        info: {
          fullPath:
            '/virtual/content/docs/en/realtime-media/video/get-started-sdk.mdx',
          path: 'en/realtime-media/video/get-started-sdk.mdx',
        },
        title: 'Quickstart',
      },
      path: 'en/realtime-media/video/get-started-sdk.mdx',
      slugs: ['en', 'realtime-media', 'video', 'get-started-sdk'],
      url: '/en/realtime-media/video/get-started-sdk',
    };

    mockedGetPage.mockReturnValue(videoPage);
    mockedGetPages.mockReturnValue([videoPage]);
    mockedGetPageTree.mockReturnValue(
      createRealtimeMediaApiReferenceJumpPageTree(),
    );
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'realtime-media-video-folder'
        ? ({
            data: {
              navScope: {},
              title: 'Video Calling',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const videoPayload = unwrapPayload(
      await loadDocsPagePayload('en', 'realtime-media', ['video']),
    );

    expect(flattenSidebarPageUrls(videoPayload.sidebar)).toContain(
      '/en/realtime-media/video/get-started-sdk',
    );
    expect(flattenSidebarPageUrls(videoPayload.sidebar)).not.toContain(
      '/en/realtime-media/video/quickstart',
    );
    // Taxonomy values are covered in analytics/docs-page-context.test.ts.
    expect(videoPayload.analyticsPageContext).toMatchObject({
      contentId: 'realtime-media/video/get-started-sdk',
      pageType: 'task-guide',
      pathname: '/en/realtime-media/video/get-started-sdk',
      title: 'Quickstart',
      version: 'current',
    });
  });

  it('redirects moved Device Kit docs pages to their new product paths', async () => {
    await expect(
      loadDocsPagePayload('en', 'ai', [
        'device-kit',
        'start-here',
        'enable-services',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/device-kit/reference/enable-services',
    });
  });

  it('redirects moved AI docs pages to their new product paths', async () => {
    await expect(
      loadDocsPagePayload('en', 'ai', ['build', 'code-first-architecture']),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/v2/build/architecture',
    });

    await expect(
      loadDocsPagePayload('en', 'ai', ['reference', 'code-first-architecture']),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/v2/build/architecture',
    });

    await expect(
      loadDocsPagePayload('en', 'ai', ['reference', 'architecture']),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/v2/build/architecture',
    });

    await expect(
      loadDocsPagePayload('en', 'ai', ['build', 'event-types']),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/reference/event-types',
    });

    await expect(loadDocsPagePayload('en', 'ai', ['pricing'])).resolves.toEqual(
      {
        redirectUrl: '/en/ai/reference/pricing',
      },
    );

    await expect(
      loadDocsPagePayload('en', 'ai', ['best-practices', 'filler-words']),
    ).resolves.toEqual({
      redirectUrl: '/en/ai/build/filler-words',
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'ai', ['user-guides', 'rest-tool']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/ai/build/shape-the-conversation/rest-tool',
      statusCode: 301,
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'ai', ['user-guides', 'asr-keywords']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/ai/build/custom-model-integration/asr-keywords',
      statusCode: 301,
    });
  });

  it('redirects moved zh-CN pages to their new product tabs', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'introduction', ['usage-analytics']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/realtime-media/usage-analytics',
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'introduction', [
        'usage-analytics',
        'rtc',
        'monitor',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/zh-CN/realtime-media/usage-analytics/build/monitor-call-quality/monitor',
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'introduction', ['ppt-transcoding']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/realtime-media/ppt-transcoding',
    });

    await expect(
      loadDocsPagePayload('zh-CN', 'introduction', [
        'ppt-transcoding',
        'get-started',
        'quick-start',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/zh-CN/realtime-media/ppt-transcoding/get-started/quick-start',
    });
  });

  it.each(['ppt-transcoding', 'status-page'])(
    'redirects old zh-CN Solutions %s page paths to Realtime Media',
    async (product) => {
      await expect(
        loadDocsPagePayload('zh-CN', 'solutions', [product, 'index']),
      ).resolves.toEqual({
        redirectUrl: `/zh-CN/realtime-media/${product}`,
        statusCode: 301,
      });
      await expect(
        loadDocsPagePayload('zh-CN', 'solutions', [
          product,
          'reference',
          'release-notes',
        ]),
      ).resolves.toEqual({
        redirectUrl: `/zh-CN/realtime-media/${product}/reference/release-notes`,
        statusCode: 301,
      });
    },
  );

  it('keeps moved solution-product aliases as permanent redirects', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'solutions', ['ppt-transcoding', 'billing']),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/realtime-media/ppt-transcoding/reference/billing',
      statusCode: 301,
    });
  });

  it.each([
    ['ppt-transcoding', '/zh-CN/realtime-media/ppt-transcoding'],
    [
      'ppt-transcoding/get-started/quick-start',
      '/zh-CN/realtime-media/ppt-transcoding/get-started/quick-start',
    ],
    ['status-page', '/zh-CN/realtime-media/status-page'],
    [
      'status-page/reference/release-notes',
      '/zh-CN/realtime-media/status-page/reference/release-notes',
    ],
  ])(
    'keeps the old Solutions path %s permanently redirected',
    async (path, target) => {
      await expect(
        loadDocsPagePayload('zh-CN', 'solutions', path.split('/')),
      ).resolves.toEqual({
        redirectUrl: target,
        statusCode: 301,
      });
    },
  );

  it.each([
    ['get-started/enable-service', 'build/rtm-initialization/enable-service'],
    ['error-codes', 'build/troubleshooting'],
    ['reference/link-state', 'build/authentication-and-connection/link-state'],
    ['reference/metadata-events', 'build/state-and-attributes/metadata-events'],
    ['reference/presence-events', 'build/state-and-attributes/presence-events'],
    ['reference/topic-events', 'build/channels-and-topics/topics/topic-events'],
    [
      'user-guide/channel/channel-basic',
      'build/channels-and-topics/channel-basic',
    ],
    [
      'user-guide/channel/channel-name',
      'build/channels-and-topics/channel-name',
    ],
    [
      'user-guide/channel/message-channel',
      'build/channels-and-topics/message-channel',
    ],
    [
      'user-guide/channel/stream-channel',
      'build/channels-and-topics/stream-channel',
    ],
    [
      'user-guide/link/link-basic',
      'build/authentication-and-connection/link-basic',
    ],
    [
      'user-guide/link/link-state',
      'build/authentication-and-connection/link-state',
    ],
    [
      'user-guide/message/add-event-listener',
      'build/messaging/add-event-listener',
    ],
    [
      'user-guide/message/constructed',
      'build/message-design-and-history/constructed',
    ],
    [
      'user-guide/message/history-message',
      'build/message-design-and-history/history-message',
    ],
    ['user-guide/message/send-message', 'build/messaging/send-message'],
    [
      'user-guide/message/serialized',
      'build/message-design-and-history/serialized',
    ],
    ['user-guide/presence/event', 'build/state-and-attributes/presence-events'],
    [
      'user-guide/presence/presence-basic',
      'build/state-and-attributes/presence-basic',
    ],
    [
      'user-guide/presence/temporary-user-state',
      'build/state-and-attributes/temporary-user-state',
    ],
    [
      'user-guide/setup/application-setup',
      'build/rtm-initialization/application-setup',
    ],
    [
      'user-guide/setup/data-storage',
      'build/state-and-attributes/data-storage',
    ],
    ['user-guide/setup/login', 'build/authentication-and-connection/login'],
    [
      'user-guide/setup/private-setup',
      'build/network-and-private-deployment/private-setup',
    ],
    [
      'user-guide/storage/channel-metadata',
      'build/state-and-attributes/channel-metadata',
    ],
    ['user-guide/storage/event', 'build/state-and-attributes/metadata-events'],
    [
      'user-guide/storage/user-metadata',
      'build/state-and-attributes/user-metadata',
    ],
    [
      'user-guide/token/token-generation',
      'build/authentication-and-connection/token-generation',
    ],
    [
      'user-guide/token/user-authentication',
      'build/authentication-and-connection/user-authentication',
    ],
    ['user-guide/topic/event', 'build/channels-and-topics/topics/topic-events'],
    [
      'user-guide/topic/topic-basic',
      'build/channels-and-topics/topics/topic-basic',
    ],
    ['user-guide/topic/usage', 'build/channels-and-topics/topics/usage'],
  ] as const)(
    'redirects RTM historical alias %s to %s',
    async (legacyPath, canonicalPath) => {
      await expect(
        loadDocsPagePayload('zh-CN', 'realtime-media', [
          'rtm',
          ...legacyPath.split('/'),
        ]),
      ).resolves.toEqual({
        redirectUrl: `/zh-CN/realtime-media/rtm/${canonicalPath}`,
        statusCode: 301,
      });
    },
  );

  it('uses a permanent redirect for the moved RTM billing reference alias', async () => {
    await expect(
      loadDocsPagePayload('zh-CN', 'realtime-media', [
        'rtm',
        'overview',
        'billing',
        'billing-rules',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/zh-CN/realtime-media/rtm/reference/billing/billing-rules',
      statusCode: 301,
    });
  });

  it.each([
    [
      'build/setup-and-access/enable-service',
      'build/rtm-initialization/enable-service',
    ],
    [
      'build/setup-and-access/application-setup',
      'build/rtm-initialization/application-setup',
    ],
    [
      'build/setup-and-access/add-event-listener',
      'build/messaging/add-event-listener',
    ],
    [
      'build/setup-and-access/login',
      'build/authentication-and-connection/login',
    ],
    [
      'build/setup-and-access/link-basic',
      'build/authentication-and-connection/link-basic',
    ],
    [
      'build/setup-and-access/link-state',
      'build/authentication-and-connection/link-state',
    ],
    [
      'build/setup-and-access/data-storage',
      'build/state-and-attributes/data-storage',
    ],
    [
      'build/setup-and-access/private-setup',
      'build/network-and-private-deployment/private-setup',
    ],
    [
      'build/manage-channels/channel-basic',
      'build/channels-and-topics/channel-basic',
    ],
    [
      'build/manage-channels/channel-name',
      'build/channels-and-topics/channel-name',
    ],
    [
      'build/manage-channels/message-channel',
      'build/channels-and-topics/message-channel',
    ],
    [
      'build/manage-channels/stream-channel',
      'build/channels-and-topics/stream-channel',
    ],
    ['build/manage-messages/send-message', 'build/messaging/send-message'],
    [
      'build/manage-messages/constructed',
      'build/message-design-and-history/constructed',
    ],
    [
      'build/manage-messages/serialized',
      'build/message-design-and-history/serialized',
    ],
    [
      'build/manage-messages/history-message',
      'build/message-design-and-history/history-message',
    ],
    [
      'build/manage-topics/topic-basic',
      'build/channels-and-topics/topics/topic-basic',
    ],
    ['build/manage-topics/usage', 'build/channels-and-topics/topics/usage'],
    [
      'build/manage-topics/topic-events',
      'build/channels-and-topics/topics/topic-events',
    ],
    [
      'build/manage-presence/presence-basic',
      'build/state-and-attributes/presence-basic',
    ],
    [
      'build/manage-presence/temporary-user-state',
      'build/state-and-attributes/temporary-user-state',
    ],
    [
      'build/manage-presence/presence-events',
      'build/state-and-attributes/presence-events',
    ],
    [
      'build/manage-metadata/user-metadata',
      'build/state-and-attributes/user-metadata',
    ],
    [
      'build/manage-metadata/channel-metadata',
      'build/state-and-attributes/channel-metadata',
    ],
    [
      'build/manage-metadata/metadata-events',
      'build/state-and-attributes/metadata-events',
    ],
    [
      'build/security-and-auth/token-generation',
      'build/authentication-and-connection/token-generation',
    ],
    [
      'build/security-and-auth/user-authentication',
      'build/authentication-and-connection/user-authentication',
    ],
  ] as const)(
    'redirects RTM current old page %s to %s with 301',
    async (legacyPath, canonicalPath) => {
      await expect(
        loadDocsPagePayload('zh-CN', 'realtime-media', [
          'rtm',
          ...legacyPath.split('/'),
        ]),
      ).resolves.toEqual({
        redirectUrl: `/zh-CN/realtime-media/rtm/${canonicalPath}`,
        statusCode: 301,
      });
    },
  );

  it.each([
    [
      'build/manage-connections/link-basic',
      'build/authentication-and-connection/link-basic',
    ],
    [
      'build/manage-connections/link-state',
      'build/authentication-and-connection/link-state',
    ],
    [
      'build/manage-messages/add-event-listener',
      'build/messaging/add-event-listener',
    ],
  ] as const)(
    'redirects the RTM intermediate path %s without retaining its old directory',
    async (legacyPath, canonicalPath) => {
      const redirectUrl = `/zh-CN/realtime-media/rtm/${canonicalPath}`;

      expect(redirectUrl).not.toMatch(
        /\/build\/(manage-connections|manage-messages)(\/|$)/,
      );
      await expect(
        loadDocsPagePayload('zh-CN', 'realtime-media', [
          'rtm',
          ...legacyPath.split('/'),
        ]),
      ).resolves.toEqual({ redirectUrl, statusCode: 301 });
    },
  );

  it('does not add redirects for RTM legacy category roots', () => {
    for (const legacyPath of [
      'build/setup-and-access',
      'build/manage-channels',
      'build/manage-messages',
      'build/manage-topics',
      'build/manage-presence',
      'build/manage-metadata',
      'build/security-and-auth',
    ]) {
      expect(
        resolveZhCnProductIaRedirect('zh-CN', 'realtime-media', [
          'rtm',
          ...legacyPath.split('/'),
        ]),
      ).toBeNull();
    }
  });

  it('redirects moved Reference pages to their new product paths', async () => {
    mockPagesByRequestedSlugs();

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'cloud-recording',
        'pricing-webpage-recording',
      ]),
    ).resolves.toEqual({
      redirectUrl:
        '/en/realtime-media/cloud-recording/reference/pricing-webpage-recording',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', ['whiteboard', 'overview']),
    ).resolves.toEqual({
      redirectUrl: '/en/realtime-media/whiteboard',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'whiteboard',
        'overview',
        'core-concepts',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/realtime-media/whiteboard',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'whiteboard',
        'overview',
        'pricing',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/realtime-media/whiteboard/reference/pricing',
    });

    await expect(
      loadDocsPagePayload('en', 'realtime-media', [
        'whiteboard',
        'overview',
        'whiteboard-fastboard',
      ]),
    ).resolves.toEqual({
      redirectUrl: '/en/realtime-media/whiteboard/whiteboard-fastboard',
    });
  });

  it('returns the unified zh-CN Voice Agent sidebar for device pages', async () => {
    const page = createPage();
    const unifiedAiPageTree: Root = {
      children: [
        {
          $id: 'zh-CN-root-unified-ai',
          children: [
            {
              $id: 'ai-folder',
              children: [
                {
                  $id: 'ai-legacy-coding-entry',
                  name: 'Voice agent quickstart',
                  type: 'page',
                  url: '/zh-CN/ai/choose-your-path/quickstart-coding',
                },
                {
                  $id: 'ai-legacy-device-kit-entry',
                  name: 'Deploy to IoT devices',
                  type: 'page',
                  url: '/zh-CN/ai/choose-your-path/quickstart-device-kit',
                },
                {
                  $id: 'ai-get-started-folder',
                  children: [
                    {
                      $id: 'ai-quickstart',
                      name: 'Quickstart',
                      type: 'page',
                      url: '/zh-CN/ai/get-started/quickstart',
                    },
                  ],
                  name: 'Get started',
                  type: 'folder',
                },
                {
                  $id: 'ai-build-folder',
                  children: [
                    {
                      $id: 'ai-build-architecture',
                      name: 'Voice agent app architecture',
                      type: 'page',
                      url: '/zh-CN/ai/build/architecture',
                    },
                    {
                      $id: 'ai-build-start-stop',
                      name: 'Start and stop an agent',
                      type: 'page',
                      url: '/zh-CN/ai/build/start-stop-agent',
                    },
                  ],
                  name: 'Build',
                  type: 'folder',
                },
                {
                  $id: 'ai-best-practices-folder',
                  children: [
                    {
                      $id: 'ai-best-practices-optimize-latency',
                      name: 'Optimize latency',
                      type: 'page',
                      url: '/zh-CN/ai/best-practices/optimize-latency',
                    },
                  ],
                  name: 'Best practices',
                  type: 'folder',
                },
                {
                  $id: 'ai-models-folder',
                  children: [
                    {
                      $id: 'ai-models-asr',
                      name: 'ASR',
                      type: 'page',
                      url: '/zh-CN/ai/models/asr',
                    },
                  ],
                  index: {
                    $id: 'ai-models-index',
                    name: 'Models',
                    type: 'page',
                    url: '/zh-CN/ai/models',
                  },
                  name: 'Models',
                  type: 'folder',
                },
                {
                  $id: 'ai-reference-folder',
                  children: [
                    {
                      $id: 'ai-reference-event-types',
                      name: 'Notification event types',
                      type: 'page',
                      url: '/zh-CN/ai/reference/event-types',
                    },
                    {
                      $id: 'ai-reference-ten-agent',
                      children: [
                        {
                          $id: 'ai-reference-ten-agent-create-asr-extension',
                          name: 'Contribute an ASR extension',
                          type: 'page',
                          url: '/zh-CN/ai/reference/ten-agent/create-asr-extension',
                        },
                        {
                          $id: 'ai-reference-ten-agent-create-tts-extension',
                          name: 'Contribute a TTS extension',
                          type: 'page',
                          url: '/zh-CN/ai/reference/ten-agent/create-tts-extension',
                        },
                      ],
                      name: 'Contribute an ASR/TTS extension',
                      type: 'folder',
                    },
                    {
                      $id: 'ai-reference-release-notes',
                      name: 'Release notes',
                      type: 'page',
                      url: '/zh-CN/ai/reference/release-notes',
                    },
                    {
                      $id: 'ai-reference-pricing',
                      name: 'Pricing',
                      type: 'page',
                      url: '/zh-CN/ai/reference/pricing',
                    },
                  ],
                  name: 'Reference',
                  type: 'folder',
                },
                {
                  $id: 'ai-device-kit-folder',
                  children: [
                    {
                      $id: 'device-kit-release-notes',
                      name: 'Release notes',
                      type: 'page',
                      url: '/zh-CN/ai/device-kit/reference/release-notes',
                    },
                    {
                      $id: 'device-kit-build-folder',
                      children: [
                        {
                          $id: 'device-kit-run-r1-demo',
                          name: 'Run the R1 demo',
                          type: 'page',
                          url: '/zh-CN/ai/device-kit/build/run-the-r1-demo',
                        },
                        {
                          $id: 'device-kit-device-controls',
                          name: 'Device controls',
                          type: 'page',
                          url: '/zh-CN/ai/device-kit/build/device-controls',
                        },
                      ],
                      name: 'Build',
                      type: 'folder',
                    },
                    {
                      $id: 'device-kit-reference-folder',
                      children: [
                        {
                          $id: 'device-kit-pricing',
                          name: 'Pricing',
                          type: 'page',
                          url: '/zh-CN/ai/device-kit/reference/pricing',
                        },
                      ],
                      name: 'Reference',
                      type: 'folder',
                    },
                  ],
                  index: {
                    $id: 'device-kit-index',
                    name: 'Convo AI Device Kit',
                    type: 'page',
                    url: '/zh-CN/ai/device-kit',
                  },
                  name: 'Convo AI Device Kit',
                  type: 'folder',
                },
                {
                  $id: 'ai-studio-folder',
                  children: [
                    {
                      $id: 'ai-studio-quickstart',
                      name: 'Create your first agent',
                      type: 'page',
                      url: '/zh-CN/ai/studio/quickstart',
                    },
                  ],
                  index: {
                    $id: 'ai-studio-index',
                    name: 'Overview',
                    type: 'page',
                    url: '/zh-CN/ai/studio',
                  },
                  name: 'Agent Studio',
                  type: 'folder',
                },
              ],
              index: {
                $id: 'ai-index',
                name: 'Voice Agent overview',
                type: 'page',
                url: '/zh-CN/ai',
              },
              name: 'Voice Agent',
              root: true,
              type: 'folder',
            },
          ],
          name: 'English',
          type: 'folder',
        },
      ],
      name: 'Docs',
    };
    mockedGetPage.mockReturnValue({
      ...page,
      path: 'zh-CN/ai/device-kit/start-here/quickstart.md',
      slugs: ['zh-CN', 'ai', 'device-kit', 'start-here', 'quickstart'],
      url: '/zh-CN/ai/device-kit/start-here/quickstart',
      data: {
        ...page.data,
        info: {
          fullPath:
            '/virtual/content/docs/zh-CN/ai/device-kit/start-here/quickstart.md',
          path: 'zh-CN/ai/device-kit/start-here/quickstart.md',
        },
        title: 'Quickstart',
      },
    });
    mockedGetPageTree.mockReturnValue(unifiedAiPageTree);

    const payload = await loadDocsPagePayload('zh-CN', 'ai', [
      'device-kit',
      'start-here',
      'quickstart',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(payload.sidebarHeader).toBeUndefined();
    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
      expect.arrayContaining([
        '/zh-CN/ai',
        '/zh-CN/ai/get-started/quickstart',
        '/zh-CN/api-reference/conversational-ai/server-sdk/typescript',
        '/zh-CN/ai/reference/event-types',
        '/zh-CN/ai/reference/ten-agent/create-asr-extension',
        '/zh-CN/ai/reference/ten-agent/create-tts-extension',
        '/zh-CN/ai/reference/release-notes',
        '/zh-CN/ai/reference/pricing',
        '/zh-CN/ai/device-kit/build/run-the-r1-demo',
        '/zh-CN/ai/device-kit/build/device-controls',
        '/zh-CN/ai/device-kit/reference/release-notes',
        '/zh-CN/ai/device-kit/reference/pricing',
      ]),
    );
    expect(flattenSidebarPageUrls(payload.sidebar)).not.toEqual(
      expect.arrayContaining([
        '/zh-CN/ai/conversational-ai',
        '/zh-CN/ai/device-kit',
        '/zh-CN/ai/choose-your-path/quickstart-coding',
        '/zh-CN/ai/choose-your-path/quickstart-device-kit',
        '/zh-CN/ai/device-kit/reference/enable-services',
        '/zh-CN/ai/create_asr_extension',
        '/zh-CN/ai/create_tts_extension',
        '/zh-CN/ai/reference/ten-agent/build-dependencies',
        '/zh-CN/ai/reference/ten-agent/package-and-runtime-architecture',
        '/zh-CN/ai/reference/ten-agent/debug-ten-applications',
        '/zh-CN/ai/reference/ten-agent/test-ten-extensions-and-apps',
      ]),
    );
    expect(payload.sidebar.map((node) => node.title)).toEqual([
      '概览',
      'Voice Agent in apps',
      'Agent Studio',
      'Voice Agent on dedicated devices',
    ]);

    const agentStudioSection = payload.sidebar.find(
      (node) => node.type === 'section' && node.title === 'Agent Studio',
    );

    if (!agentStudioSection || agentStudioSection.type !== 'section') {
      throw new Error('expected the Agent Studio section');
    }

    expect(flattenSidebarPageUrls([agentStudioSection])).toEqual([
      '/zh-CN/ai/studio',
      '/zh-CN/ai/studio/quickstart',
    ]);

    const softwareSection = payload.sidebar.find(
      (node) => node.type === 'section' && node.title === 'Voice Agent in apps',
    );

    if (!softwareSection || softwareSection.type !== 'section') {
      throw new Error('expected the apps section');
    }

    expect(softwareSection.children.slice(0, 2)).toMatchObject([
      {
        type: 'page',
        url: '/zh-CN/ai/reference/release-notes',
      },
      {
        type: 'page',
        url: '/zh-CN/ai/get-started/quickstart',
      },
    ]);
    expect(
      softwareSection.children.some(
        (node) => node.type === 'section' && node.title === 'Reference',
      ),
    ).toBe(true);
    const softwareReferenceSection = softwareSection.children.find(
      (node) => node.type === 'section' && node.title === 'Reference',
    );

    if (
      !softwareReferenceSection ||
      softwareReferenceSection.type !== 'section'
    ) {
      throw new Error('expected the software reference section');
    }
    expect(
      softwareReferenceSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/reference/release-notes',
      ),
    ).toBe(false);

    const buildSection = softwareSection.children.find(
      (node) => node.type === 'section' && node.title === 'Build',
    );

    if (!buildSection || buildSection.type !== 'section') {
      throw new Error('expected the Build section');
    }

    expect(
      buildSection.children.some(
        (node) =>
          node.type === 'section' && node.title === 'Harden and optimize',
      ),
    ).toBe(true);

    const dedicatedDevicesSection = payload.sidebar.find(
      (node) =>
        node.type === 'section' &&
        node.title === 'Voice Agent on dedicated devices',
    );

    if (
      !dedicatedDevicesSection ||
      dedicatedDevicesSection.type !== 'section'
    ) {
      throw new Error('expected the dedicated devices section');
    }

    expect(dedicatedDevicesSection.children.slice(0, 2)).toMatchObject([
      {
        type: 'page',
        url: '/zh-CN/ai/device-kit/reference/release-notes',
      },
      {
        type: 'section',
        title: 'Build',
      },
    ]);
    expect(
      dedicatedDevicesSection.children.some(
        (node) => node.type === 'section' && node.title === 'Reference',
      ),
    ).toBe(true);
    const dedicatedReferenceSection = dedicatedDevicesSection.children.find(
      (node) => node.type === 'section' && node.title === 'Reference',
    );

    if (
      !dedicatedReferenceSection ||
      dedicatedReferenceSection.type !== 'section'
    ) {
      throw new Error('expected the dedicated reference section');
    }
    expect(
      dedicatedReferenceSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/device-kit/reference/enable-services',
      ),
    ).toBe(false);
    expect(
      dedicatedReferenceSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/device-kit/reference/release-notes',
      ),
    ).toBe(false);
    expect(
      dedicatedReferenceSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/device-kit/reference/pricing',
      ),
    ).toBe(true);
    expect(
      dedicatedDevicesSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/device-kit/start-here/quickstart',
      ),
    ).toBe(false);
    expect(
      dedicatedDevicesSection.children.some(
        (node) => node.type === 'section' && node.title === 'Build',
      ),
    ).toBe(true);
    expect(
      dedicatedDevicesSection.children.some(
        (node) => node.type === 'section' && node.title === 'Reference',
      ),
    ).toBe(true);
    expect(
      dedicatedDevicesSection.children.some(
        (node) =>
          node.type === 'section' &&
          node.title === 'Contribute an ASR/TTS extension',
      ),
    ).toBe(false);
    expect(
      softwareReferenceSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/reference/event-types',
      ),
    ).toBe(true);
    const tenAgentSection = softwareReferenceSection.children.find(
      (node) =>
        node.type === 'section' &&
        node.title === 'Contribute an ASR/TTS extension',
    );

    if (!tenAgentSection || tenAgentSection.type !== 'section') {
      throw new Error('expected Contribute an ASR/TTS extension section');
    }

    expect(
      tenAgentSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/reference/ten-agent/create-asr-extension',
      ),
    ).toBe(true);
    expect(
      tenAgentSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/reference/ten-agent/create-tts-extension',
      ),
    ).toBe(true);
    expect(
      tenAgentSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/reference/ten-agent/build-dependencies',
      ),
    ).toBe(false);
    expect(
      tenAgentSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url ===
            '/zh-CN/ai/reference/ten-agent/package-and-runtime-architecture',
      ),
    ).toBe(false);
    expect(
      tenAgentSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/reference/ten-agent/debug-ten-applications',
      ),
    ).toBe(false);
    expect(
      tenAgentSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url ===
            '/zh-CN/ai/reference/ten-agent/test-ten-extensions-and-apps',
      ),
    ).toBe(false);
    expect(
      softwareSection.children.some(
        (node) => node.type === 'section' && node.title === 'Models',
      ),
    ).toBe(true);
    expect(
      softwareSection.children.some(
        (node) =>
          node.type === 'page' &&
          node.url === '/zh-CN/ai/get-started/quickstart',
      ),
    ).toBe(true);
    expect(payload.sidebar[0]).toEqual(
      expect.objectContaining({
        title: '概览',
        type: 'page',
        url: '/zh-CN/ai',
      }),
    );
  });

  it('returns the Platform sidebar for unversioned Device Kit pages', async () => {
    const page = createPage();
    const item = (url: string) => ({ type: 'page' as const, name: url, url });
    const tree: Root = {
      name: 'Docs',
      children: [
        {
          type: 'folder',
          name: 'AI',
          index: item('/en/ai'),
          children: [
            item('/en/ai/get-started/start-stop-agent'),
            {
              type: 'folder',
              name: 'Convo AI Device Kit',
              index: item('/en/ai/device-kit'),
              children: [item('/en/ai/device-kit/build/device-controls')],
            },
            {
              type: 'folder',
              name: 'Voice Agent API (v2 Engine)',
              index: item('/en/ai/v2'),
              children: [item('/en/ai/v2/get-started/quickstart')],
            },
          ],
        },
      ],
    };
    mockedGetPage.mockReturnValue({
      ...page,
      path: 'en/ai/device-kit/build/device-controls.md',
      slugs: ['en', 'ai', 'device-kit', 'build', 'device-controls'],
      url: '/en/ai/device-kit/build/device-controls',
    });
    mockedGetPageTree.mockReturnValue(tree);

    const payload = await loadDocsPagePayload('en', 'ai', [
      'device-kit',
      'build',
      'device-controls',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    const urls = flattenSidebarPageUrls(payload.sidebar);
    expect(urls).toEqual(
      expect.arrayContaining([
        '/en/ai',
        '/en/ai/get-started/start-stop-agent',
        '/en/ai/device-kit/build/device-controls',
      ]),
    );
    expect(urls.filter((url) => url.startsWith('/en/ai/v2'))).toEqual([]);
  });

  it('returns a scoped Recipes sidebar with a Back to Reference header', async () => {
    const page = createPage();
    const recipesPageTree: Root = {
      ...apiReferencePageTree,
      children: apiReferencePageTree.children.map((localeNode) =>
        localeNode.type === 'folder' && localeNode.$id === 'en-root'
          ? {
              ...localeNode,
              children: localeNode.children.map((tabNode) =>
                tabNode.type === 'folder' &&
                tabNode.$id === 'api-reference-folder'
                  ? {
                      ...tabNode,
                      children: tabNode.children.map((node) =>
                        node.$id === 'api-reference-recipes-folder' &&
                        node.type === 'folder'
                          ? {
                              ...node,
                              children: node.children.map((child) => {
                                if (
                                  child.$id ===
                                    'api-reference-recipes-quickstarts-separator' &&
                                  child.type === 'separator'
                                ) {
                                  return {
                                    ...child,
                                    name: 'Content Quickstarts',
                                  };
                                }

                                if (
                                  child.$id ===
                                    'api-reference-recipes-integration-separator' &&
                                  child.type === 'separator'
                                ) {
                                  return {
                                    ...child,
                                    name: 'Content Integration Patterns',
                                  };
                                }

                                if (
                                  child.$id ===
                                    'api-reference-recipes-use-cases-separator' &&
                                  child.type === 'separator'
                                ) {
                                  return {
                                    ...child,
                                    name: 'Content Use Cases',
                                  };
                                }

                                return child;
                              }),
                            }
                          : node,
                      ),
                    }
                  : tabNode,
              ),
            }
          : localeNode,
      ),
    };
    mockedGetPage.mockReturnValue({
      ...page,
      path: 'en/api-reference/recipes/index.md',
      slugs: ['en', 'api-reference', 'recipes', 'index'],
      url: '/en/api-reference/recipes',
      data: {
        ...page.data,
        info: {
          fullPath: '/virtual/content/docs/en/api-reference/recipes/index.md',
          path: 'en/api-reference/recipes/index.md',
        },
        hideToc: true,
        title: 'Recipes',
      },
    });
    mockedGetPageTree.mockReturnValue(recipesPageTree);
    mockedGetNodeMeta.mockImplementation((node) =>
      node.$id === 'api-reference-recipes-folder'
        ? ({
            data: {
              navScope: {},
              title: 'Recipes',
            },
          } as unknown as ReturnType<typeof source.getNodeMeta>)
        : undefined,
    );

    const payload = await loadDocsPagePayload('en', 'api-reference', [
      'recipes',
    ]);

    if (!payload || 'redirectUrl' in payload) {
      throw new Error('expected a docs page payload');
    }

    expect(payload.sidebarHeader).toEqual({
      backHref: '/en/api-reference',
      backLabel: 'API Reference',
      title: 'Recipes',
    });
    expect(payload.layoutMode).toBe('docs');
    expect(payload.hideToc).toBe(true);
    expect(flattenSidebarPageUrls(payload.sidebar)).toEqual(
      expect.arrayContaining([
        '/en/api-reference/recipes',
        '/en/api-reference/recipes/python-quickstart',
        '/en/api-reference/recipes/golang-quickstart',
        '/en/api-reference/recipes/nextjs-quickstart',
        '/en/api-reference/recipes/custom-llm',
        '/en/api-reference/recipes/custom-modalities',
        '/en/api-reference/recipes/wellness-coach',
        '/en/api-reference/recipes/thymia-biomarkers',
      ]),
    );
    expect(flattenSidebarPageUrls(payload.sidebar)).not.toEqual(
      expect.arrayContaining([
        '/en/api-reference/voice-ai-recipes',
        '/en/api-reference/api-ref/conversational-ai/v2',
      ]),
    );
    expect(payload.sidebar).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: 'Content Quickstarts',
          type: 'section',
        }),
        expect.objectContaining({
          title: 'Content Integration Patterns',
          type: 'section',
        }),
        expect.objectContaining({
          title: 'Content Use Cases',
          type: 'section',
        }),
      ]),
    );
    expect(payload.sidebar).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: 'Quickstarts',
          type: 'section',
        }),
      ]),
    );
  });
});

function flattenSidebarPageUrls(
  nodes: Exclude<
    Awaited<ReturnType<typeof loadDocsPagePayload>>,
    null | { redirectUrl: string }
  >['sidebar'],
): string[] {
  return nodes.flatMap((node) =>
    node.type === 'page'
      ? [node.url]
      : [
          ...(node.url ? [node.url] : []),
          ...flattenSidebarPageUrls(node.children),
        ],
  );
}

function getSidebarSection(
  payload: Exclude<
    Awaited<ReturnType<typeof loadDocsPagePayload>>,
    null | { redirectUrl: string }
  >,
  title: string,
) {
  const section = payload.sidebar.find(
    (node) => node.type === 'section' && node.title === title,
  );

  if (section?.type !== 'section') {
    throw new Error(`expected a ${title} sidebar section`);
  }

  return section;
}

async function loadRealtimeMediaProductPayload(
  productSlug: string,
  title: string,
  slugSegments: string[] = [],
) {
  const page = createPage();
  const contentSegments = [
    'en',
    'realtime-media',
    productSlug,
    ...slugSegments,
  ];
  const contentPath = contentSegments.join('/');
  const sourcePath = slugSegments.length
    ? `${contentPath}.mdx`
    : `${contentPath}/index.mdx`;
  const productPage = {
    ...page,
    data: {
      ...page.data,
      info: {
        fullPath: `/virtual/content/docs/${sourcePath}`,
        path: sourcePath,
      },
      title,
    },
    path: sourcePath,
    slugs: slugSegments.length
      ? contentSegments
      : [...contentSegments, 'index'],
    url: `/${contentPath}`,
  };

  mockedGetPage.mockReturnValue(productPage);
  mockedGetPages.mockReturnValue([productPage]);
  mockedGetPageTree.mockReturnValue(
    createRealtimeMediaApiReferenceJumpPageTree(),
  );
  mockedGetNodeMeta.mockImplementation((node) =>
    node.$id === `realtime-media-${productSlug}-folder`
      ? ({
          data: {
            navScope: {},
            title,
          },
        } as unknown as ReturnType<typeof source.getNodeMeta>)
      : undefined,
  );

  return unwrapPayload(
    await loadDocsPagePayload('en', 'realtime-media', [
      productSlug,
      ...slugSegments,
    ]),
  );
}

function findSidebarPage(
  nodes: Exclude<
    Awaited<ReturnType<typeof loadDocsPagePayload>>,
    null | { redirectUrl: string }
  >['sidebar'],
  url: string,
):
  | Exclude<
      Awaited<ReturnType<typeof loadDocsPagePayload>>,
      null | { redirectUrl: string }
    >['sidebar'][number]
  | undefined {
  for (const node of nodes) {
    if (node.type === 'page' && node.url === url) {
      return node;
    }

    if (node.type === 'section') {
      const nested = findSidebarPage(node.children, url);
      if (nested) {
        return nested;
      }
    }
  }

  return undefined;
}

function flattenSidebarSections(
  nodes: Exclude<
    Awaited<ReturnType<typeof loadDocsPagePayload>>,
    null | { redirectUrl: string }
  >['sidebar'],
): Extract<
  Exclude<
    Awaited<ReturnType<typeof loadDocsPagePayload>>,
    null | { redirectUrl: string }
  >['sidebar'][number],
  { type: 'section' }
>[] {
  return nodes.flatMap((node) =>
    node.type === 'section'
      ? [node, ...flattenSidebarSections(node.children)]
      : [],
  );
}

function unwrapPayload(
  payload: Awaited<ReturnType<typeof loadDocsPagePayload>>,
): Exclude<
  Awaited<ReturnType<typeof loadDocsPagePayload>>,
  null | { redirectUrl: string }
> {
  if (!payload || 'redirectUrl' in payload) {
    throw new Error('expected a docs page payload');
  }

  return payload;
}

describe('normalizeZhCnEmbeddedApiSidebar', () => {
  const page = (id: string, url: string): DocsSidebarNode => ({
    id,
    title: id,
    type: 'page',
    url,
  });

  const collectPageUrls = (nodes: DocsSidebarNode[]): string[] =>
    nodes.flatMap((node) => [
      ...(node.type === 'page' ? [node.url] : []),
      ...(node.type === 'section' ? collectPageUrls(node.children) : []),
    ]);

  it('flattens only the redundant RTM RESTful API section', () => {
    const result = normalizeZhCnEmbeddedApiSidebar(
      [
        {
          children: [
            page('publish', '/zh-CN/api-reference/api-ref/signaling/publish'),
            page('receive', '/zh-CN/api-reference/api-ref/signaling/receive'),
          ],
          id: 'restful-api',
          title: 'RESTful API',
          type: 'section',
        },
      ],
      '/zh-CN/api-reference/api-ref/signaling/publish',
    );

    expect(result.map((node) => node.id)).toEqual(['publish', 'receive']);
  });

  it.each([
    [
      '/zh-CN/api-reference/api-ref/rtmp-gateway',
      '/zh-CN/api-reference/api-ref/rtmp-gateway/restful',
      '/zh-CN/api-reference/api-ref/rtmp-gateway/create-reset-template',
    ],
    [
      '/zh-CN/api-reference/api-ref/whiteboard/restful',
      '/zh-CN/api-reference/api-ref/whiteboard/restful',
      '/zh-CN/api-reference/api-ref/whiteboard/restful/generate-sdk-token',
    ],
  ])(
    'removes the %s landing page while retaining endpoint pages',
    (entryUrl, landingUrl, endpointUrl) => {
      const result = normalizeZhCnEmbeddedApiSidebar(
        [
          {
            children: [
              page('landing', landingUrl),
              page('endpoint', endpointUrl),
            ],
            id: 'api-section',
            title: 'RESTful API',
            type: 'section',
          },
        ],
        entryUrl,
      );

      const urls = collectPageUrls(result);
      expect(urls).not.toContain(landingUrl);
      expect(urls).toContain(endpointUrl);
    },
  );

  it('flattens the embedded service API group while preserving nested event groups', () => {
    const endpoint = page(
      'acquire',
      '/zh-CN/api-reference/api-ref/cloud-transcoding/acquire',
    );
    const webhook: DocsSidebarNode = {
      children: [
        page(
          'events',
          '/zh-CN/api-reference/api-ref/cloud-transcoding/ncs-events',
        ),
      ],
      id: 'webhook',
      title: 'Webhook 回调事件',
      type: 'section',
    };
    const nodes: DocsSidebarNode[] = [
      {
        children: [endpoint, webhook],
        id: 'service-api',
        title: '服务端 API',
        type: 'section',
      },
    ];
    const result = normalizeZhCnEmbeddedApiSidebar(
      nodes,
      '/zh-CN/api-reference/api-ref/cloud-transcoding',
    );

    expect(result).toEqual([endpoint, webhook]);
    expect(collectPageUrls(result)).toEqual(collectPageUrls(nodes));
  });

  it('does not normalize unrelated embedded API sidebars', () => {
    const landing = page(
      'landing',
      '/zh-CN/api-reference/api-ref/cloud-recording',
    );
    const result = normalizeZhCnEmbeddedApiSidebar(
      [landing],
      '/zh-CN/api-reference/api-ref/cloud-recording',
    );

    expect(result).toEqual([landing]);
  });
});
