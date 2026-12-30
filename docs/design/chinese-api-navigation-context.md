# Chinese API navigation context

## Problem and contract

A document's API classification does not determine which SDK navigation the reader selected. Online KTV's Android and iOS scenario/PaaS sidebars all reference the same music-content-center REST document. Resolving the article URL as REST previously replaced the selected SDK and solution. RTC server SDK's shared error-code URL has the inverse problem: it has a product owner but no language directory, so a first-match sidebar could impersonate Go or lose its platform selector and ordinary-document return.

The fix separates two identities in `ApiReferenceContext`:

- `navigationCatalog`: the product, solution and platform the reader is navigating.
- `articleCatalog` and `pageUrl`: the real article classification and canonical body destination.

Header text, icon, selected platform row, breadcrumb, previous/next links and ordinary-document return consume this same context. Member recognition and document-family navigation retain the actual article URL/body metadata. A REST document remains REST even when viewed inside an iOS sidebar.

This integration applies only to Chinese API payloads with an existing sidebar header. English behavior and pages without an existing header remain unchanged. No API content, catalog classification, method relationships or SDK signatures change.

## Context resolution

1. Resolve the real article catalog using the existing exact/sibling catalog rules.
2. Resolve product ownership independently of a selected platform. A product-level shared URL does not imply the first SDK in a sidebar.
3. Collect shared references from maintained page-tree links and their folder metadata. Folder scope wins over mixed article types; a unique SDK catalog wins over a REST article linked inside that SDK sidebar. References are restricted to the same product. Shared REST catalog landings also cover their endpoint descendants.
4. Accept a single `apiCatalog` query value only when it is a canonical, maintained catalog applicable to the current article. Ignore foreign-product, external, repeated or unregistered values.
5. Use the valid explicit catalog as navigation context; otherwise use the article's actual catalog. A shared article with product ownership and no intrinsic SDK is neutral until a platform is selected.

There are no branches for the error-code filename or music-content-center route. Sidebar configuration establishes applicability. An SDK page linked from another SDK's sidebar grants navigation context; that relationship alone does not establish API equivalence.

## Links, refresh and platform selection

Shared sidebar links carry the source catalog in `apiCatalog`. Standard MDX anchors, Cards and Chinese OpenAPI Markdown anchors use the same link adapter. The parameter is present in the actual href, supporting native copy, new tabs, refresh, sharing and browser history. Existing explicit link context, other query parameters and fragments are preserved. External and English links are unchanged.

Example: selecting iOS in the PaaS solution then opening the shared service article uses the real music-content-center body URL with:

```text
apiCatalog=/zh-CN/api-reference/online-ktv/ios/online-ktv-sdk/api/rtc-api
```

The dynamic server and static-payload client run the same adapter. `apiCatalog` participates in route loader dependencies, so changing only this parameter refreshes navigation. For a shared article with a selected source catalog, the adapter obtains that catalog's sidebar/header metadata while preserving the original article body, title, API metadata and canonical URL.

Selecting another applicable platform from a truly shared REST/unscoped document keeps the document, hash and reading position while changing navigation context. Normal SDK documents continue through the existing priority order: reviewed member, explicit/structural corresponding page, then platform overview. The shared-reference relationship never invents a matching method.

Menu request/reset identity includes both the real article source and navigation catalog. A query-only platform switch cannot retain another platform's checked row or outstanding menu state.

Previous/next links follow the final selected directory, rather than the physical article's original neighbours. Traverse local directory entries in order, include linked section indexes once, skip external links and deduplicate canonical article URLs. If the actual article has no position in that directory, omit neighbours instead of borrowing another SDK's navigation. Sidebar and pager links share the same validated context adapter; an SDK article linking forward into a shared reference carries its catalog in the target search metadata. The footer renders that declared search state in native hrefs and ordinary clicks. English and pages without API navigation context keep their existing pager behavior.

## Direct entrances

- A standalone REST entrance displays RESTful API and removes incidental SDK/solution identity from navigation. Its actual REST title/classification remains intact. Preserve the complete maintained sidebar, including any SDK references, in its original order and hierarchy. Changing navigation identity must not filter article directory entries.
- A product-level common document such as RTC server SDK errors displays the product, a neutral “各平台通用” selector and the product's ordinary-document return. No language or SDK version is guessed. The menu still contains the product's available catalogs and their independent SDK versions.
- A page with no original sidebar header stays without a header. The adapter returns it unchanged.

## Acceptance cases

