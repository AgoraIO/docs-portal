# Current RTC member correspondence

This implementation extends PR #1551 with a member-level lookup for the Chinese, locally published current C++, Android and iOS references. The sidebar keeps the product/platform context line and the aligned version menu. The platform menu preserves the current document across SDKs, and prioritizes a reviewed member destination when one is available.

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

## Page correspondence

A separate structural navigation index covers current, locally published Chinese client- and server-SDK reference pages. The generator intersects the canonical source with the regional prerender plan, resolves each actual payload, checks its canonical body/source path and declared current SDK version, and reads a lightweight identity export from the same MDX pipeline. Historical versions, redirects, missing bodies and embedded SDKs with a different declared version cannot enter the index. The current inventory contains 4,495 pages, including 3,652 RTC pages and all 19 cloud-recording Go/Java pages; this does not expand semantic member approvals beyond the original three SDKs.

When a catalog declares a language suffix, such as `overview.go` or `overview.java`, the generator removes only that declared trailing suffix from its platform-relative document keys. This maps `struct.go` to `struct.java`, and likewise enum/basic-auth pages, while preserving their real URLs. REST endpoints and external SDK catalogs remain outside structural SDK page matching.

Within one product, resolution prefers an identical platform-relative page path with non-conflicting explicit document IDs, then a unique explicit document root such as `toc_publishnsubscribe`. It never matches by title or text similarity, crosses products, or picks an arbitrary ambiguous candidate. The index is generated at `src/generated/api-page-navigation.json` and bundled on the server. Page payloads contain only their resolved destinations and the current product's version labels. No target document is loaded just to open the menu.

An explicit Chinese document-family registry adds version- and fingerprint-pinned class/interface correspondence across SDK generators. It currently links 15 RTC server SDK families / 60 documents, including AudioEncodedFrameSender, IAudioEncodedFrameSender and AgoraAudioEncodedFrameSender. Each catalog has at most one member per family; factories, RTMP variants and default implementations remain distinct. Family matching precedes structural matching and always returns a document URL without a method fragment. This grants no method equivalence approval. Stale, unpublished, duplicate and cross-product evidence fails generation. See `rtc-server-sdk-document-families.md` for the legacy baseline and verification.

Navigation order is **approved exact member → verified corresponding page → explicitly labeled overview**. A page destination intentionally has no method fragment and does not claim that a particular overload or capability exists in its body. For example, macOS 发布和订阅 opens Android 发布和订阅 at v4.7.1; returning to macOS shows v4.7.0. Web has no matching category and is explicitly offered as its v4.24.10 overview. Related member links retain their difference explanation alongside the primary page/overview entrance.

The source path, content fingerprint, schema and revision bind each page's navigation context. Incompatible data withholds page targets. A historical source outside the current-version index gets an explicit current-overview notice and target version labels. Page and overview links clear stale hashes and query parameters. Runtime and bundler frontmatter padding is normalized before fingerprinting; meaningful indentation, inner spacing and code values remain significant.

## Review and relation states

The tracked registry is `content/api-correspondence/rtc-current.reviews.json`. It currently contains two **pending** queryDeviceScore examples and **zero approved relations**. Therefore the real production dataset offers verified corresponding pages or explicitly labeled overviews, without claiming approved member equivalence. Positive automated and browser navigation scenarios use separately labeled fixture approvals.

A review decision is directional and pins both SDK versions and member fingerprints. An API owner supplies their identity, date, source evidence and semantic decision. The generator rejects missing evidence, stale fingerprints/versions, unsupported destinations, mixed member kinds and duplicate/conflicting approved edges. Changed approved evidence fails generation until the decision is updated or returned to pending. Pending stale records remain unpublished and are reported for follow-up.

| Relation state | Reader experience |
| --- | --- |
| Reviewed exact | A native, same-tab link to the reviewed target member and its explicit SDK version |
| Reviewed related | A separate group with a required visible explanation of the operation/mode difference |
| Unconfirmed | No claimed member equivalence; use a verified corresponding page when available, otherwise an explicit overview |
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

