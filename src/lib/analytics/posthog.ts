import { PLATFORM_DATASET_KEY } from '../platforms/preference';
import { isKnownPlatform, normalizePlatformKey } from '../platforms/registry';
import { type DocsPageType, inferDocsPageType } from './docs-page-type';

export type { DocsPageType } from './docs-page-type';
export { DOCS_PAGE_TYPES } from './docs-page-type';

import type { BeforeSendFn } from 'posthog-js';
import type { AccountFlow, DocsAccount } from '@/lib/auth/contracts';
import {
  MAX_FEEDBACK_COMMENT_LENGTH,
  negativeFeedbackReasons,
  positiveFeedbackReasons,
} from '@/lib/docs-feedback';
import {
  isRtcFeedbackPage,
  type RtcOutcome,
  rtcOutcomeFields,
} from '@/lib/rtc-feedback';
import type { MeasurementEvent } from './docs-measurement';
import { measurementPath } from './measurement-path';
import { analyticsPath, filterCnMeasurementEvent } from './measurement-privacy';
import { observeRtcReading, rtcQueryChange, rtcVisit } from './rtc-engagement';

type PostHogClient = typeof import('posthog-js').default;

const POSTHOG_HOST = 'https://us.i.posthog.com';
const DOCS_JOURNEY_STORAGE_KEY = 'docs-portal:journey:v1';
const LOCATION_DETAIL_PROPERTY_NAME = /(^|_)(hash|search)$/i;
const SAFE_PROPERTY_VALUE = /^[a-z0-9][a-z0-9._:-]{0,63}$/i;
const URL_PROPERTY_NAME = /(href|referrer|url)$/i;
const SEARCH_QUERY_MAX_LENGTH = 100;
const SEARCH_SENSITIVE_QUERY_PATTERN =
  /(?:https?:\/\/|\b(?:token|secret|password|certificate|app[_ -]?id|appid|api[_ -]?key)\s*[:=]|\bpassword\s+is\s+\S+|\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b|\beyJ[a-z0-9_-]*\.[a-z0-9_-]+\.[a-z0-9_-]+\b|\b[a-f0-9]{24,}\b)/iu;
const accountFlowEvents = [
  'docs_resource_action_started',
  'docs_account_guidance_shown',
  'docs_account_guidance_dismissed',
  'docs_account_login_clicked',
] as const;
const accountFlowProperties = new Set([
  'flow_id',
  'locale',
  'resource_type',
  'resource_id',
  'source_path',
  'platform',
  'version',
  'console_target',
  'target_kind',
  'account_uid',
  'company_id',
  '$groups',
  'distinct_id',
  '$lib',
  '$lib_version',
  '$process_person_profile',
  '$is_identified',
  // Public project routing key required by the browser SDK, never an SSO token.
  'token',
  '$anon_distinct_id',
]);
const filterAccountFlowEvent: BeforeSendFn = (event) => {
  if (
    !event ||
    (event.event !== '$identify' &&
      !accountFlowEvents.some((name) => name === event.event))
  )
    return event;
  // The SDK merges URL/referrer and persisted properties after capture(). Apply
  // the account-flow allowlist at the final outbound boundary, including $set.
  return {
    uuid: event.uuid,
    event: event.event,
    timestamp: event.timestamp,
    properties: Object.fromEntries(
      Object.entries(event.properties).filter(([key]) =>
        accountFlowProperties.has(key),
      ),
    ),
  };
};

const filterOutboundEvent: BeforeSendFn = (event) => {
  const filtered = filterAccountFlowEvent(event);
  if (!filtered) return filtered;
  if (
    import.meta.env.VITE_DOCS_REGION === 'cn' ||
    filtered.event === 'docs_feedback_form_submitted'
  )
    return filterCnMeasurementEvent(filtered);
  if (!filtered.properties) return filtered;
  return {
    ...filtered,
    properties: sanitizeAnalyticsProperties(
      filtered.properties,
      filtered.event === 'docs_page_feedback' &&
        !filtered.properties.rtc_outcome_version,
    ),
  };
};

let currentDocsAccount: DocsAccount | null = null;
let posthogClientPromise: Promise<PostHogClient | null> | null = null;
let registeredPageContext: RegisteredDocsPageContext | null = null;
let capturedPageViewPathname: string | null = null;
let pendingPageViewPathname: string | null = null;

export type DocsFeedbackValue = 'yes' | 'no';

export type SearchIntent =
  | 'api-symbol'
  | 'api-task'
  | 'task'
  | 'support'
  | 'product'
  | 'unknown';

export type SearchResultGroupOrder =
  | 'api-reference,documentation'
  | 'documentation,api-reference';

type RegisteredDocsPageContext = {
  canonicalProduct?: string;
  contentId?: string;
  contentKind?: string;
  journeyStage?: string;
  locale: string;
  navSection?: string;
  navSectionTitle?: string;
  pageType?: DocsPageType;
  pathname?: string;
  platform?: string;
  tab?: string;
  title?: string;
  version?: string;
};

type StructuredEventProperties = Record<
  string,
  boolean | number | string | null | undefined
>;

type DocsJourneyRecord = {
  contentId: string;
  journeyStage: string;
  navSection: string;
  pageType: string;
  pathname: string;
  product: string;
  tab: string;
};

export function initializePostHog() {
  void getPostHogClient();
}

