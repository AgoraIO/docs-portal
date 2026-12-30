import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  captureDocsLinkClicked,
  createDocsCodeCopyCapture,
  registerDocsPageContext,
} from '@/lib/analytics/posthog';
import { i18n } from '@/lib/i18n/i18n';
import { DocsPageFeedback } from './DocsPageFeedback';

const capture = vi.hoisted(() => vi.fn());
vi.mock('posthog-js', () => ({ default: { init: vi.fn(), capture } }));
const android = '/en/realtime-media/rtc/get-started-sdk/android';
const ios = '/en/realtime-media/rtc/get-started-sdk/ios';
const events = (name: string) =>
  capture.mock.calls.filter(([type]) => type === name).map(([, p]) => p);

beforeEach(() => {
  vi.stubEnv('VITE_DOCS_REGION', 'global');
  vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
  capture.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  window.history.replaceState({}, '', '/');
});

function openGuide(pathname: string) {
  window.history.replaceState({}, '', pathname);
  registerDocsPageContext({ locale: 'en', pathname });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 320, 300),
  );
  return render(
    <I18nextProvider i18n={i18n}>
      <main>
        <article>
          <div data-static-docs-body>Guide</div>
        </article>
        <DocsPageFeedback locale="en" />
      </main>
    </I18nextProvider>,
  );
}

it('restarts reading and feedback on platform changes without a shell remount', async () => {
  openGuide(android);
  await waitFor(() => expect(events('docs_rtc_reading')).toHaveLength(1));
  const first = events('docs_rtc_reading')[0].doc_view_id;
  const delayedCopy = createDocsCodeCopyCapture({
    locale: 'en',
    source: 'code-block',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  act(() => window.history.pushState({}, '', ios));
  await waitFor(() =>
    expect(
      events('docs_rtc_reading').some((e) => e.canonical_path === ios),
    ).toBe(true),
  );
  const second = events('docs_rtc_reading').find(
    (e) => e.canonical_path === ios,
  );
  expect(second).toMatchObject({ active_ms: 0, docs_platform: 'ios' });
  expect(second.doc_view_id).not.toBe(first);
  expect(screen.queryByRole('textbox')).toBeNull();
  act(() => window.history.replaceState({}, '', `${ios}?source=test#anchor`));
  delayedCopy();
  createDocsCodeCopyCapture({ locale: 'en', source: 'code-block' })();
  captureDocsLinkClicked({
    locale: 'en',
    source: 'article',
    href: 'https://console.agora.io/',
  });
  fireEvent.click(screen.getByRole('button', { name: 'No' }));
  await waitFor(() => expect(events('docs_page_feedback')).toHaveLength(2));
  const context = {
    doc_view_id: second.doc_view_id,
    docs_pathname: ios,
    docs_platform: 'ios',
    canonical_path: ios,
  };
  expect(events('docs_page_feedback')[1]).toMatchObject(context);
  expect(events('docs_code_copied')[0]).toMatchObject({
    doc_view_id: first,
    docs_pathname: android,
  });
  expect(events('docs_code_copied')[1]).toMatchObject({
    ...context,
    rtc_active_ms: expect.any(Number),
  });
  expect(events('docs_link_clicked')[0]).toMatchObject({
    ...context,
    rtc_elapsed_ms: expect.any(Number),
  });
});

it('does not count the iOS manifest or unrelated downloads as SDK conversions', async () => {
  openGuide(ios);
  await waitFor(() => expect(events('docs_rtc_reading')).toHaveLength(1));
  for (const name of [
    'PrivacyInfo.xcprivacy',
    'notes.zip',
    'Agora_Native_SDK_for_iOS_v4.7.1_FULL.zip?source=article',
    'agora-rtc-react.2.5.1.js',
  ]) {
    captureDocsLinkClicked({
      locale: 'en',
      source: 'article',
      href: `https://download.agora.io/sdk/release/${name}`,
    });
  }
  await waitFor(() => expect(events('docs_link_clicked')).toHaveLength(4));
  expect(events('docs_link_clicked').map((e) => e.rtc_action)).toEqual([
    undefined,
    undefined,
    'sdk_download',
    'sdk_download',
  ]);
});

it('attributes the RTC SDK catalog Unreal 4.5.1 download to the canonical platform', async () => {
  window.history.replaceState({}, '', '/en/api-reference/sdks');
  registerDocsPageContext({ locale: 'en', pathname: window.location.pathname });
  captureDocsLinkClicked({
    locale: 'en',
    source: 'article',
    rtcDownloadPlatform: 'unreal-engine',
    href: 'https://download.agora.io/sdk/release/Agora_RTC_FULL_SDK_4.5.1_Unreal.zip',
  });
  await waitFor(() =>
    expect(events('docs_link_clicked')[0]).toMatchObject({
      rtc_action: 'sdk_download',
      platform: 'unreal',
    }),
  );
});