| Action | Expected outcome |
| --- | --- |
| Android scenario sidebar → service API | Android and scenario solution remain selected; shared REST body loads |
| iOS scenario sidebar → service API | iOS remains selected; the body is the same REST document |
| Android/iOS PaaS sidebar → service API | The corresponding PaaS solution/platform remain selected |
| Explicit platform/solution selection | Label, icon, checked row, breadcrumb and target navigation agree |
| Direct standalone REST entrance | RESTful API identity, without an arbitrary SDK solution |
| Direct/shared REST entrance with a mixed SDK/service sidebar | Keep every original directory entry; no SDK filtering |
| Direct RTC server SDK error reference | Neutral product view with platform selection and ordinary-document return |
| Java SDK → common errors → Python | Same error document with Python navigation; no borrowed Go identity |
| Refresh, copied URL, browser Back | Same solution/platform and document restored |
| Unknown, foreign or repeated context | Ignored; no arbitrary catalog load |
| Existing page without a header / English page | Existing behavior unchanged |

## Runtime cost and scope

The context carries only the current product's catalog metadata and maintained shared references. It does not bundle target bodies or a complete API correspondence index. Opening the selector does not fetch target document bodies. Restoring a shared article under a different source context may load one catalog payload for navigation metadata; the static loader reuses the normal static payload resolver.

Shared-reference discovery scans the maintained tree during server payload resolution and memoizes by tree object identity. A newly constructed tree requires another scan; this is not a claim of a process-wide one-time scan. Article catalog lookups also reuse resolved physical catalog entries. No new runtime source-filesystem API or persistent browser selection state is introduced.

The real-source regression inventories all 84 local catalogs across 23 products. It discovers 12 shared nodes and validates their 18 maintained source relationships against actual page payloads, including unchanged body/classification and absent-header behavior. The largest serialized context in these source relationships is 5,486 UTF-8 bytes before compression; this measures the whole context, not the net payload increase or CPU time. The external IM catalog remains outside local payload loading.

## Verification record

Local evidence is stored under ignored `.agent/artifacts/api-sidebar-design/unified-context-*`; QA images are not repository assets or hosted PR attachments.

- Central-model tests cover URL validation, serialization, cross-product reuse, solution identity, standalone REST, descendant endpoints and a REST document referenced by only one SDK sidebar.
- Static-route integration confirms the same adapter restores the selected Java catalog without replacing the shared body. Actual-source integration checks all maintained shared relationships and all local catalog identities.
- Link fixtures cover real router navigation through MDX anchors/Cards and Chinese OpenAPI description hrefs, including English/external isolation.
- Real Chrome desktop acceptance covers four RTC server languages, four KTV source contexts, explicit solution/platform selection, refresh, share, Back, direct REST, invalid context, ordinary-document return and absent-header behavior. Shared reading position remains 600 → 600 across selection/refresh/Back.
- Mobile Chrome emulation covers Java → Python shared-reference selection and iOS/PaaS → Android/scenario selection. Both overlays close and the document has no horizontal overflow.

The final full-suite checkpoint before the last Chinese OpenAPI link bridge and all-product test is 7,855 passed / 19 failed / 24 skipped. Those 19 identities exactly match the previously published document-family checkpoint. The intermediate new navigation-inventory assertion failure has been corrected to assert the unified model and passes. Follow-up focused/quality results are recorded in the PR.

The unified-context focused checkpoint passes 976 tests across 48 files. The API quality regression entry point passes 1,348 tests with six existing English OpenAPI failures; it is not green. The Chinese source gate reports zero new defects, zero known duplicate headings and zero obsolete allowances.

Type checking passes. Lint retains 82 existing warnings and 11 informational diagnostics. Shared-file comparison with the available companion checkout fails because it lacks or differs from the current shared infrastructure; it has not been silently synchronized. Fresh sealed production builds, both regional `all` browser matrices, independent human reading, real-touch and second-browser acceptance remain release follow-ups. This implementation evidence is not release acceptance.

## Sidebar preservation correction (2026-12-08)

A real click audit of 24 product navigation links, 84 internal catalog entrances and 538 directed platform choices found one directory regression in the preceding implementation: Online KTV's standalone service reference dropped three SDK links. Direct entry and six SDK-to-REST choices reproduced the same four-to-one directory reduction. Other tested directories matched the pre-context implementation at `bcb44a25d`.

Remove the standalone-REST sidebar filter while retaining REST header identity, article classification and the original directory tree. Add regression assertions for nested mixed directories after serialization and the real four-entry KTV sidebar, covering both direct and explicit REST query entrances. All four new assertions fail before the correction.

After the correction, 202 focused tests across seven files pass. Eight fresh browser cases pass: direct entrance, refresh and all six KTV SDK-to-REST selections. Each case compares the complete sidebar with the pre-context baseline and checks the actual REST body and platform identity. Types and lint pass with the existing diagnostics. The full-suite rerun was stopped after rendering/route timeouts and resource contention; it is incomplete, and the earlier full-suite checkpoint does not certify this follow-up. Raw evidence remains in ignored `.agent/artifacts/api-sidebar-design/rest-sidebar-fix-20261208/`.

