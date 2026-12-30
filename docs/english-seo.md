# English documentation titles and summaries

Keep `title` short for the page heading and navigation. Write a page-specific
`description` in the Markdown frontmatter. For a category, describe its coverage.
For a question, include the answer and conditions. For a tutorial, name the task
and platform. For an API, identify the resource and action. Check numbers,
availability and versions against the body. The first paragraph is only a
drafting aid. Generated OpenAPI pages use the operation metadata.

## Search titles

The English head renderer uses the product catalog, navigation scope, mapped
documentation edition and explicit platform. Explicit variants lead with the
platform unless the title already includes it. FAQ questions retain their
existing word order. Archived API tasks lead with the product and version,
including any deprecation label. Short task labels such as Pricing
get a product prefix. Other repeated titles can receive a product qualifier.
Without reliable context the renderer keeps the page title. Explicit variants
keep their existing canonical targets. The title does not follow a saved
version preference or a link's referring sidebar.

Use `seoTitle` for an exception when the template cannot distinguish the task.
Supply the subject, including any necessary product or edition. Omit the
platform on a shared page. An override of `Build a video app` produces
`Android | Build a video app | Agora Docs` and `Web | Build a video app | Agora Docs`
on the corresponding variants. The renderer adds the site suffix once.

A page without variants can supply the following override.

```yaml
---
title: Pricing
seoTitle: Estimate Cloud Recording costs
description: Estimate your monthly Cloud Recording cost.
---
```

Check the initial HTML, browser title after navigating, and Open Graph title.
Markdown retains its own heading and version context. Markdown and the llms.txt
section indexes use the page description, without copying the site fallback.
The OpenAPI serializer already includes the operation description.

## Checks

Run these from a clean checkout. Use the merge base of the PR for a local
branch. The GitHub job compares its test merge commit with the PR base.

```sh
SEO_BASE_SHA=$(git merge-base origin/main HEAD) bun scripts/search/check-english-seo.ts
VITE_DOCS_REGION=global bun run docs:static-payload
bun scripts/search/check-english-seo.ts --manifest
```

- The first command fails for added English Markdown files with missing, empty
  or whitespace-only descriptions. Without a base it inventories existing debt.
  Pure renames remain existing pages. A verbatim site fallback is a warning.
- The manifest inventory groups self-canonical English pages. Titles over 60
  characters without the site suffix are warnings. Titles crossing 60 only
  because of the suffix are informational. Descriptions outside 110–160
  characters are informational. These hints never truncate text or fail CI.
- Only new pages missing a nonblank description fail the SEO policy check.
  Merge enforcement requires the repository to require the job.

## Pull request review

CI builds the exact PR base and the test merge commit using their own dependencies.
The comparison matches published URLs, including explicit platform titles.
It checks duplicate titles among canonical pages and separately among the
variants of each page. Summaries are compared once per canonical page.
Generic summaries are reported as fallbacks instead of a duplicate group.

The bot updates a single comment on same-repository PRs with new collisions,
new generic summaries, added pages missing descriptions and length regressions.
A length regression crosses a threshold or moves farther outside the same
range. Fixing a generic summary suppresses length feedback for that change.
Review links use the stable PR preview once Vercel finishes deploying the revision.
Fork and Dependabot runs retain the report without requesting comment access.

The `english-seo` artifact includes the complete incremental `changes.json`,
the bounded `review.md` comment, and the `source.json` and `published.json`
inventories. For local comparison, run the source and build commands above,
then provide the manifest built from the target commit in a separate checkout.

```sh
SEO_BASE_MANIFEST=/path/to/base/public/__static/docs-seo.json SEO_PR_NUMBER=1807 \
  bun scripts/search/check-english-seo.ts --manifest
```