export function registerDocsPageContext(context: RegisteredDocsPageContext) {
  registeredPageContext = context;
  flushPendingDocsPageView(context.pathname);
}

export function queueDocsPageView({ pathname }: { pathname: string }) {
  if (capturedPageViewPathname === pathname) {
    return;
  }

  pendingPageViewPathname = pathname;
  flushPendingDocsPageView(pathname);
}

export function captureAccountFlow(
  event: (typeof accountFlowEvents)[number],
  flow: AccountFlow,
  account: DocsAccount | null,
) {
  void getPostHogClient().then((posthog) => {
    if (!posthog) return;
    applyDocsAccount(posthog, account);
    posthog.capture(event, {
      flow_id: flow.flowId,
      locale: 'zh-CN',
      resource_type: flow.resourceType,
      resource_id: flow.resourceId,
      source_path: flow.sourcePath,
      platform: flow.platform,
      version: flow.version,
      console_target: flow.target,
      target_kind: flow.target === 'home' ? 'fallback' : 'service',
      $groups: account?.companyId ? { cid: account.companyId } : {},
      ...(account
        ? {
            account_uid: account.accountUid,
            company_id: account.companyId,
          }
        : {}),
    });
  });
}

export async function getDocsAnonymousId() {
  const posthog = await getPostHogClient();
  // Never ask the callback to merge a previous identified account into another.
  return posthog && !posthog.get_property('$user_id')
    ? posthog.get_distinct_id()
    : undefined;
}

export async function synchronizeDocsAccount(account: DocsAccount | null) {
  if (
    currentDocsAccount &&
    currentDocsAccount.accountUid !== account?.accountUid &&
    typeof window !== 'undefined'
  )
    window.dispatchEvent(new Event('docs-account-changed'));
  currentDocsAccount = account;
  const posthog = await getPostHogClient();
  if (!posthog) return;
  applyDocsAccount(posthog, account);
}

function applyDocsAccount(posthog: PostHogClient, account: DocsAccount | null) {
  const previous = posthog.get_property('$user_id');
  if (previous && previous !== account?.accountUid) posthog.reset();
  if (account && previous !== account.accountUid)
    posthog.identify(account.accountUid);
}

export function captureDocsPageFeedback({
  locale,
  value,
  rtcViewId,
}: {
  rtcViewId?: string;
  locale: string;
  value: DocsFeedbackValue;
}) {
  if (typeof window === 'undefined') {
    return;
  }

  const { hash, pathname, search } = window.location;
  const legacyProperties = {
    hash,
    locale,
    pathname,
    search,
    value,
  };

  if (locale !== 'en') {
    void getPostHogClient().then((posthog) => {
      posthog?.capture('docs_page_feedback', legacyProperties);
    });
    return;
  }

  captureStructuredDocsEvent('docs_page_feedback', locale, {
    ...legacyProperties,
    ...inlineFeedbackProperties(locale, rtcViewId),
    question_id: 'page_helpfulness',
    evidence_source: 'self_report',
  });
}

export function captureDocsPageViewed({
  locale,
  pathname,
}: {
  locale?: string;
  pathname?: string;
}) {
  if (typeof window === 'undefined') {
    return;
  }

  const context = getDocsPageContext(locale, pathname);
  const pageViewProperties = getDocsPageViewProperties(context);
  const eventLocale = locale ?? context.docs_locale;

  captureStructuredDocsEvent(
    'docs_page_viewed',
    eventLocale,
    pageViewProperties,
  );

  if (eventLocale !== 'en' || context.docs_locale !== 'en') {
    removeJourneyRecord();
    return;
  }

  captureDocsJourneyStep(context, pageViewProperties);
}

export function captureDocsPageNotFound({ pathname }: { pathname: string }) {
  if (typeof window === 'undefined') {
    return;
  }

  const safePathname = stripUrlQueryAndHash(pathname);
  const locale = safePathname.split('/').filter(Boolean)[0] ?? 'unknown';
  const context = getDocsPageContext(locale, safePathname);

  captureStructuredDocsEvent('docs_page_not_found', locale, {
    ...getDocsPageViewProperties(context),
    not_found_type: 'route',
  });
}

export function captureDocsSearchOpened({
  locale,
  mode,
  searchSessionId,
  trigger,
}: {
  locale: string;
  mode: 'desktop' | 'mobile';
  searchSessionId?: string;
  trigger: 'button' | 'keyboard';
}) {
  captureStructuredDocsEvent('docs_search_opened', locale, {
    current_path: window.location.pathname,
    search_session_id: searchSessionId
      ? toSafePropertyValue(searchSessionId)
      : undefined,
    search_mode: mode,
    search_trigger: trigger,
  });
}

