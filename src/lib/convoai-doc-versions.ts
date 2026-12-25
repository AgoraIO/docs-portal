import {
  CONVOAI_API_PAGES,
  CONVOAI_DEVICE_KIT_PAGES,
  CONVOAI_GUIDE_PAGES,
} from '../generated/convoai-doc-pages';

// v1: legacy Voice Agent API (v2 Engine); v2: Conversational AI Platform.
// IDs stay stable because readers' saved selections use them. The legacy docs
// live under a /v2 URL segment, named after the v2 Engine, not the version ID.
const DEFAULT_CONVOAI_VERSION = 'v2';
export const CONVOAI_GUIDE_ROOT = '/en/ai';
const GUIDE_ROOT = CONVOAI_GUIDE_ROOT;
const API_ROOT = '/en/api-reference/api-ref/conversational-ai';
const SDK_ROOT = '/en/api-reference/api-ref/server-sdk';
const LEGACY_SEGMENT = 'v2';
const SDK_LANGUAGES = ['python', 'typescript', 'go'];
// TEN Agent extension guides keep their URLs; the legacy sidebar links to them.
const TEN_EXTENSION_URLS = ['asr', 'tts'].map(
  (kind) => `${GUIDE_ROOT}/reference/ten-agent/create-${kind}-extension`,
);

function guideTopics(paths: readonly string[]) {
  const aliases: Record<string, string> = {
    'build/start-stop-agent': 'start-session-guide',
    'get-started/start-stop-agent': 'start-session-guide',
    'build/shape-the-conversation/custom-information':
      'personalize-conversations',
    'build/shape-the-conversation/personalize-conversations':
      'personalize-conversations',
    'studio/build/model-credentials': 'studio-credentials',
    'studio/build/secrets': 'studio-credentials',
    'studio/deploy/inbound': 'studio-deploy-inbound',
    'studio/deploy/deploy-inbound': 'studio-deploy-inbound',
    'studio/observe/analytics': 'studio-agent-overview',
    'studio/observe/agent-overview': 'studio-agent-overview',
    'studio/observe/call-history': 'studio-agent-analytics',
    'studio/observe/agent-analytics': 'studio-agent-analytics',
  };
  return Object.fromEntries(
    paths.map((path) => [aliases[path] ?? (path || 'overview'), path]),
  );
}

function apiTopics(paths: readonly string[], edition: string) {
  // Operation equivalence needs content/engineering review. Until then, only
  // overview/authentication/status topics map; operations use overview fallback.
  return Object.fromEntries(
    paths.map((path) => [
      !path
        ? 'overview'
        : ['authentication', 'status-codes'].includes(path)
          ? path
          : `${edition}:${path}`,
      path,
    ]),
  );
}

export const CONVOAI_DOC_VERSION_SCOPES = [
  {
    id: 'convoai-guides',
    label: 'Conversational AI',
    preferenceKey: 'convoai',
    entryUrl: `${GUIDE_ROOT}/documentation-versions`,
    entryLinks: [GUIDE_ROOT],
    defaultVersion: DEFAULT_CONVOAI_VERSION,
    noticeVersion: 'v2',
    statusMessage:
      "You're reading the legacy Voice Agent API (v2 Engine) docs.",
    versions: [
      {
        id: 'v2',
        label: 'Platform',
        description: 'Conversational AI Platform',
        excludeUnmappedFromSearch: true,
        rootUrl: GUIDE_ROOT,
        restrictToMappedPages: true,
        // Device Kit keeps its URLs under this root and shares this sidebar.
        navigationUrls: [
          ...SDK_LANGUAGES.map((language) => `${SDK_ROOT}/${language}`),
          ...CONVOAI_DEVICE_KIT_PAGES.map((path) => `${GUIDE_ROOT}/${path}`),
        ],
        // Legacy has a whole integrations page, while Platform gives MCP its own page.
        pages: {
          ...guideTopics(CONVOAI_GUIDE_PAGES.platform),
          'studio/build/integrations':
            'studio/build/customize-agent#integrations',
        },
      },
      {
        id: 'v1',
        label: 'Legacy',
        description: 'Voice Agent API (v2 Engine)',
        status: 'legacy',
        rootUrl: `${GUIDE_ROOT}/${LEGACY_SEGMENT}`,
        restrictToMappedPages: true,
        navigationUrls: [
          ...SDK_LANGUAGES.map(
            (language) => `${SDK_ROOT}/${LEGACY_SEGMENT}/${language}`,
          ),
          ...TEN_EXTENSION_URLS,
        ],
        pages: {
          ...guideTopics(CONVOAI_GUIDE_PAGES.voice),
          'studio/build/mcp-servers': 'studio/build/integrations#mcp-servers',
        },
      },
    ],
  },
  {
    id: 'convoai-api',
    label: 'Conversational AI API',
    preferenceKey: 'convoai',
    entryUrl: `${API_ROOT}/documentation-versions`,
    entryLinks: [API_ROOT],
    catalog: {
      rootUrl: '/en/api-reference',
      sectionId: 'separator-Voice Agents',
    },
    defaultVersion: DEFAULT_CONVOAI_VERSION,
    noticeVersion: 'v2',
    statusMessage:
      "You're reading the legacy Voice Agent API (v2 Engine) docs.",
    versions: [
      {
        id: 'v2',
        label: 'Platform',
        description: 'Conversational AI Platform',
        excludeUnmappedFromSearch: true,
        rootUrl: API_ROOT,
        restrictToMappedPages: true,
        pages: apiTopics(CONVOAI_API_PAGES.platform, 'platform'),
      },
      {
        id: 'v1',
        label: 'Legacy',
        description: 'Voice Agent API (v2 Engine)',
        status: 'legacy',
        rootUrl: `${API_ROOT}/${LEGACY_SEGMENT}`,
        restrictToMappedPages: true,
        pages: apiTopics(CONVOAI_API_PAGES.voice, 'voice'),
      },
    ],
  },
  {
    id: 'convoai-sdk',
    label: 'Voice Agents SDK reference',
    preferenceKey: 'convoai',
    entryUrl: `${SDK_ROOT}/documentation-versions`,
    defaultVersion: DEFAULT_CONVOAI_VERSION,
    noticeVersion: 'v2',
    statusMessage:
      "You're reading the legacy Voice Agent API (v2 Engine) SDK docs.",
    versions: [
      {
        id: 'v2',
        label: 'Platform',
        description: 'Conversational AI Platform',
        excludeUnmappedFromSearch: true,
        rootUrl: SDK_ROOT,
        restrictToMappedPages: true,
        pages: {
          overview: 'python',
          python: 'python',
          typescript: 'typescript',
          go: 'go',
        },
      },
      {
        id: 'v1',
        label: 'Legacy',
        description: 'Voice Agent API (v2 Engine)',
        status: 'legacy',
        rootUrl: `${SDK_ROOT}/${LEGACY_SEGMENT}`,
        restrictToMappedPages: true,
        pages: {
          overview: 'python',
          python: 'python',
          typescript: 'typescript',
          go: 'go',
        },
      },
    ],
  },
] as const;
