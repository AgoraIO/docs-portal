# Current RTC member correspondence

This implementation extends PR #1551 with a member-level lookup for the Chinese, locally published current C++, Android and iOS references. The sidebar keeps the product/platform context line and the aligned version menu. The new action answers which other SDK has a reviewed counterpart for the API at the reader's current position.

## Publication and inventory

`bun run api:correspondence:generate` intersects canonical Chinese source pages with the prerender plan and regional publication policy. It then resolves each candidate through the real page-payload loader. Redirects, missing bodies, historical versions, external references and other canonical bodies cannot become destinations. Current SDK versions come from each scope's metadata rather than a hardcoded version list.

The initial inventory contains 885 published pages and 2,077 callable members:

| Current scope | SDK version | Pages | Methods and callbacks |
| --- | --- | ---: | ---: |
| C++ (all platforms) | v4.7.0 | 325 | 719 |
| Android | v4.7.1 | 242 | 709 |
| iOS | v4.7.1 | 318 | 649 |

The same remark pipeline that normalizes rendered heading IDs exports the member metadata. Each record retains its real fragment, overload identity, owner, signature and evidence fingerprint. Descendant parameter/return headings retain their member owner; explicit nonmember sections end that ownership. Thirty-five standalone Oxygen pages use their actual `__prototype` fragments and own their parameter/return headings. No nonexistent member-root fragment is fabricated. Duplicate aliases are excluded; a duplicate primary fragment cannot be published.

Local generator reports under ignored `.agent/artifacts/api-correspondence/` include the complete `members.json`, page inventory, review candidates and evidence for the pending registry entries. The current corpus produces 3,520 directed shared-concept candidates. Candidate records have an explicit `unconfirmed` state. A shared name, explicit anchor or candidate concept ID never grants semantic equivalence.

## Review and relation states

The tracked registry is `content/api-correspondence/rtc-current.reviews.json`. It currently contains two **pending** queryDeviceScore examples and **zero approved relations**. Therefore the real production dataset shows unconfirmed states and explicit overview entrances. Positive automated and browser navigation scenarios use separately labeled fixture approvals.

A review decision is directional and pins both SDK versions and member fingerprints. An API owner supplies their identity, date, source evidence and semantic decision. The generator rejects missing evidence, stale fingerprints/versions, unsupported destinations, mixed member kinds and duplicate/conflicting approved edges. Changed approved evidence fails generation until the decision is updated or returned to pending. Pending stale records remain unpublished and are reported for follow-up.

| Relation state | Reader experience |
| --- | --- |
| Reviewed exact | A native, same-tab link to the reviewed target member and its explicit SDK version |
| Reviewed related | A separate group with a required visible explanation of the operation/mode difference |
| Unconfirmed | No member link; state names the unconfirmed platforms and explains that this does not establish absence |
| No member at current position | Platform browsing with explicit overview labels, without a member lookup |
| Asset/network failure | Load error and retry; never an empty-result claim |
| Incompatible page/data revision | Refresh action; stale member links are withheld |

API-owner review must consider operation, overloads, execution modes, callback/return contracts and version. For example, C++ `release(callback = nullptr)` supports synchronous/asynchronous modes, Android `destroy()` shares its concept anchor, and Android `destroy(callback)` has a different explicit ID. The shared anchor cannot approve either overload's complete semantic coverage automatically. `joinChannel1` and `joinChannel2` remain separate. C++ `queryInterface` has no confirmed Android/iOS counterpart in this release; that statement does not claim absence from other SDKs (Unreal C++ also exposes it).

To approve a relationship:

1. Regenerate and inspect the full member evidence and authoritative SDK source.
2. Record the intended direction, exact/related decision, operation/mode differences and evidence in the registry.
3. Have the API owner populate approval metadata and the current member fingerprints from the report. The author must not impersonate that reviewer.
4. Regenerate, run the checks, and review the generated relation and actual target fragment. Reverse navigation requires its own decision.

## Reading position and interactions

The TOC and API context share one animation-frame heading geometry pass. API context uses the actual document body and ordered compiled heading identities. It stays initializing during deferred hash layout or mismatched bodies; it is nullable before the first aggregate member, in explicit nonmember sections and after the body. It follows the reading boundary after scrolling even when the URL hash still names an earlier method. It never consumes the TOC's initial first-item highlight.

A small external store updates the control only when the member/state changes. Opening the panel rechecks the current geometry and freezes the source member for that opening. Background scrolling cannot silently change the lookup being shown. The platform catalog uses an anchored Popover on desktop and mobile; the mobile Popover is modal within the navigation Sheet to preserve focus management. The standalone member-only view retains its mobile Sheet. Selecting a target closes the containing navigation before the existing router/hash-positioning flow runs. Native links preserve open-in-new-tab and browser navigation behavior.

The platform identity opens a compact single-select menu containing every entry for the current product in the published API catalog. RTC exposes all 16 SDK platforms, including frameworks and Electron for 统信 OS, with RESTful API separated into a bottom entrance. The menu follows the legacy selector: stable icon/name rows, a check for the current platform, immediate selection and internal scrolling. There is no platform search field, repeated panel heading or count. Long labels wrap in full. This browsing capability is available on pages outside the three SDKs with member correspondence data, and during lookup initialization or failure. Each unconfirmed destination is explicitly labeled as a platform overview; reviewed member destinations retain their exact fragment and version. Current selection uses the full catalog label rather than the icon ID, keeping Web/React and Electron/统信 OS distinct. External SDK catalog links retain their real external URLs and new-tab behavior.

Every close, reopen, retry and source identity change invalidates earlier request generations. Delayed successes/failures cannot reopen a closed panel or replace a newer request. A source URL, scope, SDK version, schema, content revision or page fingerprint change closes the panel.

## Data lifecycle and cost

A bundled thin manifest supplies a schema, content revision, scopes and immutable asset address. Each supported page carries only its local member/heading reading context. The lazy JSON partition contains compatible page fingerprints and reviewed target records; the JSON partition excludes signatures and candidate review evidence. Fumadocs currently also retains a page-local `rtcApiMembers` export in that page's browser MDX chunk, including signatures and fingerprints; this is additional page-local transfer cost. See the verification record for measured sizes.

No correspondence request or target document load is required for initial rendering, scrolling or explicit overview browsing. First member lookup fetches the revisioned partition; concurrent requests share a promise and later opens reuse its cached data. Failed requests are evicted for retry. The client validates the schema, internal destinations, page fingerprint, source scope/version and content revision before resolving links. Deployments use bundled metadata and static JSON, with no runtime source filesystem reads.

Generation runs before development and both static/service builds. `api:correspondence:check` detects stale/missing output. A clean clone must generate the ignored static partition before serving; a committed manifest alone is insufficient. Every run revalidates actual publication and compiles with the current toolchain, avoiding a persistent metadata cache that could outlive a redirect or compiler change. The generator inventories the entire supported corpus even when a developer's preview is scoped.

## Acceptance

Implementation checks and local browser/performance measurements are recorded in the PR. A machine pass certifies its stated scope only. The following decisions remain external to implementation:

- API-owner semantic approval for each published relationship. No production relationship is approved by this PR's author.
- Independent reading, touch and second-browser acceptance.
- Full regional API browser audit, companion-branch parity, baseline debt ownership and the release owner's explicit release decision, as required by `docs/api-reference-quality.md`.

The PR is reviewable engineering work; merge/release acceptance remains subject to those recorded gates.