## Directory-driven pager correction (2026-12-08)

A later audit found that shared articles still rendered footer neighbours from the original physical directory: iOS/PaaS KTV could navigate back to Android/scenario, and Java common errors linked back to Go. The correction computes neighbours from the same final directory used by the sidebar for every Chinese API payload with existing context. It also carries context when entering a shared reference from an ordinary SDK article. The implementation has no product, solution, SDK or filename branches.

Generic fixtures cover two different products, nested/linked sections, duplicate indexes, external links and neutral shared entrances. Actual-source fixtures cover both directions for all four KTV scenario/PaaS platform contexts and all four server SDK languages. Static-loader cases cover shared and SDK payloads; a real router fixture checks native hrefs and clicks, and an English fixture verifies unchanged source-query clearing.

The focused selection passes 492 tests across 25 files. The API quality entry point passes 1,434 tests and retains the exact same six English OpenAPI failures as its preceding checkpoint; no new failure identities appear. Types, lint and the Chinese source gate pass with the existing diagnostics. Fifteen browser scenarios are verified, including both footer directions, refresh, Back/Forward, explicit platform changes, neutral/direct entrances and mobile emulation. One initial scripted click timed out and was independently repeated with native CLI clicks in both directions; the original receipt and successful retry are both retained. Evidence remains in ignored `.agent/artifacts/api-sidebar-design/footer-context-fix-20261208/`. This follow-up does not supply a new full-unit-suite, companion-parity or sealed regional release acceptance result.

## Platform selector UX follow-up (2026-12-08)

The sidebar and mobile article title now use one `ApiPlatformControl` binding, including the same reading store, catalog identity, corresponding-page/member priority and version metadata. The title shortcut is available only when existing Chinese API navigation context is present. Ordinary English pages and pages without an original API header keep their previous controls. Mobile uses the existing bottom Sheet and grouped platform list; desktop keeps the existing sidebar selector.

Each open focuses and reveals the current selection. Only the menu's own scroll container moves; the article stays at its reading position. Reveal runs again when a closing overlay reopens without remounting, and does not keep snapping the list back after the reader scrolls manually. External choices remain native links, and Escape returns focus to the trigger.

Transient feedback has two data-driven outcomes: a specific chapter falling back to a catalog entrance, and a shared article retaining its body while its directory changes. Corresponding-document choices and normal catalog browsing stay quiet. An unavailable correspondence index produces uncertainty wording rather than claiming a chapter or API is absent. When the solution changes too, the message names that solution. There are no product, platform or filename exceptions.

The selector records intent only for ordinary same-tab clicks. `ApiNavigationProvider` emits feedback only after the resolved article and catalog match that intent; navigating elsewhere, leaving API context, unmounting or expiry clears it. Back/Forward and reload do not recreate a consumed intent. Source titles come from matching loader metadata, not DOM text. The interface does not store platform selection locally; URL/server context remains authoritative.

The project had no toast manager. The standard Radix/shadcn Sonner primitive supplies polite announcements, close/automatic-dismiss behavior and timing management. Sonner and its presenter are loaded lazily only when this Chinese API feature delivers a notice. They do not load merely to render an English or ordinary documentation page. The dependency and lockfile contain only the additional Sonner package; existing dependency versions and platform metadata remain intact.

Verification includes generic feedback rules, real router completion/cancellation and query-only transitions, modified-click protection, menu scroll ownership/reopen behavior, mobile matching targets/versions, English protection and missing-header preservation. Machine reports and actual light/dark desktop/mobile screenshots remain under ignored `.agent/artifacts/api-sidebar-design/ux-implementation-20261208/`; design images and QA captures are not published assets. Current detailed counts and existing English OpenAPI failures are recorded in the PR. Full regional release acceptance remains pending.

## Review corrections after rebasing onto main (2026-12-09)

Changing the navigation catalog on a shared article now merges the existing router search state with the validated target `apiCatalog`. The real link href, same-tab navigation and browser history preserve unrelated parameters and the current fragment. This applies to all shared articles through the common platform list, without product-specific handling. Real-router fixtures cover both Online KTV and RTC server SDK, including tracking parameters, Unicode values and array-valued search state.

Automatic correspondence preparation in `dev`, `build:static` and `build:service` follows the deployment region. `api:correspondence:prepare` resolves Vite's environment files for development or production, with the shell environment taking precedence and an unspecified region defaulting to Global. Global exits before importing the Chinese generator or writing its temporary/artifact files; CN imports the existing generator and propagates failures. The explicit `api:correspondence:generate` and `api:correspondence:check` maintenance commands remain Chinese-only, independent of the active site region.

The rebase preserves main's expanded reading layout, responsive TOC behavior, prose/component-boundary plugins, declared-empty-page support, search updates and product sidebar grouping/selection. Both branches' regression selections and shared-file entries remain registered. The PR records verification for the rebased candidate separately from historical checkpoints.

