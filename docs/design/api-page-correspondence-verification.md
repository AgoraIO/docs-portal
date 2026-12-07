# Page correspondence local verification — 2026-12-02

This follow-up fixes the missing page-level step in PR #1551's compact platform menu. Validation applies to the current local working tree based on `0628c2cae`. It is not a production release acceptance.

## Behavior

Destination order: approved exact member, then a verified published corresponding page, then an explicitly labeled overview. Related member links are supplementary. Page navigation establishes structural document correspondence and grants no semantic API-owner approval.

The generated server index includes 4,204 current published client-SDK pages (3,652 RTC). All candidates were resolved through actual canonical page payloads and checked against source paths and declared current versions. Same-product relative paths and unique explicit document roots establish page identity; title similarity and ambiguous matches cannot establish a destination. The full 2,395,461-byte index stays on the server; the macOS publish/subscribe page's serialized navigation context is 3,295 bytes and contains 11 page destinations plus 16 version records for its product.

## Automated evidence

- Focused routing, generation, real compilation, UI lifecycle and server tests: **288 passed** across 14 files.
- `bun run api:correspondence:generate`: PASS (333.2 seconds locally). Generated the page index and the unchanged 885-page / 2,077-member semantic inventory; 3,520 member candidates remain unconfirmed, zero production member relations approved.
- Independent `bun run api:correspondence:check`: PASS (345.6 seconds locally) after recomputing the actual publication set and compiled exports. Page revision: `96e73390cf461dfb2f7d67477cbf4c8c243d162047b062193ff00528cff41213`. Member data revision: `02654218a71a681c233896c0646582fb4752e218d70844ee5cba80beab52aae3`.
- TypeScript: PASS. Repository lint: PASS with 82 warnings / 11 informational diagnostics. One additional warning is the generated index exceeding Biome's default 1 MiB limit; an explicit `biome check --files-max-size=3145728 src/generated/api-page-navigation.json` also passed, so this file was verified separately.
- CN and Global API source gates: PASS, zero new/known duplicate-heading allowances.
- Full suite: **7,582 passed / 19 failed / 24 skipped**. The 19 failure identities exactly match the prior recorded full-suite checkpoint: 18 previously established baseline failures and the previously recorded intermittent OpenAPI visibility assertion. No new failure identity was introduced.

Cases cover forward/reverse page matching; route organization differences; absent, historical, redirected and non-canonical bodies; conflicting/ambiguous IDs; product boundaries; member priority; related-member differences; stale source fingerprints/schema/revisions; explicit target versions; source revision changes while a member request is pending; and runtime/bundler padding parity. Normalization ignores only line-ending convention and outer blank lines, retaining meaningful source indentation and inner spacing.

## Browser evidence

Chrome for Testing 157, local Vite live-data mode at `http://127.0.0.1:3001`, desktop and 390×844 phone viewport:

1. Source macOS 发布和订阅 with a query parameter and member hash → selected Android. Final URL `/api-reference/rtc/android/publishnsubscribe`, H1 发布和订阅, platform Android, actual signature `public abstract int enableDualStreamMode(boolean enabled)`, empty query/hash, scrollY 0, menu closed.
2. Android → macOS. Final URL `/api-reference/rtc/macos/publishnsubscribe`, H1 发布和订阅, Objective-C signature, empty query/hash, scrollY 0. Menu displays target SDK v4.7.0; Android shows v4.7.1.
3. macOS → Web where no corresponding category exists. Menu explicitly labels `概览 · v4.24.10`; actual destination `/api-reference/rtc/web/overview`, H1 Agora Web SDK API Reference, empty query/hash, scrollY 0.
4. Mobile macOS → Android uses the same page destination, closes both platform and navigation overlays, shows the actual Java body, clears query/hash and resets scroll. No whole-document horizontal overflow; menu remains inside the viewport.
5. A clearly marked test-only relation response verifies that an approved queryDeviceScore member takes priority over the category page. The actual Android destination includes `#api_irtcengine_querydevicescore`, shows `public abstract int queryDeviceScore();` and positions its root at about 155 CSS px. This fixture grants no production owner approval.

The first live check exposed differing frontmatter blank-line padding between Fumadocs runtime and bundler mode. Fingerprint normalization fixed the false incompatibility; real menu links now show 对应页 while genuine incompatible contexts still withhold targets. These checks used live payloads, not old pre-generated preview JSON.