export function captureDocsSearchCompleted({
  apiAvailable,
  publishedSdkFirst,
  publishedSdkMatches,
  apiRetrievedCount,
  apiExactHitRetained,
  apiResultCount,
  docsResultCount,
  latencyMs,
  locale,
  platformFilter,
  productScope,
  provider,
  query,
  queryAttemptId,
  queryLength,
  searchIntent,
  searchSessionId,
  resultCount,
  status,
}: {
  apiAvailable?: boolean;
  publishedSdkFirst?: boolean;
  publishedSdkMatches?: number;
  apiRetrievedCount?: number;
  apiExactHitRetained?: boolean;
  apiResultCount?: number;
  docsResultCount?: number;
  latencyMs?: number;
  locale: string;
  platformFilter?: string | null;
  productScope?: string | null;
  provider: 'algolia' | 'local';
  query?: string;
  queryAttemptId?: string;
  queryLength: number;
  searchIntent?: SearchIntent;
  searchSessionId?: string;
  resultCount?: number;
  status: 'error' | 'success';
}) {
  const rtc = rtcInteraction(locale);
  captureStructuredDocsEvent('docs_search_completed', locale, {
    ...rtc,
    rtc_query_change:
      rtc && status === 'success'
        ? rtcQueryChange(
            rtc.canonical_path,
            searchSessionId,
            query,
            JSON.stringify([productScope, platformFilter]),
          )
        : undefined,
    api_available: apiAvailable,
    published_sdk_first: publishedSdkFirst,
    published_sdk_matches: publishedSdkMatches,
    api_retrieved_count: apiRetrievedCount,
    api_exact_hit_retained: apiExactHitRetained,
    api_result_count: apiResultCount,
    docs_result_count: docsResultCount,
    latency_ms: latencyMs,
    platform_filter: toSafePropertyValue(platformFilter),
    product_scope: toSafePropertyValue(productScope),
    ...(query ? getSafeSearchQueryProperties(query) : {}),
    query_attempt_id: queryAttemptId
      ? toSafePropertyValue(queryAttemptId)
      : undefined,
    query_length: queryLength,
    search_intent: searchIntent,
    search_session_id: searchSessionId
      ? toSafePropertyValue(searchSessionId)
      : undefined,
    result_count: resultCount,
    search_provider: provider,
    search_status: status,
  });
}

export function captureDocsSearchFinalized({
  finalizationReason,
  firstResultSource,
  firstResultType,
  locale,
  query,
  queryAttemptId,
  resultCount,
  resultsImpressed,
  searchSessionId,
}: {
  finalizationReason: 'closed' | 'result_clicked';
  firstResultSource?: string;
  firstResultType?: string;
  locale: string;
  query: string;
  queryAttemptId: string;
  resultCount: number;
  resultsImpressed: boolean;
  searchSessionId: string;
}) {
  captureStructuredDocsEvent('docs_search_query_finalized', locale, {
    finalization_reason: finalizationReason,
    first_result_source: toSafePropertyValue(firstResultSource),
    first_result_type: toSafePropertyValue(firstResultType),
    ...getSafeSearchQueryProperties(query),
    query_attempt_id: toSafePropertyValue(queryAttemptId),
    result_count: resultCount,
    results_impressed: resultsImpressed,
    search_session_id: toSafePropertyValue(searchSessionId),
  });
}

export function captureDocsSearchResultClicked({
  clickDelayMs,
  href,
  locale,
  queryAttemptId,
  queryLength,
  rank,
  resultSource,
  resultType,
  searchSessionId,
  selectedPlatform,
}: {
  clickDelayMs?: number;
  href: string;
  locale: string;
  queryAttemptId?: string;
  queryLength: number;
  rank: number;
  resultSource?: string;
  resultType?: string;
  searchSessionId?: string;
  selectedPlatform?: string;
}) {
  captureStructuredDocsEvent('docs_search_result_clicked', locale, {
    ...rtcInteraction(locale),
    click_delay_ms: clickDelayMs,
    ...getSafeLinkTarget(href),
    query_attempt_id: queryAttemptId
      ? toSafePropertyValue(queryAttemptId)
      : undefined,
    query_length: queryLength,
    result_rank: rank,
    result_source: toSafePropertyValue(resultSource),
    result_type: toSafePropertyValue(resultType),
    search_session_id: searchSessionId
      ? toSafePropertyValue(searchSessionId)
      : undefined,
    selected_platform: toSafePropertyValue(selectedPlatform),
  });
}

export function captureDocsSearchResultsImpressed({
  firstResultSource,
  firstResultType,
  hasPlatformVariants,
  locale,
  queryAttemptId,
  resultCount,
  resultGroupOrder,
  searchSessionId,
  visibleResultCount,
}: {
  firstResultSource?: string;
  firstResultType?: string;
  hasPlatformVariants: boolean;
  locale: string;
  queryAttemptId: string;
  resultCount: number;
  resultGroupOrder: SearchResultGroupOrder;
  searchSessionId: string;
  visibleResultCount: number;
}) {
  captureStructuredDocsEvent('docs_search_results_impressed', locale, {
    first_result_source: toSafePropertyValue(firstResultSource),
    first_result_type: toSafePropertyValue(firstResultType),
    has_platform_variants: hasPlatformVariants,
    query_attempt_id: toSafePropertyValue(queryAttemptId),
    result_count: resultCount,
    result_group_order: resultGroupOrder,
    search_session_id: toSafePropertyValue(searchSessionId),
    visible_result_count: visibleResultCount,
  });
}

