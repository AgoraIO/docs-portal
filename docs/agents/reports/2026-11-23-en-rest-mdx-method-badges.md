# English REST method colors and labels

Scope corrected on 2026-12-03 after user review of PR #1516.

The change adds HTTP method colors and labels to existing English REST article
entries and explicit request declarations. It preserves the main baseline's
routes, sidebar hierarchy, article headings and anchors, return links, TOC,
platform/version behavior, layouts and OpenAPI rendering. There is no URL or
product-specific rendering bypass.

The original Analytics catalog metadata is retained, including its pre-existing
file-name discrepancy; fixing that navigation is outside this PR. Existing
link targets and dates are also retained. Broadcast Streaming's 20 source
changes and added catalog entry are withdrawn. Earlier broader navigation and
layout work is saved locally outside this narrowed change.

The earlier cosmetic product-group rename is also saved outside this narrowed
HTTP-label change. Catalog metadata, product names and entry order retain the
main baseline.

Request labels reuse the existing method palette. Complete HTTP messages,
curl examples, request values and programming-language code retain their
existing content and copying semantics. Metadata is optional and invalid
metadata does not block the page.

Current validation and the updated screenshot review are recorded under the
ignored `.agent/artifacts/pr1516/labels-only/` and `review-85/` directories.
Previous receipts describe their own snapshots and do not certify this scope.


Rebased on 2026-12-16 onto main `57d56bca687287cb5743fc0312f0e22299af55c1`.
The final narrowed change is consolidated into one feature commit; the broader
history and local rollback are preserved in a local backup branch.
Main's newer sidebar grouping, rendering plugins and test coverage are retained.
Request copying now reuses `DocsCodeCopyButton`, including successful-copy
analytics, clipboard rejection handling and accessible copy feedback.

Post-rebase verification: types and lint pass; 963 API quality regressions and
95 focused method/article/sidebar tests pass. Both locale source gates report
zero new findings. All 52 changed documents preserve existing metadata,
headings, links and body text except equivalent request presentation. An
89-page payload comparison against the exact main baseline matches after
excluding the added method/source annotations. This is data comparison, not a
fresh visual or complete release acceptance report.

The full test run reports 8,167 passed, 11 failed and 99 skipped, plus one suite
setup timeout. The seven content/catalog assertion failures reproduce on the
exact main baseline. Two search-test timeout cases also reproduce there; the
remaining search timeouts are unresolved. These results do not establish a
green full suite. Checks used the available Node 24.14.0 and Bun 1.3.14;
package.json declares Node >=26.13.0 and Bun 1.4.4. Fresh production build,
current-head dual-region full browser reports, companion parity and independent
release acceptance remain incomplete. Earlier screenshots certify only their
recorded snapshots. See local receipts under `review-20261216/`.


Follow-up on 2026-12-17: rebase onto main `ca1435a6a`; regenerate the update
manifest from Git history. The independent user review reported 167 targeted
tests and successful STT navigation, Media Pull copying and Chat mobile anchors
at `f4a88389a`. That review does not certify later commits.

Remove five adjacent duplicate method/URL presentations from the IoT Channel
management REST API page. Operation titles remain unchanged; the redundant
request-heading captions become "Endpoint" with their exact historical IDs,
while the colored request bars retain the literal URLs and copy payloads.
A source regression now rejects duplicate adjacent declarations in all opted-in
multi-operation articles and checks the IoT operation/request anchors.
Fresh dual-region browser acceptance is being collected for this candidate;
previous local screenshots remain historical evidence.
