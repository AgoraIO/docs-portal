# English documentation titles and summaries

Keep `title` short for the page heading and navigation. Write a page-specific
`description` in the Markdown frontmatter. For a category, describe its coverage.
For a question, include the answer and conditions. For a tutorial, name the task
and platform. For an API, identify the resource and action. Check numbers,
availability and versions against the body. The first paragraph is only a
drafting aid. Generated OpenAPI pages use the operation metadata.

## Search titles

The English head renderer uses the product catalog, navigation scope, mapped
documentation edition and explicit platform. Short task labels such as Pricing
get a product prefix. Other repeated titles can receive a product qualifier.
Without reliable context the renderer keeps the page title. Explicit variants
keep their existing canonical targets. The title does not follow a saved
version preference or a link's referring sidebar.

Use `seoTitle` for an exception when the template cannot distinguish the task.
Supply the full search title, including any necessary edition or platform.
The renderer adds the site suffix once. An override on a shared page applies to
all its platform variants. For example, an author can supply:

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
- The second check groups self-canonical URLs to avoid counting platform aliases
  as duplicates. A title over 60 characters or a summary outside 110–160
  characters is advisory. Shared tasks and equivalent entry points may retain
  duplicates. Record the reason in the review and check the destination.
- Inspect source paths and published URL groups under
  `.agent/artifacts/english-seo/` or in the English PR job's `english-seo`
  artifact. To enforce the failure at merge time the repository must require
  the job for applicable PRs.