Main's schema now retains `_migration.warnings`, which changes compiled identities for 30 registered C++/Java documents. Their raw source bytes, versions, paths and type declarations are unchanged. Comparing the old schema's hash with the current schema's hash accounts for every changed pin; only those fingerprints are refreshed before regenerating the navigation index. Real-document compiler fixtures now check pinned fingerprints against the maintained frontmatter schema. Stale-record rejection and document-family membership rules remain enforced; this does not approve any new API relationship.

## History position ownership correction (2026-12-17)

A history entry's last confirmed reading position remains authoritative while a POP restoration waits for its body and layout. A matching body alone does not make the router's temporary scroll position safe to save. Restoration state is bound to the history entry key, including distinct entries with identical URLs; no product, platform or document-name rules are added.

The shared controller distinguishes waiting, completed, interrupted, reader-controlled and cancelled states. Completion permits a new snapshot. Reader input cancels automatic positioning, but input during an unfinished restoration grants snapshot ownership only after the matching viewport actually moves. Merely clicking a control or issuing a browser navigation shortcut cannot overwrite the saved position with a temporary zero. Once reader ownership is established it remains valid even if the reader scrolls back to the interruption point. Input after a completed restoration also prevents later lazy-render notifications from reapplying an outdated position.

Observer/timer cleanup is separate from reading ownership: navigation or timeout does not count as a new reading position. Reader tracking lasts for the controller's installation, so real reading after a timeout is still recorded. The same rules apply to window and nested scrolling, Back/Forward, multi-entry GO and new PUSH navigations. Tests cover multiple products, query-only shared contexts, duplicate URLs, unfinished restores, timeouts and reader takeovers. The original controlled interleaving now restores 950px instead of 0px; ordinary browser checks remain distinct from this deterministic state-level reproduction.

## Effective-directory and locale corrections (2026-12-18)

An unclassified article referenced by exactly one maintained catalog inherits that navigation directory. Neutral navigation is reserved for genuinely ambiguous ownership. This preserves a direct SDK class entrance's overview, previous/next links and version selector without adding a header where none existed.

Navigation applicability also uses the effective sidebar, including `navScope.sidebar` and version overrides. Each intrinsic catalog replaces its raw-tree references with the cross-references in its actual directory. On an explicit cross-catalog entrance, the common adapter loads only a canonical, registered catalog of the same product, validates the article against that source's effective directory, and reuses the loaded payload for its header/sidebar. A raw-tree reference omitted by an override cannot authorize that context. Article classification/body stay independent. Dynamic server and static client use this same adapter, and sidebar links and pagers receive the same validated context.

SDK version metadata is attached by product whenever an existing Chinese API header has navigation context, even if no article catalog or selected language exists. A neutral shared reference can therefore list every language's current version without guessing a selected SDK. Directory-change feedback confirms only that the article remains unchanged; sharing a navigation reference does not establish that its API content applies universally.

The custom history-restoration controller is installed only in the CN client. Global retains its existing router/hash behavior. The latest main integration also retains #1714's English Legacy Docs footer entry and CN-only header banner. The review's four actual-payload regressions are retained alongside generic ownership, effective-directory rejection and regional router-installation fixtures. CN `all` validation is recorded against its own frozen candidate and build; Global preview status is not CN acceptance evidence.

## Narrow-screen reading controls (2026-12-25)

On Chinese pages with existing API navigation, the shell places the full platform name, declared current version and one change trigger in a navigation row below the site header at widths below 1024 CSS pixels. The article title remains separate. Neutral shared references retain their neutral identity; a missing header does not gain controls. Existing desktop and English arrangements are unchanged.

The platform sheet reuses the same navigation context, corresponding-document priority, catalog groups, published platform versions and native destinations as the sidebar. Its version row opens a separate list in the same dialog. Version options come only from the declared version switcher. The list supports case-insensitive fragments with an optional v prefix, a result count, an empty state and keyboard navigation; its fixed-height panel keeps the search/header still while results scroll. No version chips or synthesized SDK histories are introduced. Scope tabs keep their existing presentation. A title-level version model retains its original dropdown semantics and takes precedence over a sidebar model.

Escape from the version list returns to the platform view and focuses its version row; Escape from that view closes the sheet and restores its trigger. Publication links preserve the existing query metadata, external target and rel attributes, and source identity changes reset the panel. The current version is explicitly marked. The mobile TOC becomes a light navigation row at the article boundary. Copy Page remains available in a compact title action menu, along with the existing Chinese AI/MCP/Markdown actions. These presentation changes do not establish new API correspondences or change article/sidebar ownership.

Verification for this candidate is recorded in the PR and ignored local evidence. Earlier dated checkpoints in this document describe their own candidates and do not certify later changes.
