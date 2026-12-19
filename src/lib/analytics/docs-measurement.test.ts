import { describe, expect, it } from 'vitest';
import {
  createDocsMeasurement,
  type MeasurementEvent,
} from './docs-measurement';

describe('Chinese docs measurement', () => {
  it('attributes an old visible result to its own search while a new query is pending', () => {
    const events: MeasurementEvent[] = [];
    let sequence = 0;
    const measurement = createDocsMeasurement({
      emit: (event) => events.push(event),
      now: () => Date.parse('2026-10-19T08:00:00Z'),
      id: () => `id-${++sequence}`,
      environment: 'staging',
      appRelease: 'release-a',
      entryPath: '/zh-CN/introduction',
    });
    const first = measurement.startSearch({
      surface: 'search_dialog',
      query: 'Token',
    });
    const visible = measurement.prepareResults(first, {
      count: 1,
      unit: 'section',
    });
    measurement.presentResults(visible);
    measurement.startSearch({ surface: 'search_dialog', query: 'manualSOS' });
    measurement.selectResult(visible, {
      id: 'token-guide',
      path: '/zh-CN/introduction/token',
      rank: 1,
      kind: 'section',
      method: 'keyboard',
    });
    const selection = events.find(
      (event) => event.name === 'docs_search_result_selected',
    );
    expect(selection?.properties).toMatchObject({
      search_id: first.searchId,
      results_view_id: visible.viewId,
      query_redacted: 'Token',
      result_rank: 1,
    });
  });
});