export function captureDocsSearchLandingEngaged({
  codeCopied,
  dwellTimeMs,
  href,
  locale,
  nextPageClicked,
  queryAttemptId,
  scrollDepth,
  searchSessionId,
}: {
  codeCopied: boolean;
  dwellTimeMs: number;
  href: string;
  locale: string;
  nextPageClicked: boolean;
  queryAttemptId: string;
  scrollDepth: number;
  searchSessionId: string;
}) {
  captureStructuredDocsEvent('docs_search_landing_engaged', locale, {
    code_copied: codeCopied,
    dwell_time_ms: dwellTimeMs,
    ...getSafeLinkTarget(href),
    next_page_clicked: nextPageClicked,
    query_attempt_id: toSafePropertyValue(queryAttemptId),
    scroll_depth: Math.max(0, Math.min(1, scrollDepth)),
    search_session_id: toSafePropertyValue(searchSessionId),
  });
}

export function captureDocsCodeCopied(properties: {
  language?: string;
  locale: string;
  source: 'code-block' | 'command-block';
}) {
  createDocsCodeCopyCapture(properties)();
}

export function createDocsCodeCopyCapture({
  language,
  locale,
  source,
}: Parameters<typeof captureDocsCodeCopied>[0]) {
  const context =
    typeof window === 'undefined' ? null : getDocsPageContext(locale);
  const rtc = rtcInteraction(locale);
  const currentUrl = context
    ? new URL(context.docs_pathname, window.location.origin).href
    : undefined;

  return () => {
    if (!context) return;
    captureStructuredDocsEvent(
      'docs_code_copied',
      locale,
      {
        $current_url: currentUrl,
        $pathname: context.docs_pathname,
        code_language: toSafePropertyValue(language),
        code_source: source,
        ...rtc,
      },
      context,
    );
  };
}

export function captureDocsCodeTabChanged({
  locale,
  nextLanguage,
}: {
  locale: string;
  nextLanguage: string;
}) {
  captureStructuredDocsEvent('docs_code_tab_changed', locale, {
    next_language: toSafePropertyValue(nextLanguage),
  });
}

export function captureDocsTocClicked({
  anchor,
  depth,
  locale,
  variant,
}: {
  anchor: string;
  depth: number;
  locale: string;
  variant: 'mobile' | 'rail';
}) {
  captureStructuredDocsEvent('docs_toc_clicked', locale, {
    target_anchor: sanitizeAnchor(anchor),
    target_depth: depth,
    toc_variant: variant,
  });
}

export function captureDocsPlatformChanged({
  locale,
  platform,
  source,
}: {
  locale: string;
  platform: string;
  source: 'header' | 'inline';
}) {
  captureStructuredDocsEvent('docs_platform_changed', locale, {
    ...rtcInteraction(locale),
    next_platform: toSafePropertyValue(platform),
    platform_source: source,
  });
}

export function captureDocsLinkClicked({
  href,
  locale,
  source,
  rtcDownloadPlatform,
}: {
  rtcDownloadPlatform?: string;
  href: string;
  locale: string;
  source: 'article' | 'breadcrumb' | 'feedback' | 'navigation';
}) {
  const target = getSafeLinkTarget(href);
  const rtc = rtcInteraction(locale);
  const catalogPlatform =
    rtcDownloadPlatform === 'unreal-engine' ? 'unreal' : rtcDownloadPlatform;
  const catalogDownload =
    catalogPlatform &&
    isKnownPlatform(catalogPlatform) &&
    isRtcSdkFile(target) &&
    locale === 'en' &&
    import.meta.env.VITE_DOCS_REGION !== 'cn' &&
    window.location.pathname.replace(/\/$/, '') === '/en/api-reference/sdks';
  captureStructuredDocsEvent('docs_link_clicked', locale, {
    ...target,
    ...rtc,
    ...(catalogDownload && {
      ...feedbackDeploymentProperties(false),
      deployment_region: 'global',
      rtc_engagement_version: 'v1',
      platform: catalogPlatform,
    }),
    rtc_action: catalogDownload
      ? 'sdk_download'
      : rtc
        ? rtcLinkAction(target)
        : undefined,
    link_source: source,
  });
}

// The release directory also hosts privacy manifests and other supporting files.
function isRtcSdkFile(target: ReturnType<typeof getSafeLinkTarget>) {
  if (target.target_host !== 'download.agora.io') return false;
  const path = target.target_pathname;
  return (
    /^\/sdk\/release\/Agora_(?:Native_SDK_for_(?:Android|iOS|Mac|Windows)|Web_SDK|Unity_RTC_SDK|RTC_FULL_SDK)_[^/]+\.zip$/i.test(
      path,
    ) ||
    /^\/sdk\/release\/(?:AgoraRTC_N|agora-rtc-react)[.-][\d.]+\.js$/i.test(path)
  );
}

function rtcLinkAction(target: ReturnType<typeof getSafeLinkTarget>) {
  if (target.link_kind === 'console') return 'console';
  if (
    target.link_kind === 'docs' &&
    /^\/en\/api-reference\/sdks\/?$/.test(target.target_pathname)
  )
    return 'sdk_catalog';
  if (isRtcSdkFile(target)) return 'sdk_download';
  return undefined;
}

function rtcInteraction(locale: string) {
  if (typeof window === 'undefined' || locale !== 'en') return;
  const visit = rtcVisit(window.location.pathname);
  if (!visit || visit.startedAt === undefined) return;
  return {
    ...feedbackDeploymentProperties(false),
    deployment_region: 'global',
    canonical_path: visit.path,
    doc_view_id: visit.id,
    rtc_engagement_version: 'v1',
    rtc_active_ms: Math.round(visit.activeTime()),
    rtc_elapsed_ms: Math.max(
      0,
      Math.round(performance.now() - visit.startedAt),
    ),
  };
}

