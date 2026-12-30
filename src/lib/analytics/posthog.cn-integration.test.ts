import { beforeEach, describe, expect, it, vi } from 'vitest';

const initMock = vi.fn();
const captureMock = vi.fn();
let identifiedUser: string | undefined;
const identifyMock = vi.fn((id: string) => {
  identifiedUser = id;
});
const resetMock = vi.fn(() => {
  identifiedUser = undefined;
});

vi.mock('posthog-js', () => ({
  default: {
    capture: captureMock,
    init: initMock,
    get_property: () => identifiedUser,
    get_distinct_id: () => identifiedUser ?? 'anonymous-id',
    identify: identifyMock,
    reset: resetMock,
  },
}));

describe('PostHog analytics', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    initMock.mockClear();
    captureMock.mockReset();
    identifyMock.mockClear();
    resetMock.mockClear();
    identifiedUser = undefined;
    window.history.replaceState({}, '', '/en/introduction?platform=web#start');
  });

  it.each(['yes', 'no'] as const)(
    'records %s comments and page context through the outbound filter',
    async (helpfulness) => {
      vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
      vi.stubEnv('VITE_DOCS_REGION', 'cn');
      vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'true');
      const { captureDocsFeedbackSubmission } = await import('./posthog');
      captureMock.mockReturnValueOnce({
        event: 'docs_feedback_form_submitted',
      });
      const payload = {
        id: 'b323aa10-d0e6-40e8-a48b-301071409ddc',
        helpfulness,
        reasons: [],
        pagePath: '/realtime-media/rtc?token=secret#part',
        submittedAt: '2026-10-27T06:00:00.000Z',
        details: `  示例反馈\n${'补充说明'.repeat(400)}  `,
      };
      expect(await captureDocsFeedbackSubmission(payload)).toBe(true);
      const [name, properties, options] = captureMock.mock.calls[0];
      expect(name).toBe('docs_feedback_form_submitted');
      expect(properties).toMatchObject({
        event_id: 'b323aa10-d0e6-40e8-a48b-301071409ddc',
        feedback_id: 'b323aa10-d0e6-40e8-a48b-301071409ddc',
        value: helpfulness,
        response: [],
        comment: payload.details.trim(),
        has_comment: true,
        feedback_destination: 'analytics',
        canonical_path: '/zh-CN/realtime-media/rtc',
      });
      expect(options).toMatchObject({
        uuid: 'b323aa10-d0e6-40e8-a48b-301071409ddc',
        send_instantly: true,
      });
      expect(JSON.stringify(properties)).not.toMatch(/token=secret/);
      const filtered = initMock.mock.calls[0][1].before_send({
        event: name,
        properties: {
          ...properties,
          details: 'unknown-field-not-allowed',
          $current_url: 'https://docs.example/realtime-media/rtc?token=secret',
        },
      });
      expect(filtered.properties).toMatchObject({
        feedback_id: 'b323aa10-d0e6-40e8-a48b-301071409ddc',
        response: [],
        comment: payload.details.trim(),
        has_comment: true,
        feedback_destination: 'analytics',
      });
      expect(JSON.stringify(filtered)).not.toMatch(
        /unknown-field-not-allowed|token=secret/,
      );
    },
  );

  it('does not report success when collection is disabled or the SDK drops the submission', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    vi.stubEnv('VITE_DOCS_REGION', 'cn');
    vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'false');
    const { captureDocsFeedbackSubmission } = await import('./posthog');
    const payload = {
      id: '2ab8097c-e9f7-46e2-9a82-aa143563b1cc',
      helpfulness: 'yes' as const,
      reasons: ['clear'],
      details: '',
      pagePath: '/realtime-media/rtc',
      submittedAt: '2026-10-27T06:00:00.000Z',
    };
    expect(await captureDocsFeedbackSubmission(payload)).toBe(false);
    expect(captureMock).not.toHaveBeenCalled();
    vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'true');
    expect(await captureDocsFeedbackSubmission(payload)).toBe(false);
  });

  it.each(['yes', 'no'] as const)(
    'records global %s feedback with English context and filtered comments',
    async (helpfulness) => {
      vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
      vi.stubEnv('VITE_DOCS_REGION', 'global');
      vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'false');
      const { captureDocsFeedbackSubmission } = await import('./posthog');
      captureMock.mockReturnValue({ event: 'docs_feedback_form_submitted' });
      const details = `First line\n${'More details. '.repeat(200)}`;
      const payload = {
        id: 'global-feedback-1',
        locale: 'en' as const,
        helpfulness,
        reasons: [],
        details,
        pagePath: '/en/video-calling/overview?token=secret#start',
        submittedAt: '2026-11-20T06:00:00.000Z',
      };
      expect(await captureDocsFeedbackSubmission(payload)).toBe(true);
      const [event, properties] = captureMock.mock.calls[0];
      expect(properties).toMatchObject({
        locale: 'en',
        deployment_region: 'global',
        canonical_path: '/en/video-calling/overview',
        value: helpfulness,
        comment: details.slice(0, 2000),
        response: [],
      });
      const filtered = initMock.mock.calls[0][1].before_send({
        event,
        properties: {
          ...properties,
          page_title: 'not allowed',
          $current_url:
            'https://docs.example/en/video-calling/overview?token=secret#start',
        },
      });
      expect(filtered.properties.comment).toBe(details.slice(0, 2000));
      expect(JSON.stringify(filtered)).not.toMatch(/token=secret|not allowed/);
      captureMock.mockReturnValueOnce(undefined);
      expect(await captureDocsFeedbackSubmission(payload)).toBe(false);
    },
  );

  it('keeps reason-only feedback optional and rejects empty or invalid submissions', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    vi.stubEnv('VITE_DOCS_REGION', 'cn');
    vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'true');
    const { captureDocsFeedbackSubmission } = await import('./posthog');
    captureMock.mockReturnValue({ event: 'docs_feedback_form_submitted' });
    const payload = {
      id: 'feedback-1',
      helpfulness: 'yes' as const,
      reasons: ['clear'],
      details: '   ',
      pagePath: '/realtime-media/rtc',
      submittedAt: '2026-10-27T06:00:00.000Z',
    };
    expect(await captureDocsFeedbackSubmission(payload)).toBe(true);
    expect(captureMock.mock.calls[0][1]).toMatchObject({
      response: ['clear'],
      comment: '',
      has_comment: false,
      feedback_destination: 'analytics',
    });
    expect(
      await captureDocsFeedbackSubmission({ ...payload, reasons: [] }),
    ).toBe(false);
    expect(
      await captureDocsFeedbackSubmission({
        ...payload,
        reasons: ['incorrect_or_outdated'],
        details: '有文字也不能使用另一分支的原因',
      }),
    ).toBe(false);
    expect(captureMock).toHaveBeenCalledTimes(1);
  });

  it.each(['yes', 'no'] as const)(
    'captures the complete English %s feedback funnel in the global project',
    async (value) => {
      vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
      vi.stubEnv('VITE_POSTHOG_HOST', 'https://global.posthog.test');
      vi.stubEnv('VITE_DOCS_REGION', 'global');
      vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'false');
      window.history.replaceState(
        {},
        '',
        '/en/realtime-media/video/quickstart?platform=web#start',
      );
      const {
        captureDocsFeedbackPrompted,
        captureDocsFeedbackOpened,
        captureDocsPageFeedback,
        captureDocsFeedbackSubmission,
        captureDocsFeedbackIssueClicked,
      } = await import('./posthog');
      captureMock.mockReturnValue({ event: 'accepted' });
      const reasons = [
        value === 'yes' ? 'useful_examples' : 'incorrect_or_outdated',
      ];
      captureDocsFeedbackPrompted({ locale: 'en' });
      captureDocsPageFeedback({ locale: 'en', value });
      captureDocsFeedbackOpened({ locale: 'en', value });
      expect(
        await captureDocsFeedbackSubmission({
          id: 'english-feedback-1',
          submittedAt: '2026-11-20T06:00:00.000Z',
          locale: 'en',
          helpfulness: value,
          reasons,
          details: 'Please add a complete example.',
          pagePath: window.location.pathname,
        }),
      ).toBe(true);
      captureDocsFeedbackIssueClicked({
        locale: 'en',
        value,
        feedbackId: 'english-feedback-1',
      });
      await vi.waitFor(() => expect(captureMock).toHaveBeenCalledTimes(5));
      expect(initMock).toHaveBeenCalledWith(
        'test-key',
        expect.objectContaining({ api_host: 'https://global.posthog.test' }),
      );
      expect(captureMock.mock.calls.map(([name]) => name)).toEqual([
        'docs_feedback_prompted',
        'docs_page_feedback',
        'docs_feedback_opened',
        'docs_feedback_form_submitted',
        'docs_feedback_issue_clicked',
      ]);
      const filter = initMock.mock.calls[0][1].before_send;
      for (const [event, properties] of captureMock.mock.calls) {
        const filtered = filter({ event, properties }).properties;
        expect(filtered).toMatchObject({
          locale: 'en',
          deployment_region: 'global',
          canonical_path: '/en/realtime-media/video/quickstart',
          feedback_scope: 'page',
          surface: 'content',
          prompt_version: 'inline-reasons-v2',
        });
        if (event !== 'docs_feedback_prompted')
          expect(filtered.value).toBe(value);
        if (event === 'docs_feedback_form_submitted') {
          expect(filtered).toMatchObject({
            feedback_id: 'english-feedback-1',
            response: reasons,
            comment: 'Please add a complete example.',
            feedback_destination: 'analytics',
          });
        } else {
          expect(filtered).not.toHaveProperty('comment');
          expect(JSON.stringify(properties)).not.toContain(
            'Please add a complete example.',
          );
        }
        if (event === 'docs_feedback_issue_clicked') {
          expect(filtered).toMatchObject({
            feedback_id: 'english-feedback-1',
            feedback_destination: 'github',
          });
          expect(JSON.stringify(properties)).not.toContain('issues/new');
        }
      }
    },
  );

  it('does not add English funnel events to Chinese feedback', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    vi.stubEnv('VITE_DOCS_REGION', 'cn');
    window.history.replaceState({}, '', '/zh-CN/introduction');
    const {
      captureDocsFeedbackPrompted,
      captureDocsFeedbackOpened,
      captureDocsFeedbackIssueClicked,
    } = await import('./posthog');
    captureDocsFeedbackPrompted({ locale: 'zh-CN' });
    captureDocsFeedbackOpened({ locale: 'zh-CN', value: 'yes' });
    captureDocsFeedbackIssueClicked({
      locale: 'zh-CN',
      value: 'yes',
      feedbackId: 'cn-feedback-1',
    });
    await Promise.resolve();
    expect(captureMock).not.toHaveBeenCalled();
  });

  it.each([
    ['production', '', 'production'],
    ['preview', 'staging', 'staging'],
  ])(
    'uses the global %s deployment metadata for English feedback',
    async (deployEnvironment, docsEnvironment, expectedEnvironment) => {
      vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
      vi.stubEnv('VITE_DOCS_REGION', 'global');
      vi.stubEnv('VITE_DOCS_ENVIRONMENT', docsEnvironment);
      vi.stubEnv('VITE_DOCS_APP_RELEASE', '');
      vi.stubEnv('VITE_DEPLOY_ENVIRONMENT', deployEnvironment);
      vi.stubEnv('VITE_DEPLOY_VERSION', 'release-sha');
      sessionStorage.setItem('docs-measurement-test', 'feedback-qa');
      const { captureDocsFeedbackPrompted, captureDocsFeedbackSubmission } =
        await import('./posthog');
      captureMock.mockReturnValue({ event: 'accepted' });
      try {
        captureDocsFeedbackPrompted({ locale: 'en' });
        expect(
          await captureDocsFeedbackSubmission({
            id: 'deploy-feedback',
            submittedAt: '2026-11-20T06:00:00.000Z',
            locale: 'en',
            helpfulness: 'yes',
            reasons: ['clear'],
            details: '',
            pagePath: '/en/introduction',
          }),
        ).toBe(true);
        expect(captureMock).toHaveBeenCalledTimes(2);
        for (const [, properties] of captureMock.mock.calls) {
          expect(properties).toMatchObject({
            environment: expectedEnvironment,
            app_release: 'release-sha',
          });
        }
        const properties = captureMock.mock.calls[1][1];
        expect(properties.traffic_type).toBe(
          deployEnvironment === 'production' ? 'visitor' : 'internal_test',
        );
        if (deployEnvironment === 'production')
          expect(properties).not.toHaveProperty('test_run_id');
        else expect(properties.test_run_id).toBe('feedback-qa');
      } finally {
        sessionStorage.removeItem('docs-measurement-test');
      }
    },
  );

  it('bounds feedback comments and drops comments from unrelated events', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    vi.stubEnv('VITE_DOCS_REGION', 'cn');
    vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'true');
    const { captureDocsFeedbackSubmission } = await import('./posthog');
    captureMock.mockReturnValueOnce({ event: 'docs_feedback_form_submitted' });
    const details = `第一行\n${'字'.repeat(2200)}`;
    expect(
      await captureDocsFeedbackSubmission({
        id: 'feedback-2',
        helpfulness: 'no',
        reasons: [],
        details,
        pagePath: '/realtime-media/rtc',
        submittedAt: '2026-10-27T06:00:00.000Z',
      }),
    ).toBe(true);
    expect(captureMock.mock.calls[0][1].comment).toBe(details.slice(0, 2000));
    const filter = initMock.mock.calls[0][1].before_send;
    const properties = { comment: details, page_title: 'not-allowed' };
    expect(
      filter({ event: 'docs_feedback_form_submitted', properties }).properties,
    ).toEqual({ comment: details.slice(0, 2000) });
    expect(
      filter({ event: 'docs_search_submitted', properties }).properties,
    ).toEqual({});
    expect(filter({ event: '$autocapture', properties }).properties).toEqual(
      {},
    );
  });

  it('removes sensitive queries and SDK-added properties at the CN outbound boundary', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    vi.stubEnv('VITE_DOCS_REGION', 'cn');
    vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'true');
    const { initializePostHog } = await import('./posthog');
    initializePostHog();
    await vi.waitFor(() => expect(initMock).toHaveBeenCalledTimes(1));
    const event = initMock.mock.calls[0][1].before_send({
      uuid: 'capture-1',
      event: 'docs_search_submitted',
      properties: {
        token: 'public-project-key',
        distinct_id: 'anonymous-id',
        event_id: 'search-event-1',
        journey_id: 'journey-1',
        query_redacted: 'token=customer-secret person@example.test',
        $current_url: 'https://docs.example/zh-CN/search?q=customer-secret',
        $referrer: 'https://private.example/path?token=customer-secret',
        $set_once: { email: 'person@example.test' },
        unknown_field: 'customer-secret',
      },
      $set: { email: 'person@example.test' },
    });
    expect(event.properties).toMatchObject({
      token: 'public-project-key',
      event_id: 'search-event-1',
      journey_id: 'journey-1',
      query_redacted: '[redacted]',
      $current_url: 'https://docs.example/zh-CN/search',
      $referrer: 'https://private.example',
    });
    expect(JSON.stringify(event)).not.toMatch(
      /customer-secret|person@example|unknown_field|\$set/,
    );
    const phoneEvent = initMock.mock.calls[0][1].before_send({
      event: 'docs_search_submitted',
      properties: { query_redacted: '+8613812345678', search_type: 'openapi' },
    });
    expect(phoneEvent.properties).toMatchObject({
      query_redacted: '[redacted]',
      search_type: 'openapi',
    });
  });

  it('captures docs feedback with the current route properties', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');

    const { captureDocsPageFeedback } = await import('./posthog');

    captureDocsPageFeedback({
      locale: 'en',
      value: 'yes',
    });

    await vi.waitFor(() => {
      expect(captureMock).toHaveBeenCalledTimes(1);
    });

    expect(captureMock).toHaveBeenCalledWith('docs_page_feedback', {
      docs_content_kind: 'unknown',
      docs_environment: 'development',
      docs_locale: 'en',
      docs_page_type: 'navigation-landing',
      docs_pathname: '/en/introduction',
      docs_platform: 'web',
      docs_product: 'introduction',
      docs_tab: 'introduction',
      hash: '#start',
      locale: 'en',
      pathname: '/en/introduction',
      search: '?platform=web',
      value: 'yes',
      deployment_region: 'global',
      environment: 'local',
      app_release: 'unknown',
      canonical_path: '/en/introduction',
      feedback_scope: 'page',
      feedback_source: 'manual',
      surface: 'content',
      prompt_version: 'inline-reasons-v2',
      question_id: 'page_helpfulness',
      evidence_source: 'self_report',
    });
  });

  it('never sends CN measurement facts from the global build, even with the flag enabled', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    vi.stubEnv('VITE_DOCS_REGION', 'global');
    vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'true');
    const { captureMeasurementEvent } = await import('./posthog');
    captureMeasurementEvent({ name: 'docs_journey_started', properties: {} });
    await Promise.resolve();
    expect(initMock).not.toHaveBeenCalled();
    expect(captureMock).not.toHaveBeenCalled();
  });

  it('keeps the existing English SDK event properties unchanged', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    vi.stubEnv('VITE_DOCS_REGION', 'global');
    const { initializePostHog } = await import('./posthog');
    initializePostHog();
    await vi.waitFor(() => expect(initMock).toHaveBeenCalledTimes(1));
    const pageview = {
      event: '$pageview',
      properties: {
        $current_url: 'https://docs.example/en/introduction?platform=web#start',
      },
    };
    expect(initMock.mock.calls[0][1].before_send(pageview)).toEqual({
      event: '$pageview',
      properties: { $current_url: 'https://docs.example/en/introduction' },
    });
  });

  it('keeps account identity across companies and never offers an identified account as an anonymous merge source', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    const { captureAccountFlow, getDocsAnonymousId, synchronizeDocsAccount } =
      await import('./posthog');
    expect(await getDocsAnonymousId()).toBe('anonymous-id');
    const flow = {
      flowId: 'flow-1',
      target: 'rtm' as const,
      resourceType: 'sdk' as const,
      resourceId: 'signaling',
      platform: 'web',
      version: '2.2.6',
      sourcePath: '/zh-CN/reference/sdks',
    };
    await synchronizeDocsAccount({ accountUid: 'account-a', companyId: '456' });
    expect(await getDocsAnonymousId()).toBeUndefined();
    captureAccountFlow('docs_resource_action_started', flow, {
      accountUid: 'account-a',
      companyId: '456',
    });
    await synchronizeDocsAccount({ accountUid: 'account-a', companyId: '789' });
    captureAccountFlow('docs_resource_action_started', flow, {
      accountUid: 'account-a',
      companyId: '789',
    });
    await vi.waitFor(() => expect(captureMock).toHaveBeenCalledTimes(2));
    expect(identifyMock.mock.calls).toEqual([['account-a']]);
    expect(resetMock).not.toHaveBeenCalled();
    expect(
      captureMock.mock.calls.map(([, properties]) => properties.$groups),
    ).toEqual([{ cid: '456' }, { cid: '789' }]);
    await synchronizeDocsAccount({ accountUid: 'account-b', companyId: '789' });
    expect(resetMock).toHaveBeenCalledTimes(1);
    expect(identifyMock).toHaveBeenLastCalledWith('account-b');
    await synchronizeDocsAccount(null);
    expect(await getDocsAnonymousId()).toBe('anonymous-id');
    expect(resetMock).toHaveBeenCalledTimes(2);
  });

  it('clears a previous identified user before recording a resource action with no trusted current account', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    identifiedUser = 'previous-account';
    const { captureAccountFlow, getDocsAnonymousId } = await import(
      './posthog'
    );
    captureAccountFlow(
      'docs_resource_action_started',
      { flowId: 'flow-2', target: 'rtm', resourceType: 'sdk' },
      null,
    );
    await vi.waitFor(() => expect(captureMock).toHaveBeenCalledTimes(1));
    expect(resetMock).toHaveBeenCalledTimes(1);
    expect(await getDocsAnonymousId()).toBe('anonymous-id');
  });

  it('filters SDK-added URLs, referrers, and unapproved properties from account flow events', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    const { initializePostHog } = await import('./posthog');
    initializePostHog();
    await vi.waitFor(() => expect(initMock).toHaveBeenCalledTimes(1));
    const beforeSend = initMock.mock.calls[0][1].before_send;
    const timestamp = new Date('2026-10-09T08:00:00Z');
    expect(
      beforeSend({
        uuid: 'event-1',
        event: 'docs_account_login_clicked',
        timestamp,
        properties: {
          token: 'public-project-key',
          distinct_id: 'anonymous-id',
          flow_id: 'flow-1',
          source_path: '/zh-CN/reference/sdks',
          $current_url:
            'https://docs.example/zh-CN/reference/sdks?private=secret#value',
          $referrer: 'https://private.example/',
          $set_once: { email: 'private@example.test' },
          unapproved: 'value',
        },
        $set: { email: 'private@example.test' },
        $set_once: { $initial_current_url: 'https://private.example/' },
      }),
    ).toEqual({
      uuid: 'event-1',
      event: 'docs_account_login_clicked',
      timestamp,
      properties: {
        token: 'public-project-key',
        distinct_id: 'anonymous-id',
        flow_id: 'flow-1',
        source_path: '/zh-CN/reference/sdks',
      },
    });
    expect(
      beforeSend({
        uuid: 'identify-event',
        event: '$identify',
        properties: {
          token: 'public-project-key',
          distinct_id: 'account-a',
          $anon_distinct_id: 'anonymous-id',
          $referrer: 'https://private.example/',
        },
        $set_once: { $initial_current_url: 'https://private.example/' },
      }),
    ).toEqual({
      uuid: 'identify-event',
      event: '$identify',
      timestamp: undefined,
      properties: {
        token: 'public-project-key',
        distinct_id: 'account-a',
        $anon_distinct_id: 'anonymous-id',
      },
    });
  });
});

