# RTC correspondence implementation verification

Date: 2026-12-01 (Asia/Shanghai). Implementation snapshot: `118052d5c` (plus documentation-only clarification of transfer costs). Base: `7f2e34398961da0d55a9abaec493933c03b1e40c`. Review target: PR #1551. This record describes implementation evidence; release acceptance is incomplete.

## Generator and automated checks

- Final `api:correspondence:check`: PASS. Re-resolved all 885 actual published current pages and 2,077 methods/callbacks; 3,520 explicitly unconfirmed candidates; zero approved relations. Revision: `06150a986b5d430b9f6ec92e520d00b2380d2b3ecb8745ed32dad3b014c7af4a`. Runtime: 96.4 seconds while full tests/types ran concurrently. The generator now deliberately revalidates publication and compiler exports on every run, with no persistent metadata cache.
- Focused feature/shared-navigation checks: **181 passed** across 12 files. Covers actual remark extraction, standalone prototype fragments, release/destroy modes, joinChannel overload identity, queryInterface, reviewed/related/unconfirmed resolution, publication changes, changed compiler evidence, nullable reading context, root-to-heading spacing, missing/duplicate anchors, stale hashes, modal accessibility hiding, CSS-hidden duplicate headings, close/reopen/retry races and incompatible revisions.
- `types:check`: PASS. `lint`: PASS with 81 existing warnings and 11 informational diagnostics.
- API source checks in CN and Global: PASS, zero new/known duplicate-heading allowances reported in either source run.
- Global-environment `test:api-quality`: 947 passed / 5 failed. Those five OpenAPI failure identities also occur on the archived main snapshot. The default earlier API regression checkpoint had 910 passed / 6 existing OpenAPI failures; the final focused run covers all subsequently added cases.
- Final full suite: 7,537 passed / 19 failed / 24 skipped. Eighteen failure identities match the earlier main baseline exactly. One additional intermittent OpenAPI assertion (`renders request schemas as an expanded inline tree with GFM descriptions`, `url` row visibility at line 2152) appeared under parallel execution. A preceding full run had exactly the 18 baseline failures. Isolated CN candidate and archived-main runs both had the same 13 regional OpenAPI failures and passed that particular assertion; isolated Global archived-main runs had the same five failures as the Global candidate entry point. The additional parallel visibility failure remains an explicit unresolved finding, not a waived baseline item.

The baseline groups are seven Node 22 redirect-script execution failures, three historical archive inventory failures, one API title inventory failure, one content placeholder regression and six OpenAPI assertions. Local tools were Node 22.16.0 and Bun 1.3.14, below the repository's declared Node/Bun versions; CI on the declared toolchain must make its own determination.

## Browser navigation

Chrome for Testing 157.0.8103.78, localhost Vite SPA development, light theme. Desktop: 1280×577 CSS px; phone: 390×844 CSS px. Evidence is local under ignored `.agent/artifacts/api-sidebar-design/`.

Actual production registry:

- C++ queryDeviceScore opens an unconfirmed result for Android/iOS with explicit, separately labeled overview links.
- Opening freezes queryDeviceScore. Scrolling to queryInterface keeps the open result fixed; closing/reopening identifies queryInterface while the URL still contains the queryDeviceScore hash.
- Scrolling to the page introduction changes the action to platform browsing. It does not guess the first API.
- The real mobile navigation Sheet preserves the background reader and opens a nested member Sheet. No whole-document horizontal overflow was observed at 390px.

Clearly labeled test-only approvals, injected into the correspondence response only:

- Desktop native link → `/api-reference/rtc/android/network#api_irtcengine_querydevicescore`, SDK v4.7.1. The target displays `public abstract int queryDeviceScore();`; the actual anchor top was 155 CSS px below the sticky header.
- Mobile native link → `/api-reference/rtc/ios/network#api_irtcengine_querydevicescore`, SDK v4.7.1. The target displays the Objective-C `queryDeviceScore` signature; both dialogs close and the target is positioned at approximately 134 CSS px.
- Member links use the same tab and preserve the exact fragment. No automatic overview/version fallback occurred.

Fixture results establish interaction behavior only. They supply no production API-owner approval. Real touch, Safari/other browsers, dark-theme acceptance and independent human reading remain pending.

## Performance and transfer evidence

| Measurement | Observed value |
| --- | ---: |
| Bundled manifest JSON | 809 bytes |
| Current lazy partition | 163,884 bytes; synthetic gzip 43,874 bytes |
| C++ network page's additional serialized reading context | 23,895 bytes; synthetic gzip 2,841 bytes |
| C++ network page's retained browser MDX metadata export | 42,515 bytes; synthetic gzip 7,061 bytes |
| Initial correspondence requests in a fresh browser | 0 |
| First member lookup in a fresh browser | 1 request, 26.9 ms localhost; 164,184 transfer bytes |
| Requests after closing/reopening | 1 total, cached in memory |
| Shared frame microbenchmark, 100 reads | median 0.8 ms; p95 3.3 ms |
| Geometry set in that microbenchmark | 204 headings and 104 API/prototype markers |
| Twenty alternating scroll events | stable body node; zero body child-list mutations; no extra correspondence request |

Synthetic gzip sizes are offline diagnostics, not measured CDN delivery. The frame microbenchmark ran in development and excludes unrelated application work; it is not a production latency SLA. The two page-local metadata representations are a real transfer cost. The implementation avoids an initial whole-correspondence fetch and bulk target-body loading, but does not claim zero page-size or build-time overhead.

## API release gates and unresolved findings

- A CN production-build checkpoint completed: 6,188 payload files, 7,481 machine-readable files and 7,245 route HTML files. Its smoke audit correctly ended **INCOMPLETE** with `Stale or wrong build receipt: head` because the implementation changed during the long build. No browser state from that run is certified for the final candidate.
- Full `all` browser audits in both regions, and a fresh sealed final production candidate, remain pending release gates. Local feature navigation above is not a replacement for those audits.
- Read-only shared-file comparison against companion checkout `2c63f2cbf` reported FAIL (81/81 entries differ). That checkout is a different ongoing branch; it was not modified. Portal maintainers must integrate and verify companion parity before release.
- API-owner semantic decisions: **pending**, zero production relations approved. Each approved edge requires current evidence, versions and fingerprints. The PR author has not supplied owner approval.
- Independent human reading/interaction acceptance and release-owner decision: **pending**. Portal maintainers own test-baseline triage and the extra intermittent visibility assertion; SDK/API owners own semantic approval. No release debt is implicitly accepted by this record.

All screenshots, raw reports, test logs and fixture response files stay in ignored `.agent/artifacts/`. No QA images or hosted screenshot links belong in the PR.


## Local UI refinement — 2026-12-02

The platform label and switch action are now one trigger. Following the legacy selector, opening shows the complete current product's SDK list with icons, stable ordering, selected check and internal scrolling; search, repeated panel headings and counts were removed. RESTful API is a separate bottom entrance. Long names remain complete. Reviewed member destinations and explicit overview labels preserve the earlier navigation contract.

The same anchored menu works on desktop and within the mobile navigation modal. Selecting a destination closes both menus; choosing the already-selected platform closes without changing the page. All 38 targeted UI/request/reading integration tests passed; TypeScript and focused Biome checks also passed. Chrome checks at 1280×900 and 390×844 confirm all 17 RTC catalog entries remain present, no menu input/header/count, bounded popup geometry, no phone document overflow and actual mobile navigation to Web. Evidence stays under ignored `.agent/artifacts/api-sidebar-design/legacy-style-*`. This UI evidence does not replace the release gates above.