export function startRtcReading(main: HTMLElement, id: string) {
  if (!import.meta.env.VITE_POSTHOG_KEY) return;
  const path = window.location.pathname;
  const context = getDocsPageContext('en', path);
  return observeRtcReading(main, path, id, (snapshot) => {
    captureStructuredDocsEvent(
      'docs_rtc_reading',
      'en',
      {
        ...feedbackDeploymentProperties(false),
        deployment_region: 'global',
        canonical_path: path,
        doc_view_id: id,
        rtc_engagement_version: 'v1',
        $current_url: new URL(path, window.location.origin).href,
        $pathname: path,
        ...snapshot,
      },
      context,
    );
  });
}

function feedbackDeploymentProperties(isCn: boolean) {
  return {
    environment:
      import.meta.env.VITE_DOCS_ENVIRONMENT ||
      (isCn ? 'local' : import.meta.env.VITE_DEPLOY_ENVIRONMENT || 'local'),
    app_release:
      import.meta.env.VITE_DOCS_APP_RELEASE ||
      (isCn ? 'unknown' : import.meta.env.VITE_DEPLOY_VERSION || 'unknown'),
  };
}

function rtcFeedbackContext(locale: string, path: string, rtcViewId?: string) {
  if (!rtcViewId || !isRtcFeedbackPage(locale, path)) return {};
  return {
    doc_view_id: rtcViewId,
    rtc_outcome_version: 'v1',
    platform: getSafePlatformFromLocation(),
  };
}

function inlineFeedbackProperties(locale: string, rtcViewId?: string) {
  return {
    ...feedbackDeploymentProperties(false),
    ...rtcFeedbackContext(
      locale,
      typeof window === 'undefined' ? '' : window.location.pathname,
      rtcViewId,
    ),
    locale,
    deployment_region: 'global',
    canonical_path:
      typeof window === 'undefined'
        ? '/'
        : analyticsPath(window.location.pathname),
    feedback_scope: 'page',
    feedback_source: 'manual',
    surface: 'content',
    prompt_version: 'inline-reasons-v2',
  };
}

export function captureDocsFeedbackPrompted({
  locale,
  rtcViewId,
}: {
  locale: string;
  rtcViewId?: string;
}) {
  captureStructuredDocsEvent('docs_feedback_prompted', locale, {
    ...inlineFeedbackProperties(locale, rtcViewId),
    question_id: 'page_helpfulness',
  });
}

export function captureDocsFeedbackOpened({
  rtcViewId,
  locale,
  value,
}: {
  locale: string;
  value?: DocsFeedbackValue;
  rtcViewId?: string;
}) {
  captureStructuredDocsEvent('docs_feedback_opened', locale, {
    ...inlineFeedbackProperties(locale, rtcViewId),
    question_id: 'reasons',
    value,
  });
}

export function captureDocsFeedbackIssueClicked({
  kind,
  locale,
  feedbackId,
  value,
}: {
  kind?: 'issue' | 'suggestion' | 'usability';
  locale: string;
  feedbackId?: string;
  value?: DocsFeedbackValue;
}) {
  captureStructuredDocsEvent('docs_feedback_issue_clicked', locale, {
    ...inlineFeedbackProperties(locale),
    question_id: 'reasons',
    feedback_kind: kind,
    feedback_id: feedbackId,
    value,
    feedback_destination: 'github',
  });
}

function captureStructuredDocsEvent(
  event: string,
  locale: string | undefined,
  properties: StructuredEventProperties,
  originatingContext?: ReturnType<typeof getDocsPageContext>,
) {
  if (typeof window === 'undefined') {
    return;
  }

  const context =
    originatingContext ??
    getDocsPageContext(
      locale,
      typeof properties.pathname === 'string' ? properties.pathname : undefined,
    );
  const eventLocale = locale ?? context.docs_locale;

  if (eventLocale !== 'en' || context.docs_locale !== 'en') {
    return;
  }

  void getPostHogClient().then((posthog) => {
    if (!posthog) {
      return;
    }

    const payload = { ...context, ...removeUndefinedProperties(properties) };
    if (event === 'docs_rtc_reading' && document.visibilityState === 'hidden') {
      posthog.capture(event, payload, {
        send_instantly: true,
        transport: 'sendBeacon',
      });
    } else {
      posthog.capture(event, payload);
    }
  });
}

function captureDocsJourneyStep(
  context: ReturnType<typeof getDocsPageContext>,
  pageViewProperties: ReturnType<typeof getDocsPageViewProperties>,
) {
  const currentRecord = createJourneyRecord(context, pageViewProperties);
  const previousRecord = readJourneyRecord();

  if (previousRecord?.pathname === currentRecord.pathname) {
    writeJourneyRecord(currentRecord);
    return;
  }

  captureDocsEvent('docs_journey_step', {
    ...context,
    journey_entry: !previousRecord,
    journey_from_content_id: previousRecord?.contentId,
    journey_from_journey_stage: previousRecord?.journeyStage,
    journey_from_nav_section: previousRecord?.navSection,
    journey_from_page_type: previousRecord?.pageType,
    journey_from_pathname: previousRecord?.pathname,
    journey_from_product: previousRecord?.product,
    journey_from_tab: previousRecord?.tab,
    journey_to_content_id: currentRecord.contentId,
    journey_to_journey_stage: currentRecord.journeyStage,
    journey_to_nav_section: currentRecord.navSection,
    journey_to_page_type: currentRecord.pageType,
    journey_to_pathname: currentRecord.pathname,
    journey_to_product: currentRecord.product,
    journey_to_tab: currentRecord.tab,
  });

  writeJourneyRecord(currentRecord);
}