function fixture() {
  const events: MeasurementEvent[] = [];
  let time = Date.parse('2026-10-19T08:00:00Z');
  let sequence = 0;
  const measurement = createDocsMeasurement({
    emit: (event) => events.push(event),
    now: () => time,
    id: () => `id-${++sequence}`,
    environment: 'staging',
    appRelease: 'test',
    entryPath: '/zh-CN/introduction',
  });
  return {
    measurement,
    events,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

it('distinguishes no engine matches from matches removed before display', () => {
  const { measurement, events } = fixture();
  const search = measurement.startSearch({
    surface: 'search_page',
    query: 'Token',
    filters: { platform: 'web' },
  });
  const results = measurement.prepareResults(search, {
    count: 0,
    unit: 'result',
    totalHits: 12,
    serverGroupCount: 3,
    indexRevision: 'index-a',
    requestId: 'request-a',
  });
  measurement.presentResults(results);
  expect(events.at(-1)?.properties).toMatchObject({
    result_count: 0,
    total_hits: 12,
    server_group_count: 3,
    result_outcome: 'no_visible_results',
    index_revision: 'index-a',
    filter_platform: 'web',
  });
});

it('records controlled failure details independently of empty results', () => {
  const { measurement, events } = fixture();
  const search = measurement.startSearch({
    surface: 'search_dialog',
    query: 'Token',
  });
  measurement.fail(search, 'request-a', {
    stage: 'http',
    code: 'http_error',
    status: 503,
  });
  expect(events.at(-1)?.properties).toMatchObject({
    error_stage: 'http',
    error_code: 'http_error',
    http_status: 503,
    request_id: 'request-a',
  });
  expect(
    events.some((event) => event.name === 'docs_search_results_presented'),
  ).toBe(false);
});

it.each([
  ['/realtime-media/rtc/get-started', '/zh-CN/realtime-media/rtc/get-started/'],
  ['/zh-CN/realtime-media/rtc/get-started', '/realtime-media/rtc/get-started/'],
])(
  'keeps search attribution across CN URL aliases: %s to %s',
  (selectedPath, viewedPath) => {
    const { measurement } = fixture();
    const search = measurement.startSearch({
      surface: 'search_page',
      query: 'Token',
    });
    const results = measurement.prepareResults(search, {
      count: 1,
      unit: 'document',
    });
    measurement.selectResult(results, {
      id: selectedPath,
      path: selectedPath,
      rank: 1,
      kind: 'document',
      method: 'keyboard',
    });
    const viewed = measurement.viewContent({
      path: viewedPath,
      contentType: 'mdx',
    });
    expect(viewed).toMatchObject({
      canonical_path: '/zh-CN/realtime-media/rtc/get-started',
      product: 'rtc',
      search_id: search.searchId,
      attribution_status: 'search_result',
    });
  },
);

it('records a visible snapshot once, keeps empty results separate from errors, and never retains raw secrets', () => {
  const { measurement, events } = fixture();
  const search = measurement.startSearch({
    surface: 'search_page',
    query: 'token=private person@example.test',
  });
  const results = measurement.prepareResults(search, {
    count: 0,
    unit: 'document',
  });
  measurement.presentResults(results);
  measurement.presentResults(results);
  measurement.fail(search, 'request-a');
  measurement.fail(search, 'request-a');
  expect(
    events.filter((event) => event.name === 'docs_search_results_presented'),
  ).toHaveLength(1);
  expect(
    events.filter((event) => event.name === 'docs_search_failed'),
  ).toHaveLength(1);
  expect(JSON.stringify(events)).not.toContain('person@example');
  expect(JSON.stringify(search)).not.toContain('private');
});

it('keeps feedback questions independent and increments revisions only for a changed valid answer', () => {
  const { measurement, events, advance } = fixture();
  measurement.viewContent({ path: '/zh-CN/introduction/', contentType: 'mdx' });
  measurement.feedback('resolution', 'resolved', 'content', 'manual');
  advance(1000);
  measurement.feedback('resolution', 'resolved', 'content', 'manual');
  measurement.feedback('ease', '5', 'content', 'manual');
  measurement.feedback('resolution', 'not_resolved', 'content', 'manual');
  measurement.feedback('resolution', 'resolved', 'content', 'manual');
  measurement.feedback('ease', '6', 'content', 'manual');
  const responses = events.filter(
    (event) => event.name === 'docs_feedback_submitted',
  );
  expect(
    responses.map((event) => [
      event.properties.question_id,
      event.properties.response,
      event.properties.response_revision,
    ]),
  ).toEqual([
    ['resolution', 'resolved', 1],
    ['ease', '5', 1],
    ['resolution', 'not_resolved', 2],
    ['resolution', 'resolved', 3],
  ]);
});

it('creates independent process boundaries after idle and explicit reset, but deduplicates canonical body contexts', () => {
  const { measurement, events, advance } = fixture();
  const a = measurement.viewContent({
    path: '/zh-CN/introduction/',
    platform: 'ios',
    contentType: 'mdx',
  });
  const b = measurement.viewContent({
    path: '/zh-CN/introduction?docs_from=opaque#heading',
    platform: 'ios',
    contentType: 'mdx',
  });
  expect(a.doc_view_id).toBe(b.doc_view_id);
  const c = measurement.viewContent({
    path: '/zh-CN/introduction',
    platform: 'android',
    contentType: 'mdx',
  });
  expect(c.doc_view_id).not.toBe(b.doc_view_id);
  advance(30 * 60 * 1000);
  measurement.viewContent({ path: '/zh-CN/introduction', contentType: 'mdx' });
  measurement.reset();
  measurement.viewContent({ path: '/zh-CN/introduction', contentType: 'mdx' });
  expect(
    events.filter((event) => event.name === 'docs_journey_started'),
  ).toHaveLength(3);
});

it('attributes only a selected target and does not attribute another tab from a recent query', () => {
  const { measurement } = fixture();
  const search = measurement.startSearch({
    surface: 'search_page',
    query: 'Token',
  });
  const results = measurement.prepareResults(search, {
    count: 2,
    unit: 'document',
  });
  measurement.selectResult(results, {
    id: '/zh-CN/token',
    path: '/zh-CN/token',
    rank: 1,
    kind: 'document',
    method: 'mouse_new_tab',
  });
  expect(
    measurement.viewContent({ path: '/zh-CN/token', contentType: 'mdx' })
      .attribution_status,
  ).toBe('unknown');
  const other = fixture().measurement;
  expect(
    other.viewContent({ path: '/zh-CN/token', contentType: 'mdx' }).search_id,
  ).toBe(null);
  measurement.selectResult(results, {
    id: '/zh-CN/token',
    path: '/zh-CN/token',
    rank: 1,
    kind: 'document',
    method: 'keyboard',
  });
  measurement.leaveContent();
  expect(
    measurement.viewContent({ path: '/zh-CN/token', contentType: 'mdx' })
      .search_id,
  ).toBe(search.searchId);
});

it('records a fresh attributed view when a result targets the already visible document', () => {
  const { measurement } = fixture();
  const first = measurement.viewContent({
    path: '/zh-CN/token',
    contentType: 'mdx',
  });
  const search = measurement.startSearch({
    surface: 'search_dialog',
    query: 'Token',
  });
  const results = measurement.prepareResults(search, {
    count: 1,
    unit: 'section',
  });
  measurement.selectResult(results, {
    id: '/zh-CN/token#token',
    path: '/zh-CN/token#token',
    rank: 1,
    kind: 'section',
    method: 'keyboard',
  });
  const next = measurement.viewContent({
    path: '/zh-CN/token',
    contentType: 'mdx',
  });
  expect(next.doc_view_id).not.toBe(first.doc_view_id);
  expect(next.search_id).toBe(search.searchId);
});

it('invalidates cached results on account/new-problem boundaries and idle', () => {
  const { measurement, events, advance } = fixture();
  const search = measurement.startSearch({
    surface: 'search_page',
    query: 'Token',
    filters: { type: 'openapi' },
  });
  const results = measurement.prepareResults(search, {
    count: 1,
    unit: 'document',
  });
  expect(search.properties.search_type).toBe('openapi');
  measurement.reset();
  measurement.presentResults(results);
  measurement.fail(search, 'old-request');
  expect(
    measurement.selectResult(results, {
      id: '/zh-CN/token',
      path: '/zh-CN/token',
      rank: 1,
      kind: 'document',
      method: 'mouse',
    }),
  ).toBeUndefined();
  expect(events).toHaveLength(2);
  const fresh = measurement.startSearch({
    surface: 'search_page',
    query: 'Token',
  });
  expect(fresh.journey.id).not.toBe(search.journey.id);
  advance(30 * 60 * 1000);
  expect(measurement.searchIsCurrent(fresh)).toBe(false);
});

it('resolves nested REST product context and explicit platform without assuming Web', () => {
  const { measurement } = fixture();
  expect(
    measurement.viewContent({
      path: '/zh-CN/api-reference/api-ref/cloud-transcoding/create',
      contentType: 'openapi',
    }).product,
  ).toBe('transcoding');
  expect(
    measurement.viewContent({
      path: '/zh-CN/ai/get-started/quick-start',
      contentType: 'platform-group',
      platform: 'ios',
    }).platform,
  ).toBe('ios');
  expect(
    measurement.viewContent({
      path: '/zh-CN/introduction/about',
      contentType: 'mdx',
    }).platform,
  ).toBe(null);
});

it('records a demo card activation without requiring a destination pageview', () => {
  const { measurement, events } = fixture();
  measurement.demoCardClicked({
    resourceId: 'rtm-demo.shengwang.cn',
    rank: 3,
    external: true,
  });
  expect(
    events.filter((event) => event.name === 'docs_demo_card_clicked'),
  ).toEqual([
    {
      name: 'docs_demo_card_clicked',
      properties: expect.objectContaining({
        resource_id: 'rtm-demo.shengwang.cn',
        resource_type: 'demo',
        result_rank: 3,
        target_kind: 'external',
        surface: 'demo_gallery',
      }),
    },
  ]);
});
