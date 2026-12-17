# Global browser assets across releases

An open tab can request an entry, route or lazy module after a new static
release replaces the site. Keep its exact URL and bytes available for one
transition when they can be verified. Fresh HTML always uses the new build.

## What gets published

1. Before adding anything, walk the Vite browser graph from the native HTML
   entry. Follow quoted JS/CSS references in import and preload order. Record
   only the revision, ordered eight-character fingerprints and a SHA-256 digest
   covering the route inventory and each runtime filename and file digest.
2. Read the immediately preceding confirmed Global publication from the same
   repository and workflow on `release/prod`. Check the run, attempt, job,
   publish step, artifact digest and revision. The production job shares a
   concurrency group across dispatch refs. Existing workflow cancellation rules
   still apply.
3. Derive candidate bytes from the current output by substituting fingerprints
   in those references and the quoted release revision. Require the complete
   previous digest to match before any write. A changed module body, removed
   route, conflicting filename or unsupported layout skips the handoff.
   Create extra files exclusively. A write failure stops publication.
4. Upload the native fingerprint list only after deployment. Its seven-day
   retention limits how late a handoff can start. Added files stay until the
   next publication. A → B → C leaves only C and eligible B files.

Only regular files in the flat browser assets directory qualify. The runtime
scan allows 512 files, 4 MiB each, 32 MiB total and 12,000 references. The
handoff allows 128 additions totaling 12 MiB. The archive and its single
manifest read are each capped at 160 KiB. No previous source or executable
content is downloaded. No HTML, page modules, JSON, search data or source maps
are copied.

Fumadocs page imports keep their original URLs. A changed page chunk can be
absent and require a refresh. An older tab can also receive current unversioned
JSON that its runtime cannot use. This mechanism does not translate payloads
or redirect missing modules to different code.

## Missing history, retries and rollback

- The first publication seeds the next one. A missing, expired or unverifiable
  manifest, incomplete or overlapping history, or a rerun of the current job
  produces a warning and a native-only release. A failed build with a proven
  skipped deploy step can be passed over. An uncertain deploy blocks reuse.
  Never fall back to an older artifact.
- A rollback built through the workflow follows the same rules in publication
  order. Disable continuity for an urgent withdrawal or any out-of-band switch.
- Set the repository variable `DOCS_DISABLE_ASSET_CONTINUITY=true` before a
  clean publication of the intended revision to skip both restoration and
  upload. Verify the removed URL is absent from the fresh output. Deleting
  the artifact alone cannot withdraw a file or clear browser caches. Remove
  the variable to resume with a seed release. Reverting the workflow and
  scripts also removes the mechanism on the next clean build.

## Local checks

Run `bun run test scripts/global-assets.test.ts scripts/global-asset-history.test.ts scripts/vercel-deploy-workflow.test.ts`.
The fixtures use synthetic releases and mocked workflow history. For a browser
check, build twice with distinct synthetic 40-hex `VITE_DEPLOY_VERSION` values
and separate output directories. Use `inspectAssets(b, shaB).plan(inspectAssets(a, shaA).manifest).apply()`
on an isolated copy of B. Serve A locally with caching disabled, switch the
same origin to B and follow Introduction from English search. Check that the
old route requests succeed without a document reload, and a fresh tab requests
only B's entry. Repeat with native B as the control.
