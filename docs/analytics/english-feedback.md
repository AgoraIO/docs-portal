# English page feedback analytics

The English site uses the same inline Yes/No feedback interaction as the Chinese site. These events go to the global site's configured PostHog project through `VITE_POSTHOG_KEY` and `VITE_POSTHOG_HOST`. The Chinese measurement flag is not required for English feedback.

## Events and triggers

| Event | Trigger | Additional properties |
| --- | --- | --- |
| `docs_feedback_prompted` | The feedback block becomes visible in the viewport, once per mounted page. Hidden tabs and content covered by a modal do not count. | `question_id=page_helpfulness` |
| `docs_page_feedback` | The visitor selects Yes or No, or switches their vote. Collapsing or reopening the same vote does not emit another vote. | `question_id=page_helpfulness`, `value=yes\|no`, `evidence_source=self_report` |
| `docs_feedback_opened` | A vote expands the follow-up form, including reopening a draft, switching branches, or starting new feedback after submission. Collapsing does not emit this event. | `question_id=reasons`, `value=yes\|no` |
| `docs_feedback_form_submitted` | A nonempty submission of reasons, comments or eligible RTC outcomes is accepted by the PostHog SDK. | `question_id=reasons`, `feedback_id`, `value`, `response`, `comment`, `has_comment`, `feedback_destination=analytics` |
| `docs_feedback_issue_clicked` | The visitor clicks **Create a GitHub issue** after a successful submission. | `question_id=reasons`, `feedback_id`, `value`, `feedback_destination=github` |

All five events include `locale=en`, `deployment_region=global`, `canonical_path`, `feedback_scope=page`, `feedback_source=manual`, `surface=content`, and `prompt_version=inline-reasons-v2`. `canonical_path` excludes query strings and fragments. Structured page context remains available. See the RTC exception for legacy vote URL fields below. This flow does not start or reuse the Chinese journey questionnaire.

All five events also carry `environment` and `app_release`: the explicit `VITE_DOCS_ENVIRONMENT`/`VITE_DOCS_APP_RELEASE` values take precedence, with the global production build's `VITE_DEPLOY_ENVIRONMENT`/`VITE_DEPLOY_VERSION` used as fallbacks. A production submission is always marked as visitor traffic even if a local QA session marker is present.

`response` contains language-independent reason codes, so English and Chinese labels do not split reason statistics. See [the shared feedback contract](feedback-form-v1.md) for the reason enums and submission rules.

## Correlation and interpretation

- Join a GitHub follow-up click to its detailed submission using `feedback_id`. Both use the immutable submitted snapshot, even when the form is later reopened or another vote is selected.
- A click means the GitHub issue creation page was opened. It does not mean an issue was created. The destination URL, prefilled issue body, and page title are not attached to the explicit click event.
- Only detailed submissions carry the visitor's explicitly submitted comment, trimmed to 2,000 characters with line breaks preserved. Opening, voting, and GitHub click handlers do not include draft comments.
- Failed submissions keep their draft. Unchanged retries reuse the same UUID; deduplicate detailed submission transport copies by `feedback_id`. A new submission gets a new ID. A GitHub click does not submit the feedback again.
- SDK acceptance is not confirmation that an event has reached the PostHog query store. No production ingestion claim is made by component/SDK tests.
- Local development disables PostHog. The success state and GitHub follow-up therefore require a configured deployed build or a controlled test; a local failure must not be presented as successful collection.

## Inspect the events in PostHog

```sql
SELECT
  timestamp,
  event,
  properties.canonical_path AS page_path,
  properties.value AS helpfulness,
  properties.feedback_id AS feedback_id,
  properties.response AS reasons,
  properties.comment AS comment
FROM events
WHERE properties.locale = 'en'
  AND properties.deployment_region = 'global'
  AND properties.prompt_version = 'inline-reasons-v2'
  AND event IN (
    'docs_feedback_prompted',
    'docs_page_feedback',
    'docs_feedback_opened',
    'docs_feedback_form_submitted',
    'docs_feedback_issue_clicked'
  )
ORDER BY timestamp DESC
LIMIT 100
```

Component tests verify viewport exposure, voting/reopening behavior, and the GitHub link handler. SDK integration tests verify both positive and negative flows, global project configuration, locale/path metadata, reason codes, comment filtering, and the submission-to-click ID association. Chinese collection retains its existing measurement path.

## English RTC outcomes

On the global site, the existing feedback form under `/en/realtime-media/rtc` and `/en/api-reference/api-ref/rtc` (including their descendants) accepts three optional structured answers after either vote. A task or example answer alone enables submission. A vote, opening the form or copying code never submits an outcome. The GitHub link does not include these answers.

For this cohort, the prompt, vote, form-open and detailed submission carry `rtc_outcome_version=v1`, a random `doc_view_id` for the mounted page footer, and the current `platform` or `unknown`. Reopening, switching votes and retrying preserve the view ID. A fresh mount or platform pathname change gets a new ID and a clean draft. Query string and hash changes retain the current view. The vote's legacy search and hash fields are blanked at the outbound boundary in this cohort. Detailed submissions retain their separate retry-safe `feedback_id`. Only `docs_feedback_form_submitted` carries answers.