Raw logs, JSON evidence and screenshots remain under ignored `.agent/artifacts/api-sidebar-design/page-navigation-*`. No QA image is committed or uploaded. Fresh sealed production builds, full regional browser audits, companion parity, independent human acceptance and the release decision retain their prior pending status; these local checks do not certify them.


## Visual refinement after local navigation verification

Removed repeated visible 对应页/概览 labels from platform rows and restored original icon colors by removing the inactive grayscale/opacity filter. Target versions remain visible; destination details remain in accessible text and hover titles. All 46 existing selector/reading/header tests and TypeScript checks pass. Navigation targets and revision checks are unchanged. The updated local screenshot is `platform-menu-original-colors-detail.png` under ignored artifacts.


## REST-page SDK version labels

Fixed the missing version labels when the current page is REST/OpenAPI. The page payload now carries a product-scoped SDK version map derived directly from bundled publication metadata, independent of page correspondence. The Conversational AI REST selector shows Android/iOS/Web v2.11.0. Entries without declared SDK versions remain unnumbered. All 211 targeted helper, server-payload and selector/header/reading tests passed, including desktop/mobile REST-page rendering without correspondence data; TypeScript and focused formatting checks passed. Real browser evidence is saved as `rest-sdk-versions-browser.json` and `rest-sdk-versions-detail.png` in ignored artifacts.


## Strict code and human-behavior audit — 2026-12-03

Audited the current local working tree on `0877a9b88`, with `origin/main` at `c8fbee78f`. This follow-up is included in the PR repair commit. The independent Standards and Spec reviewers confirmed their actionable findings were resolved. This record is local engineering evidence, not release acceptance.

The audit fixed stale publication versions (including retained nested overrides), REST endpoint source identity, early category selection during member lookup or reader initialization, and a desktop portal remaining visible after its trigger disappears at a responsive breakpoint. Member names stay visible for distinct approved choices while repeated destination-type labels remain screen-reader text. The API reader now also checks the rendered body's content path, rather than trusting identical heading IDs from another SDK body.

Real browser testing reproduced loss of actual reading position on Back when the URL retained an earlier member hash. The final API-MDX restoration waits for the correct lazy body and respects reader input. A final replay preserved scrollY **12837 → 12837** and the same member root top **182.78125 → 182.78125 CSS px**. Unique history keys prevent discarded forward branches from donating their positions to fresh routes.

Validation:

- Final broad focused regression run: **423 passed across 21 files**. A subsequently added discarded-forward-branch regression passed with all **7 history tests**; it adds one new case to that broad checkpoint.
- Full-suite checkpoint: **7603 passed / 19 failed / 24 skipped**, with exactly the same 19 failure identities as the previous recorded checkpoint. The final responsive/history refinements were checked through the focused runs above. Full-suite failure debt remains unresolved.
- TypeScript and repository lint passed; lint retains **82 warnings / 11 informational diagnostics**. The generated page index also passes Biome with its explicit file-size allowance.
- `api:correspondence:check` recomputed the complete corpus successfully in **507.3 seconds**. Production semantic approvals remain **zero**; the negative source-page hint is derived from that published data.
- Browser: actual SDK menu clicks, Back/Forward with stale hash, REST join/leave with menu open, desktop-to-phone resize, phone navigation and selection, Escape/focus return, and native new-tab destination.
- Delayed real document responses: Android **1800 ms**, iOS **100 ms**. After Android resolved last, URL, platform trigger and actual loaded body all remained iOS.

Detailed findings, request-order evidence, before/after position measurements and screenshots are local under ignored `.agent/artifacts/api-sidebar-design/strict-*`. Screenshots were neither committed nor uploaded. Existing browser instrumentation produced `data-__ab-ci` hydration warnings on OpenAPI response tabs; those are not a platform-selector mismatch. The first long-lived Vite audit process exhausted its default Node heap after repeated regeneration/HMR; it was restarted with an 8 GiB limit and final browser paths were replayed in fresh sessions. This audit makes no production performance or cross-browser certification.


## Repair handoff — 2026-12-03