function captureDocsEvent(
  event: string,
  properties: StructuredEventProperties,
) {
  void getPostHogClient().then((posthog) => {
    if (!posthog) {
      return;
    }

    posthog.capture(
      event,
      removeUndefinedProperties(properties) as StructuredEventProperties,
    );
  });
}

function getDocsPageContext(locale?: string, pathname?: string) {
  const currentPathname =
    pathname ??
    rtcVisit(window.location.pathname)?.path ??
    registeredPageContext?.pathname ??
    window.location.pathname;
  const pageContext = getRegisteredPageContextForPath(currentPathname);
  const parts = currentPathname.split('/').filter(Boolean);
  const docsLocale = pageContext?.locale ?? parts[0] ?? locale;
  const tab = pageContext?.tab ?? parts[1] ?? 'unknown';
  const product = inferDocsProduct(parts, tab);
  const platform = pageContext?.platform ?? getSafePlatformFromLocation();

  return {
    docs_content_kind: toSafePropertyValue(pageContext?.contentKind, 'unknown'),
    docs_environment: getDocsEnvironment(),
    docs_locale: toSafePropertyValue(docsLocale, 'unknown') ?? 'unknown',
    docs_page_type: pageContext?.pageType ?? inferDocsPageType(currentPathname),
    docs_pathname: currentPathname,
    docs_platform: platform,
    docs_product: product ?? 'unknown',
    docs_tab: toSafePropertyValue(tab, 'unknown') ?? 'unknown',
  };
}

function getDocsPageViewProperties(
  context: ReturnType<typeof getDocsPageContext>,
) {
  const pageContext = getRegisteredPageContextForPath(context.docs_pathname);

  return {
    content_id: pageContext?.contentId ?? 'unknown',
    content_kind: context.docs_content_kind,
    deploy_version: toSafePropertyValue(
      import.meta.env.VITE_DEPLOY_VERSION,
      'unknown',
    ),
    environment: context.docs_environment,
    journey_stage: pageContext?.journeyStage ?? 'unknown',
    locale: context.docs_locale,
    nav_section: toSafePropertyValue(pageContext?.navSection, 'unknown'),
    nav_section_title:
      pageContext?.navSectionTitle ?? pageContext?.navSection ?? 'unknown',
    page_type: context.docs_page_type,
    pathname: context.docs_pathname,
    platform: context.docs_platform,
    product: pageContext?.canonicalProduct ?? context.docs_product,
    tab: context.docs_tab,
    title: pageContext?.title ?? 'unknown',
    version: pageContext?.version ?? 'current',
  };
}

function flushPendingDocsPageView(pathname?: string) {
  if (
    !pendingPageViewPathname ||
    pendingPageViewPathname === capturedPageViewPathname ||
    pathname !== pendingPageViewPathname ||
    !getRegisteredPageContextForPath(pendingPageViewPathname)
  ) {
    return;
  }

  const capturePathname = pendingPageViewPathname;
  pendingPageViewPathname = null;
  capturedPageViewPathname = capturePathname;
  captureDocsPageViewed({ pathname: capturePathname });
}

function getRegisteredPageContextForPath(pathname: string) {
  if (!registeredPageContext) {
    return null;
  }

  if (
    registeredPageContext.pathname &&
    registeredPageContext.pathname !== pathname
  ) {
    return null;
  }

  return registeredPageContext;
}

function getDocsEnvironment() {
  const configuredEnvironment = import.meta.env.VITE_DEPLOY_ENVIRONMENT;

  if (
    configuredEnvironment === 'preview' ||
    configuredEnvironment === 'production'
  ) {
    return configuredEnvironment;
  }

  return import.meta.env.DEV ? 'development' : 'unknown';
}

function createJourneyRecord(
  context: ReturnType<typeof getDocsPageContext>,
  pageViewProperties: ReturnType<typeof getDocsPageViewProperties>,
): DocsJourneyRecord {
  return {
    contentId: pageViewProperties.content_id,
    journeyStage: pageViewProperties.journey_stage,
    navSection: pageViewProperties.nav_section ?? 'unknown',
    pageType: context.docs_page_type,
    pathname: context.docs_pathname,
    product: pageViewProperties.product,
    tab: context.docs_tab,
  };
}

