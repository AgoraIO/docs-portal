-- PostHog SQL. Choose ONE page and its actual rollout date in the project time zone.
-- Include a reading snapshot even if there was no vote or form submission.
WITH toDate('2027-01-08') AS rollout,
visits AS (
    SELECT
        properties.doc_view_id AS view_key,
        minIf(timestamp, event = 'docs_rtc_reading') AS first_seen,
        argMinIf(properties.docs_platform, timestamp, event = 'docs_rtc_reading') AS platform_key,
        maxIf(toFloat(properties.depth_pct), event = 'docs_rtc_reading') AS depth,
        maxIf(toFloat(properties.active_ms), event = 'docs_rtc_reading') AS active_time,
        countIf(event = 'docs_code_copied') > 0 AS copied,
        minIf(toFloat(properties.rtc_active_ms), event = 'docs_code_copied') AS copy_time,
        countIf(event = 'docs_link_clicked' AND properties.rtc_action = 'console') > 0 AS console_click,
        countIf(event = 'docs_link_clicked' AND properties.rtc_action = 'sdk_catalog') > 0 AS catalog_click,
        countIf(event = 'docs_link_clicked' AND properties.rtc_action = 'sdk_download') > 0 AS direct_click,
        countIf(event = 'docs_link_clicked' AND properties.rtc_action IN ('console', 'sdk_catalog', 'sdk_download')) > 0 AS clicked,
        maxIf(toFloat(properties.rtc_elapsed_ms), event = 'docs_link_clicked'
            AND properties.rtc_action IN ('console', 'sdk_catalog', 'sdk_download')) AS last_action,
        minIf(toFloat(properties.rtc_elapsed_ms), event = 'docs_code_copied') AS first_copy,
        countIf(event = 'docs_search_completed' AND properties.search_status = 'success') AS searches,
        countIf(event = 'docs_search_completed' AND properties.search_status = 'success'
            AND toFloat(properties.result_count) = 0) AS empty_searches,
        countIf(event = 'docs_search_completed' AND properties.rtc_query_change = 'repeat') AS repeats,
        countIf(event = 'docs_search_completed' AND properties.rtc_query_change = 'reformulated') AS edits
    FROM events
    WHERE event IN ('docs_rtc_reading', 'docs_code_copied', 'docs_link_clicked', 'docs_search_completed')
        AND properties.deployment_region = 'global'
        AND properties.environment = 'production'
        AND properties.docs_locale = 'en'
        AND properties.rtc_engagement_version = 'v1'
        AND properties.doc_view_id IS NOT NULL
        AND properties.canonical_path = '/en/realtime-media/rtc/get-started-sdk/android'
        AND toDate(timestamp) BETWEEN subtractDays(rollout, 29) AND addDays(rollout, 29)
    GROUP BY view_key
    HAVING countIf(event = 'docs_rtc_reading') > 0
)
SELECT
    if(toDate(first_seen) < rollout, 'before', 'after') AS period,
    platform_key,
    count() AS measured_views,
    median(active_time) / 1000 AS median_active_seconds,
    countIf(depth >= 25) AS reached_25,
    countIf(depth >= 50) AS reached_50,
    countIf(depth >= 75) AS reached_75,
    countIf(depth >= 100) AS reached_100,
    countIf(copied) AS views_with_copy,
    if(countIf(copied) = 0, NULL, medianIf(copy_time, copied) / 1000) AS median_active_seconds_to_copy,
    countIf(console_click) AS views_to_console,
    countIf(catalog_click) AS views_to_sdk_catalog,
    countIf(direct_click) AS views_to_direct_download,
    countIf(copied AND clicked AND last_action > first_copy) AS views_with_copy_then_click,
    round(100.0 * countIf(copied AND clicked AND last_action > first_copy) / count(), 1) AS copy_then_click_pct,
    sum(searches) AS successful_search_responses,
    sum(empty_searches) AS zero_result_responses,
    sum(repeats) AS repeated_queries,
    sum(edits) AS reformulated_queries
FROM visits
WHERE toDate(first_seen) BETWEEN subtractDays(rollout, 28) AND addDays(rollout, 28)
    AND toDate(first_seen) != rollout
    AND toDate(first_seen) < today()
GROUP BY period, platform_key
ORDER BY platform_key, period DESC