describe('RTC outcome collection', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
    vi.stubEnv('VITE_DOCS_REGION', 'global');
    vi.stubEnv('VITE_DEPLOY_ENVIRONMENT', 'production');
    vi.stubEnv('VITE_DEPLOY_VERSION', 'revision-1');
    initMock.mockClear();
    captureMock.mockReset().mockReturnValue({ event: 'accepted' });
  });
  const input = {
    locale: 'en',
    pagePath: '/en/realtime-media/rtc/get-started-sdk/android',
    rtcViewId: 'view-1',
    id: 'reply-1',
    submittedAt: '2026-12-30T00:00:00Z',
    helpfulness: 'no',
    details: '',
    reasons: [],
  } as const;

  it('keeps explicit outcome data on the submitted event only, with platform and release context', async () => {
    window.history.replaceState({}, '', `${input.pagePath}?token=secret#test`);
    const {
      captureDocsFeedbackSubmission,
      captureDocsFeedbackOpened,
      captureDocsFeedbackPrompted,
      captureDocsPageFeedback,
    } = await import('./posthog');
    const context = { locale: 'en', rtcViewId: input.rtcViewId };
    captureDocsFeedbackPrompted(context);
    captureDocsPageFeedback({ ...context, value: 'no' });
    captureDocsFeedbackOpened({ ...context, value: 'no' });
    const outcome = {
      task_result: 'completed',
      task_minutes: 15,
      example_result: 'failed',
    } as const;
    expect(await captureDocsFeedbackSubmission({ ...input, outcome })).toBe(
      true,
    );
    expect(captureMock).toHaveBeenCalledTimes(4);
    const beforeSend = initMock.mock.calls[0][1].before_send;
    for (const [event, properties] of captureMock.mock.calls) {
      const filtered = beforeSend({
        event,
        properties: { ...properties, $current_url: window.location.href },
      });
      expect(filtered.properties).toMatchObject({
        doc_view_id: 'view-1',
        platform: 'android',
        rtc_outcome_version: 'v1',
        app_release: 'revision-1',
        canonical_path: input.pagePath,
      });
      expect(JSON.stringify(filtered)).not.toContain('secret');
      if (event === 'docs_feedback_form_submitted') {
        expect(filtered.properties).toMatchObject({
          ...outcome,
          feedback_id: 'reply-1',
          evidence_source: 'self_report',
        });
        const invalid = beforeSend({
          event,
          properties: { ...properties, task_result: 'secret-injected' },
        });
        expect(invalid.properties).not.toHaveProperty('task_result');
      } else expect(filtered.properties).not.toHaveProperty('task_result');
    }
  });

  it('rejects out-of-scope or inconsistent answers and keeps explicit non-attempts', async () => {
    const { captureDocsFeedbackSubmission: submit } = await import('./posthog');
    const outcome = { example_result: 'not_run' } as const;
    for (const pagePath of [
      '/en/realtime-media/rtcx',
      '/en/ai',
      '/zh-CN/realtime-media/rtc',
    ]) {
      expect(await submit({ ...input, pagePath, outcome })).toBe(false);
    }
    expect(
      await submit({
        ...input,
        outcome: { task_result: 'partial', task_minutes: 5 },
      }),
    ).toBe(false);
    for (const task_minutes of [-1, 0, 1.25, 1441, NaN]) {
      expect(
        await submit({
          ...input,
          outcome: { task_result: 'completed', task_minutes },
        }),
      ).toBe(false);
    }
    expect(await submit({ ...input, outcome: {} })).toBe(false);
    expect(captureMock).not.toHaveBeenCalled();
    expect(await submit({ ...input, outcome })).toBe(true);
    expect(captureMock.mock.calls[0][1].example_result).toBe('not_run');
    expect(captureMock.mock.calls[0][1]).not.toHaveProperty('task_minutes');
    vi.stubEnv('VITE_DOCS_REGION', 'cn');
    vi.stubEnv('VITE_DOCS_MEASUREMENT_ENABLED', 'true');
    expect(await submit({ ...input, outcome })).toBe(false);
  });
});