function readJourneyRecord(): DocsJourneyRecord | null {
  let value: string | null | undefined;

  try {
    value = getSessionStorage()?.getItem(DOCS_JOURNEY_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!value) {
    return null;
  }

  try {
    const record = JSON.parse(value) as Partial<DocsJourneyRecord>;

    if (
      typeof record.contentId !== 'string' ||
      typeof record.journeyStage !== 'string' ||
      typeof record.navSection !== 'string' ||
      typeof record.pageType !== 'string' ||
      typeof record.pathname !== 'string' ||
      typeof record.product !== 'string' ||
      typeof record.tab !== 'string'
    ) {
      removeJourneyRecord();
      return null;
    }

    return {
      contentId: record.contentId,
      journeyStage: record.journeyStage,
      navSection: record.navSection,
      pageType: record.pageType,
      pathname: record.pathname,
      product: record.product,
      tab: record.tab,
    };
  } catch {
    removeJourneyRecord();
    return null;
  }
}

function writeJourneyRecord(record: DocsJourneyRecord) {
  try {
    getSessionStorage()?.setItem(
      DOCS_JOURNEY_STORAGE_KEY,
      JSON.stringify(record),
    );
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

function removeJourneyRecord() {
  try {
    getSessionStorage()?.removeItem(DOCS_JOURNEY_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

function getSessionStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function inferDocsProduct(parts: string[], tab: string) {
  if (tab === 'realtime-media' || tab === 'solutions') {
    const product = parts[2];
    return !product || product === 'index' || product === 'overview'
      ? tab
      : toSafePropertyValue(product, tab);
  }

  if (tab === 'api-reference') {
    return parts[2] === 'api-ref' ? toSafePropertyValue(parts[3], tab) : tab;
  }

  return toSafePropertyValue(tab, 'unknown');
}

function getSafePlatformFromLocation() {
  const pathPlatform = normalizePlatformKey(
    window.location.pathname.split('/').filter(Boolean).at(-1) ?? '',
  );

  if (isKnownPlatform(pathPlatform)) {
    return pathPlatform;
  }

  const datasetPlatform = normalizePlatformKey(
    document.documentElement.dataset[PLATFORM_DATASET_KEY] ?? '',
  );

  if (isKnownPlatform(datasetPlatform)) {
    return datasetPlatform;
  }

  const queryPlatform = normalizePlatformKey(
    new URLSearchParams(window.location.search).get('platform') ?? '',
  );

  return isKnownPlatform(queryPlatform) ? queryPlatform : 'unknown';
}

function getSafeLinkTarget(href: string) {
  try {
    const url = new URL(href, window.location.origin);
    const isSameOrigin = url.origin === window.location.origin;

    return {
      link_kind: getLinkKind(url, isSameOrigin),
      target_host: url.host,
      target_pathname: url.pathname,
    };
  } catch {
    return {
      link_kind: 'invalid',
      target_host: 'unknown',
      target_pathname: 'unknown',
    };
  }
}

function getLinkKind(url: URL, isSameOrigin: boolean) {
  if (isSameOrigin) {
    return 'docs';
  }

  if (
    url.host === 'console.agora.io' ||
    url.host.endsWith('.console.agora.io')
  ) {
    return 'console';
  }

  if (url.host === 'github.com' || url.host.endsWith('.github.com')) {
    return 'github';
  }

  if (/\.(zip|tgz|gz|dmg|exe|apk|aar|jar)$/i.test(url.pathname)) {
    return 'download';
  }

  return 'external';
}

function sanitizeAnchor(anchor: string) {
  const value = anchor.replace(/^#/, '');
  return SAFE_PROPERTY_VALUE.test(value) ? value : 'unknown';
}

function toSafePropertyValue(
  value: string | null | undefined,
  fallback: string | null = null,
) {
  const normalized = value?.trim();
  return normalized && SAFE_PROPERTY_VALUE.test(normalized)
    ? normalized
    : fallback;
}

function getSafeSearchQueryProperties(query: string) {
  const normalized = query.trim().replace(/\s+/gu, ' ');

  if (!normalized || SEARCH_SENSITIVE_QUERY_PATTERN.test(normalized)) {
    return {
      query_hash: hashSearchQuery(normalized),
    };
  }

  return {
    query_text: normalized.slice(0, SEARCH_QUERY_MAX_LENGTH),
  };
}

function hashSearchQuery(value: string) {
  let hash = 2166136261;

  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }

  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function removeUndefinedProperties(properties: StructuredEventProperties) {
  return Object.fromEntries(
    Object.entries(properties).filter(([, value]) => value !== undefined),
  );
}

function sanitizeAnalyticsProperties(
  properties: Record<string, unknown>,
  preserveLocationDetails = false,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [
      key,
      sanitizeAnalyticsValue(key, value, preserveLocationDetails),
    ]),
  );
}

function sanitizeAnalyticsValue(
  key: string,
  value: unknown,
  preserveLocationDetails: boolean,
): unknown {
  if (
    !preserveLocationDetails &&
    typeof value === 'string' &&
    LOCATION_DETAIL_PROPERTY_NAME.test(key)
  ) {
    return '';
  }

  if (typeof value === 'string' && URL_PROPERTY_NAME.test(key)) {
    return stripUrlQueryAndHash(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      item && typeof item === 'object'
        ? sanitizeAnalyticsProperties(item as Record<string, unknown>)
        : item,
    );
  }

  if (value && typeof value === 'object') {
    return sanitizeAnalyticsProperties(value as Record<string, unknown>);
  }

  return value;
}

function stripUrlQueryAndHash(value: string) {
  const queryIndex = value.indexOf('?');
  const hashIndex = value.indexOf('#');
  const boundary = [queryIndex, hashIndex]
    .filter((index) => index >= 0)
    .reduce((minimum, index) => Math.min(minimum, index), value.length);

  return value.slice(0, boundary);
}

/** True means the SDK accepted this immutable event, not server receipt confirmation. */
export async function captureDocsFeedbackSubmission(input: {
  id: string;
  submittedAt: string;
  helpfulness: DocsFeedbackValue;
  reasons: readonly string[];
  details: string;
  pagePath: string;
  locale?: 'en' | 'zh-CN';
  rtcViewId?: string;
  outcome?: RtcOutcome;
}): Promise<boolean> {
  const isCn = import.meta.env.VITE_DOCS_REGION === 'cn';
  if (
    typeof window === 'undefined' ||
    (isCn && import.meta.env.VITE_DOCS_MEASUREMENT_ENABLED !== 'true')
  )
    return false;
  const rtc = rtcFeedbackContext(
    input.locale ?? '',
    stripUrlQueryAndHash(input.pagePath),
    input.rtcViewId,
  );
  const outcome = rtcOutcomeFields(input.outcome);
  if (input.outcome && (!outcome || !rtc.doc_view_id)) return false;
  const labels =
    input.helpfulness === 'yes'
      ? positiveFeedbackReasons
      : negativeFeedbackReasons;
  const comment = input.details.trim().slice(0, MAX_FEEDBACK_COMMENT_LENGTH);
  if (
    (!input.reasons.length && !comment && !outcome) ||
    input.reasons.some((reason) => !Object.hasOwn(labels, reason))
  )
    return false;
  const response = [...new Set(input.reasons)].sort();
  const properties: Record<string, unknown> = {
    event_id: input.id,
    feedback_id: input.id,
    occurred_at: input.submittedAt,
    schema_version: '1',
    event_source: 'browser',
    site_id: 'docs_portal',
    deployment_region: isCn ? 'cn' : 'global',
    locale: input.locale ?? (isCn ? 'zh-CN' : 'en'),
    ...feedbackDeploymentProperties(isCn),
    ...rtc,
    ...outcome,
    canonical_path: isCn
      ? measurementPath(input.pagePath)
      : stripUrlQueryAndHash(input.pagePath),
    value: input.helpfulness,
    response,
    comment,
    has_comment: Boolean(comment),
    feedback_destination: 'analytics',
    feedback_scope: 'page',
    feedback_source: 'manual',
    surface: 'content',
    question_id: 'reasons',
    prompt_version: 'inline-reasons-v2',
    evidence_source: 'self_report',
    traffic_type: 'visitor',
  };
  try {
    if (properties.environment !== 'production') {
      const testId = sessionStorage.getItem('docs-measurement-test');
      if (testId && /^[a-zA-Z0-9_-]{1,80}$/.test(testId)) {
        properties.test_run_id = testId;
        properties.traffic_type = 'internal_test';
      }
    }
  } catch {
    /* Storage can be unavailable. */
  }
  const account = currentDocsAccount;
  try {
    const posthog = await getPostHogClient();
    if (!posthog) return false;
    applyDocsAccount(posthog, account);
    return Boolean(
      posthog.capture(
        'docs_feedback_form_submitted',
        {
          ...properties,
          ...(account
            ? {
                account_uid: account.accountUid,
                company_id: account.companyId,
                $groups: { cid: account.companyId },
              }
            : {}),
        },
        {
          uuid: input.id,
          timestamp: new Date(input.submittedAt),
          send_instantly: true,
        },
      ),
    );
  } catch {
    return false;
  }
}

export function captureMeasurementEvent(event: MeasurementEvent) {
  if (
    import.meta.env.VITE_DOCS_REGION !== 'cn' ||
    import.meta.env.VITE_DOCS_MEASUREMENT_ENABLED !== 'true'
  )
    return;
  const account = currentDocsAccount;
  void getPostHogClient()
    .then((posthog) => {
      if (!posthog) return;
      applyDocsAccount(posthog, account);
      posthog.capture(
        event.name,
        {
          ...event.properties,
          ...(account
            ? { account_uid: account.accountUid, company_id: account.companyId }
            : {}),
          $groups: account?.companyId ? { cid: account.companyId } : {},
        },
        { timestamp: new Date(String(event.properties.occurred_at)) },
      );
    })
    .catch(() => {});
}

function getPostHogClient() {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }

  const key = import.meta.env.VITE_POSTHOG_KEY;

  if (!key) {
    return Promise.resolve(null);
  }

  if (!import.meta.env.PROD && import.meta.env.MODE !== 'test') {
    return Promise.resolve(null);
  }

  if (import.meta.env.MODE === 'test' && key !== 'test-key') {
    return Promise.resolve(null);
  }

  if (!posthogClientPromise) {
    posthogClientPromise = import('posthog-js')
      .then(({ default: posthog }) => {
        posthog.init(key, {
          api_host: import.meta.env.VITE_POSTHOG_HOST || POSTHOG_HOST,
          autocapture: true,
          before_send: filterOutboundEvent,
          capture_pageview: 'history_change',
          defaults: '2026-05-30',
          disable_capture_url_hashes: true,
          disable_session_recording: true,
          mask_all_element_attributes: true,
          mask_all_text: true,
          person_profiles:
            import.meta.env.VITE_DOCS_REGION === 'cn'
              ? 'identified_only'
              : 'never',
          persistence: 'localStorage+cookie',
          save_campaign_params: false,
        });

        return posthog;
      })
      .catch(() => null);
  }

  return posthogClientPromise;
}
