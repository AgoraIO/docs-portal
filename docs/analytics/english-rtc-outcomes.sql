-- PostHog SQL. Replace the example path and rollout date for each page.
-- Use one project time zone. Exclude the rollout day and incomplete days.
WITH toDate('2027-01-08') AS rollout,
views AS (
    SELECT
        if(toDate(timestamp) < rollout, 'before', 'after') AS period,
        properties.canonical_path AS page,
        properties.platform AS platform_key,
        properties.doc_view_id AS view_key,
        countIf(event = 'docs_feedback_prompted') > 0 AS saw_prompt,
        argMaxIf(properties.value, timestamp, event = 'docs_page_feedback') AS vote,
        argMaxIf(properties.task_result, timestamp,
            event = 'docs_feedback_form_submitted' AND properties.task_result IS NOT NULL) AS task,
        argMaxIf(ifNull(toFloat(properties.task_minutes), 0), timestamp,
            event = 'docs_feedback_form_submitted' AND properties.task_result IS NOT NULL) AS minutes_spent,
        argMaxIf(properties.example_result, timestamp,
            event = 'docs_feedback_form_submitted' AND properties.example_result IS NOT NULL) AS example
    FROM events
    WHERE event IN ('docs_feedback_prompted', 'docs_page_feedback', 'docs_feedback_form_submitted')
        AND properties.environment = 'production'
        AND properties.deployment_region = 'global'
        AND properties.locale = 'en'
        AND properties.rtc_outcome_version = 'v1'
        AND properties.doc_view_id IS NOT NULL
        AND properties.canonical_path = '/en/realtime-media/rtc/get-started-sdk/android'
        AND toDate(timestamp) BETWEEN subtractDays(rollout, 28) AND addDays(rollout, 28)
        AND toDate(timestamp) != rollout
        AND toDate(timestamp) < today()
    GROUP BY period, page, platform_key, view_key
)
SELECT
    page, platform_key, period,
    countIf(saw_prompt) AS prompts,
    countIf(vote IN ('yes', 'no')) AS votes,
    round(100.0 * countIf(vote = 'yes') / nullIf(countIf(vote IN ('yes', 'no')), 0), 1) AS helpful_pct,
    countIf(task IN ('completed', 'partial', 'blocked')) AS attempted_tasks,
    round(100.0 * countIf(task = 'completed') / nullIf(countIf(task IN ('completed', 'partial', 'blocked')), 0), 1) AS completed_pct,
    countIf(task = 'completed' AND minutes_spent > 0) AS timed_completions,
    if(countIf(task = 'completed' AND minutes_spent > 0) = 0, NULL,
       medianIf(minutes_spent, task = 'completed' AND minutes_spent > 0)) AS median_minutes,
    countIf(example IN ('worked', 'failed')) AS example_attempts,
    round(100.0 * countIf(example = 'worked') / nullIf(countIf(example IN ('worked', 'failed')), 0), 1) AS example_worked_pct
FROM views
GROUP BY page, platform_key, period
ORDER BY page, platform_key, period DESC
