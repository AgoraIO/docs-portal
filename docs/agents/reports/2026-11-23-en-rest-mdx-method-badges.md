# English REST articles, request methods and navigation

Updated: 2026-11-30. This describes the final follow-up to PR #1516. Local
validation receipts below were collected before the follow-up commits; they do
not certify a subsequently deployed candidate.

## Result

English authored REST references retain their article hierarchy. Each article
has one sidebar entry, while multiple operations remain in its body and right
TOC. Explicit request declarations use the shared method/URL bar with copying.
Single-operation authored pages and generated OpenAPI endpoints retain their
sidebar method labels. Supporting authentication, overview and status-code
articles keep ordinary navigation labels.

The Reference sidebar product group is named RTC. Normal articles share a
bounded three-column layout independent of content length; no page-specific
width switch remains. See the [layout root-cause report](2026-11-30-docs-layout-root-cause.md).

## Content and rendering contract

- `httpMethod` records the method of a single-operation article.
- `httpMethods` maps real heading fragments to documented methods for coverage
  checks. It does not manufacture sidebar operation pages or groups.
- A single request explicitly marked as an `http endpoint` fence renders a
  colored method, literal URL and full-request copy control. Complete HTTP
  messages, curl examples and ordinary code retain their code-block rendering.
- Request values, headings and anchors are preserved. Existing placeholder-relative
  paths are rendered verbatim rather than silently repaired.
- Invalid optional method entries are ignored independently at runtime. Authoring
  checks retain source-file/key diagnostics; an empty invalid fragment map does
  not suppress a valid single-page method.
- Authored requests and generated OpenAPI pages share the endpoint-bar surface
  and existing method colors. Generated endpoint routes continue to come from
  the OpenAPI registry/YAML.

## Navigation and platform behavior

Product documents expand their REST directory in place. API articles opened
from a product retain that product sidebar through a validated `from` context;
Reference entrances use the independent REST directory and its Reference return
link. Related body links, cards, breadcrumbs and previous/next navigation carry
an existing valid product origin.

Selected-platform headings and canonical platform routes remain authoritative.
Platform-specific static payload generation and the actual static resolver have
integration coverage. Legacy REST and historical field hashes resolve to their
maintained destinations, including cached navigation. TOC scrolling and active
selection share the sticky-header offset with a one CSS-pixel rounding tolerance.

## Layout contract

Normal article columns use fixed 256px navigation, a flexible middle track and
fixed 220px TOC. The original outer bound and 800px reading limit remain. Short
content and platform changes do not shrink the middle column. OpenAPI, explicit
TOC-less pages and search retain their existing layout behavior.

The API quality probe measures actual geometry and checks unused grid width,
missing rails, an unbounded shell and a narrowed reading area. Four deliberate
failure shapes are included in real-browser calibration and detector fixtures.
DocsShell regressions are registered in `test:api-quality` and the shared-file
manifest.

## Validation receipts

- Article/navigation audit: 72 metadata-bearing source pages, 84 states including
  one redirect, and 14 product REST menus. All 405 rendered explicit request bars
  matched method, URL and order across 83 live page/platform states at desktop/light
  and phone/dark sizes. These request bars are not a count of distinct API endpoints.
- Source-fidelity comparison of 60 metadata-bearing articles preserved request
  values and headings while applying the declared request presentation changes.
- Latest layout/detector/source regression set: 94 passed. Real Chrome calibration
  detected all 24 canaries; healthy short/long bodies passed and four injected
  layout failures were detected.
- The approved RTC article/rail rectangles matched across 24 page/viewport states.
  A separate 30-page sample produced 60 before/after screenshots at 1512 x 900:
  four pages changed and 26 first screens were RGB pixel-identical. The changed
  pages were RTC, retained Video and Broadcast Streaming API Sunset, and RTC
  Common problems. This is an impact sample, not proof that all other pages are
  unchanged. Screenshots remain under ignored `.agent/artifacts/pr1516/layout-impact/`.
- Latest full suite: 7,515 passed,14 failed,24 skipped. The API quality regression
  entry point had 766 passed and 7 OpenAPI assertion failures. Types, lint and
  Global/CN source checks passed; existing lint warnings remain.
- Shared-file comparison with the companion checkout remains unsuccessful.
  Fresh production builds, both regional all-page browser gates and independent
  release acceptance remain incomplete. Earlier PR preview receipts certify
  their own commits and must not be reused for this follow-up.

The retained failures involve redirect artifacts, a content regression and
OpenAPI rendering. They have not all been classified against the exact final
candidate, and the suite is not claimed green. This report does not imply merge
or release approval.

## Existing source discrepancies

Badges follow explicit request declarations. Existing examples disagree with those declarations in four retained sections: Flexible Classroom Get recording list (GET versus PATCH), Chat room Remove custom attributes (DELETE versus POST), Chat room Retrieving muted members (GET versus DELETE), and Chat room Modifying the announcement (POST versus GET). Their body text is preserved for API-owner review; this change does not silently resolve those semantic discrepancies.