The platform identity opens a compact single-select menu containing every entry for the current product in the published API catalog. RTC exposes all 16 SDK platforms, including frameworks and Electron for 统信 OS, with RESTful API separated into a bottom entrance. The menu follows the legacy selector: stable icon/name rows, a check for the current platform, immediate selection and internal scrolling. There is no platform search field, repeated panel heading or count. Long labels wrap in full. Platform icons retain their original colors. The visible row shows the platform name and target version; destination type remains available through accessible text and hover descriptions instead of repeated 对应页/概览 labels. This browsing capability is available on pages outside the three SDKs with member correspondence data and after lookup failures. A published negative reviewed-source hint allows immediate platform browsing, including during reader initialization. When reviewed relationships may exist, the trigger waits for a verified reading context and SDK choices wait for member lookup; a fast selection cannot bypass the exact-member priority. The asset request times out after eight seconds, then offers retry and page browsing. Unconfirmed member relationships still allow verified page correspondence; only a missing page falls back to an explicit overview. Reviewed exact member destinations retain their precise fragment and version. Reviewed related APIs remain supplementary and do not replace the primary page destination. Current selection uses the full catalog label rather than the icon ID, keeping Web/React and Electron/统信 OS distinct. External SDK catalog links retain their real external URLs and new-tab behavior.

SDK version labels are read independently from bundled declared-current-version metadata for the current product. REST/OpenAPI pages receive the same SDK version map even though they have no member or page correspondence context. OpenAPI specification versions are not reused as SDK versions, and unversioned entries receive no invented number.

Every close, reopen, retry and source identity change invalidates earlier request generations. Delayed successes/failures cannot reopen a closed panel or replace a newer request. A source URL, scope, SDK version, schema, content revision or page fingerprint change closes the panel. REST endpoints use their actual canonical URL even without member context. A responsive layout that hides the trigger also closes its portal.

For plain API-reference MDX pages, Back/Forward restores the actual reading position after the corresponding lazy body has arrived. The article's expected content path and the rendered body's actual content path must agree. A stale URL hash cannot override this restoration, and reader input cancels pending restoration. History keys are preserved during hash updates; only the initial stack entry permits a URL fallback for a regenerated initial key. Other entries keep unique keys so a discarded forward entry cannot contaminate a newly pushed route. Guide accordion and OpenAPI restoration remain under their existing behavior.

## Data lifecycle and cost

A bundled thin manifest supplies a schema, content revision, scopes, immutable asset address and source-page URLs derived exclusively from published reviewed edges. Pages absent from that list skip the member asset request. Each supported page carries only its local member/heading reading context. The lazy JSON partition contains compatible page fingerprints and reviewed target records; the JSON partition excludes signatures and candidate review evidence. Fumadocs currently also retains a page-local `rtcApiMembers` export in that page's browser MDX chunk, including signatures and fingerprints; this is additional page-local transfer cost. See the verification record for measured sizes.

No correspondence request or target document load is required for initial rendering, scrolling or explicit overview browsing. First member lookup fetches the revisioned partition; concurrent requests share a promise and later opens reuse its cached data. Failed requests are evicted for retry. The client validates the schema, internal destinations, page fingerprint, source scope/version and content revision before resolving links. Page-level resolution additionally validates the live publication policy for both each selected page and its platform catalog, including version overrides. Deployments use bundled metadata and static JSON, with no runtime source filesystem reads.

Generation runs before development and both static/service builds. `api:correspondence:check` detects stale/missing output. A clean clone must generate the ignored static partition before serving; a committed manifest alone is insufficient. Every run revalidates actual publication and compiles with the current toolchain, avoiding a persistent metadata cache that could outlive a redirect or compiler change. The generator inventories the entire supported corpus even when a developer's preview is scoped.

## Acceptance

Implementation checks and local browser/performance measurements are recorded in the PR. A machine pass certifies its stated scope only. The following decisions remain external to implementation:

- API-owner semantic approval for each published relationship. No production relationship is approved by this PR's author.
- Independent reading, touch and second-browser acceptance.
- Full regional API browser audit, companion-branch parity, baseline debt ownership and the release owner's explicit release decision, as required by `docs/api-reference-quality.md`.

The PR is reviewable engineering work; merge/release acceptance remains subject to those recorded gates.