After the user requested the audited fixes, rechecked the complete intended repair and ran the final combined regression selection: **431 tests passed across 23 files**, including publication-version overrides, real server wiring, cold selection and reader initialization, REST source changes, responsive portal closure, stale-hash Back restoration and discarded forward-history entries. `bun run types:check`, `bun run lint`, explicit-size generated-index Biome and `git diff --check` passed. Lint retains the same 82 warnings and 11 informational diagnostics. No application code changed after the fresh browser audit above; the 19 full-suite checkpoint failures remain separately recorded, with no new failure identity. This handoff commits and pushes the repair to PR #1551 without merging or publishing the site. Local QA images remain ignored.


## Cloud recording Go/Java correspondence correction — 2026-12-07

The real menu on Go `struct.go` linked Java to `overview.java`, even though `struct.java` is published. The original implementation restricted generation, inventory and runtime payload wiring to `client-api`; cloud recording is `server-sdk`. Its `.go` and `.java` filename suffixes also produced unequal structural route keys.

A shared SDK eligibility predicate now includes locally published client and server SDK documents in all three boundaries. The inventory normalizes only the suffix declared by the actual overview URL (`overview.go` / `overview.java`), retaining published URLs, fingerprints, publication checks, product boundaries and ambiguity rejection. It does not infer renamed class or member equivalence.

The full generator completed in **364.3 seconds**, producing **4,495** validated page records: **291** newly included server-SDK records, including all **19** cloud-recording Go/Java pages. All prior **4,204** records are byte-for-byte identical as parsed records. Eighty legacy local-server-recording pages were excluded by the declared-current-version check. The member dataset remains unchanged: 885 pages / 2,077 members / 3,520 unconfirmed candidates / zero approved production relationships.

Validation: **441 tests passed across 23 files**, including new inventory/resolver, generated server-target and real payload-wiring regressions. TypeScript, repository lint, explicit-size generated-index Biome and `git diff --check` passed. Lint retains 82 warnings / 11 informational diagnostics. No new full-suite or independent second generation-check run was performed for this follow-up; earlier full-suite baseline failures and regional release acceptance remain separately recorded.

Actual Chrome menu clicks verify Go structure → Java structure (`public class CloudRecordingConfig`) → Go structure (`type AcquireResp struct`), with the correct URL, rendered content path, platform label and closed menu. Go enum switches to Java enum (`DomainArea`). A Go Response category without a Java peer retains the actual Java overview entrance. The same original browser assertion failed before and passed after the fix. Artifacts are local under ignored `.agent/artifacts/api-sidebar-design/cloud-recording-*`; no screenshots are committed or uploaded.


## Chinese-only all-product catalog audit — 2026-12-07

The follow-up audits all 24 published Chinese products / 94 unique catalogs, including client/server SDKs and REST references. The complete product matrix and results are recorded in `chinese-api-platform-audit.md`. It fixes ambiguous same-name selected entries across SDK solutions, distinguishes solution groups, deduplicates shared REST URLs and puts client/server SDKs in the same scrollable platform section.

Per user instruction, the attempted fallback header for pages without one was withdrawn. Those pages retain their existing layout. English content and branch are untouched; English desktop/mobile headers and missing-header behavior have regression coverage.

All 4,495 indexed pages and 62,775 per-product destination choices were checked using current publication metadata. Browser coverage: all 84 local catalog cases pass; four additional private-room RTC reference pages without existing controls remain unchanged and are recorded as N/A; 10 external IM catalog links retain their native-link contract. Actual mobile switching between two different Android whiteboard SDKs loads the correct body and closes overlays. Final combined regression:611passed/25files;typecheck/lint/diff-check passed, retaining82warnings/11infos. No new source-generation or full-suite claim is made in this follow-up.


## RTC server document families - 2026-12-07

Actual archived legacy navigation from Python AudioEncodedFrameSender falls back to Go/Java/C++ overviews, and Cloud Recording Go structures falls back to Java overview. The user permitted better navigation. Explicit version/fingerprint-pinned document families now add 15 groups / 60 documents and 158 direct destinations, preserving existing shortcuts. All 60 real browser transitions pass; 652 focused tests / 26 files, typecheck, lint and generated-index format checks pass. The full generator completed in 342.0 seconds with unchanged source records and zero production member approvals. See `rtc-server-sdk-document-families.md`. English content/branch and missing sidebars remain unchanged.