| Property | Allowed answers | Metric among respondents |
| --- | --- | --- |
| `task_result` | `completed`, `partial`, `blocked`, `not_attempted` | Completed / (completed + partial + blocked) |
| `task_minutes` | Optional whole minutes, 1–1440, completed tasks only | Median reported minutes among completed tasks with a time |
| `example_result` | `worked`, `failed`, `not_run` | Worked / (worked + failed) for the last example attempted |
| Existing `docs_page_feedback.value` | `yes`, `no` | Final Yes / all final votes |

All outcomes are voluntary self-reports from visitors who voted. They cannot establish overall task completion, actual SDK runtime success, or the effect of a revision on their own. Report real-device test results and controlled developer studies separately.

### Before and after a revision

1. Deploy instrumentation **before** the documentation change. In a preview project, confirm the four events and fields on both voting branches. Check that a changed vote retains the view ID, leaving the page clears the draft, a failed submission can retry, and a partial task omits minutes. Verify that unrelated English and Chinese pages have no new controls or fields.
2. Confirm production ingestion in the global project. Record each page's first measured day, actual publication date, canonical path, platform and `app_release`. Check the release against the publication log. A site build can include unrelated changes.
3. Run [the PostHog comparison query](english-rtc-outcomes.sql) per path, using the project time zone and the actual rollout date. Exclude known internal and automated traffic with the project's verified filters. Check for missing days or overlapping releases. Compare equal windows of up to 28 full days on either side, excluding rollout day. Shorten **both** windows if fewer days are available and label preliminary results.
4. Report denominators with percentages and the timed sample with the median. Use the latest explicit answer for each measure per view and platform. The latest task answer replaces its earlier duration as well. A repeat visit can count again. A missing row or empty denominator means no estimate. Historical votes may still be available separately, but the new answers and view IDs cannot be backfilled. New guides have no pre-release baseline.

## Behavior without feedback

[Compare RTC engagement before and after publication](english-rtc-engagement.sql) in the global PostHog SQL editor. Replace the sample path and date, filter out internal traffic, and use the same publication log and balanced observation windows as above. The extra day in the event scan allows a visit to cross midnight. Adjust the outer window to the number of complete days available on both sides. Record the earliest day with reliable data. Missing pre-release instrumentation means the baseline is unavailable.

No vote or form interaction is required. A measured view starts when the RTC article body enters the viewport after loading. Switching platform paths ends the old view even if the footer stays mounted. Use the view's first reading snapshot for attribution. Group by `doc_view_id` (one mounted page), not by user. The shared context includes `canonical_path`, `docs_platform`, `environment`, `app_release` and `rtc_engagement_version=v1`.

| Signal | Interpretation |
| --- | --- |
| `docs_rtc_reading` | Cumulative `active_ms` and maximum `depth_pct` (0, 25, 50, 75, 100). Use the **maximum**, never the sum, for each view. A jump to a section can cross several thresholds in one snapshot. Each view starts at 0%. The first depth sample waits for 750 ms of stable article height. Short pages may reach 100% without scrolling. |
| `docs_code_copied` | The existing clipboard success event carries the initiating view and time at click. Use the minimum `rtc_active_ms` among successful copies per view. Clipboard failures do not count. |
| `docs_link_clicked` | `rtc_action` distinguishes `console`, `sdk_catalog` and direct `sdk_download` links. A download click on an RTC or voice SDK card in the shared catalog is tagged separately with its selected `platform` and no originating article ID. Count recognized RTC SDK ZIP and JavaScript artifacts only. Exclude privacy manifests, directory links, package manager links and unrelated archives. The catalog’s `unreal-engine` platform maps to `unreal`. |
| `docs_search_completed` | Successful dialog requests get `rtc_query_change` of `first`, `repeat`, `reformulated` or `filter_change`. Compare consecutive normalized queries within one search dialog. No previous search text is added to events. A repeated request may be a retry and a reformulation may be typing. Exclude failures from zero-result counts. |
| `docs_platform_changed`, `docs_search_result_clicked` | The initiating view and elapsed times allow optional breakdowns by platform switch or search click. |

The foreground timer pauses on tab hide, when a dialog covers the article, when the article leaves the viewport, or after 30 seconds without scrolling, pointer presses or key presses. It restarts when the page becomes visible or the reader interacts again. `rtc_elapsed_ms` is wall-clock elapsed time since first visible content and is used for ordering. `rtc_active_ms` excludes observed pauses. Snapshots are emitted on first exposure, deeper milestones and pauses or teardown. Browser exit delivery is best effort. Depth measures viewport reach, and elapsed time includes time spent considering the page. Neither measures task completion.

For the same-page funnel, compare measured views, views with a successful copy, and views with a subsequent SDK or console click. Also report direct clicks independently because copying is optional. For a separate **cross-page** PostHog funnel, use an RTC article's `sdk_catalog` click followed by an `sdk_download` click on `/en/api-reference/sdks` in the same PostHog session within 30 minutes. Keep that session-based estimate separate from the per-view conversion. Clicks cannot establish that a download completed, a project was created or an SDK call succeeded.

In preview, inspect a visit with no feedback. Scroll past a milestone twice, hide the tab, return, copy a block and open the SDK catalog. Check for monotonic snapshots, no duplicate copy events, a stable view ID and the expected action. Confirm that opening a non-RTC article stops the measurement. Validate the query against ingested events before drawing conclusions.
