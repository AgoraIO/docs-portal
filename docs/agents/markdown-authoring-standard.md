# Markdown Authoring Standard

This is the minimum syntax contract for authoring and migrating docs under
`content/docs/{en,zh-CN}`. Keep it small and copyable. Prefer standard Markdown
first; use MDX only for the repo-approved primitives listed here.

For API reference content and migrations, also follow the
[API reference quality contract](../api-reference-quality.md). It owns shared
renderer choices, source fidelity, cross-locale changes and release acceptance.

## Core Rules

- Put a blank line before and after every block element: headings, lists,
  callouts, code fences, tabs, accordions, platform blocks, tables, and images.
- Keep block delimiters aligned with the block they belong to. If a block is
  nested in a list item, align every line of that block to the list content
  column.
- Prefer Markdown-native syntax. Do not keep legacy Docusaurus JSX, raw HTML
  lists, raw `<img>` tags, custom tab components, or platform filters.
- Escape literal `<`, `>`, `{`, and `}` outside code spans or code fences when
  they are text, not MDX syntax.
- Declare the source language on code fences. Shared grammars and aliases are
  configured in `src/lib/code/languages.ts`; use `text` for plain output.

## English Voice Agent model guides

For model pages under `content/docs/en/ai/models/` and `content/docs/en/ai/v2/models/`:

- Give each integration a distinct title within its edition. Include the role
  when needed, such as `OpenAI ASR` or `OpenAI TTS`. Use the same product name
  in the title and description, including `Gemini Live`,
  `Google Cloud Speech-to-Text`, and `Google Cloud Text-to-Speech`.
- Write one short imperative sentence for the subtitle. Name the edition,
  for example, “Use Deepgram ASR with Agora Conversational AI Platform.” or
  “Use Deepgram ASR with Agora Voice Agent API (v2 Engine).”
- For ASR, LLM, TTS, and avatar pages, use a short provider or product label
  unique within the category. When the title needs shortening, add the full
  page path to `sidebarLabels` in the edition's `ai/meta.json` or
  `ai/v2/meta.json`. For example, map `/en/ai/models/asr/openai` to `OpenAI`.
  Pages with concise titles such as `Amazon Polly` use the title directly.
- Realtime (`mllm`) entries use full product titles so readers can distinguish
  integrations such as `OpenAI Realtime API` and `OpenAI GPT-Live`.
  Run `bun run test src/lib/convoai-sidebar.server.test.ts` after adding or
  renaming a model guide.

## Repository Cards

Use `RepositoryCardTitle` inside a Card's `title` to place a repository host icon
beside the unchanged repository name. Supported providers are `gitee` and
`github`. The platform label is screen-reader-only; do not append it to the
visible title or use the separate Card icon slot.

```mdx
<Cards>
  <Card title={<RepositoryCardTitle provider="gitee">API-Examples</RepositoryCardTitle>} href="https://gitee.com/agoraio-community/API-Examples" />
  <Card title={<RepositoryCardTitle provider="github">API-Examples</RepositoryCardTitle>} href="https://github.com/AgoraIO/API-Examples" />
</Cards>
```

## Callouts

Use directive callouts with exactly three colons. The opening and closing
fences must use the same indentation level.

```mdx
:::note[Token expiry]
Tokens expire after 24 hours. Generate a new token before the old one expires.
:::
```

Use only these callout types: `note`, `info`, `tip`, `caution`, `warning`, and
`error`.

Keep the source severity instead of choosing a type from body wording:

- Use `note` for neutral side information, `info` for emphasized context, and
  `tip` for recommendations.
- Use `caution` for precautions or constraints that require attention before
  proceeding. Legacy HTML `alert alert-warning`, `alert warning`,
  `note attention`, and `note caution` blocks map here.
- Use `warning` when the source explicitly uses a warning admonition or a
  standalone warning class. Use `error` for danger or error blocks.
- Do not infer callout severity from labels such as “注意” or “警告” when the
  source provides a semantic class.

Do not use four-colon fences or nested callouts. If you need two notices, write
two consecutive callouts instead.

```mdx
:::warning
Check both conditions before continuing.
:::

:::note
Generate a new token before retrying the request.
:::
```

Inside a list item, align the full callout to the list content column. For
`1. Text`, that means the `:::` fence starts in the same column as `Text`.

```mdx
1. Configure the project.

   :::note
   Keep the App ID and App Certificate available.
   :::

2. Generate a token.
```

Do not mix indentation, close the directive at a different level, or use `::::`.

## Code Blocks

Use fenced code blocks with a language.

````mdx
```bash
npm install agora-rtc-sdk-ng
```
````

For plain code fences, use only these optional metadata fields: `title` and
`lineNumbers`.

````mdx
```ts title="client.ts" lineNumbers
const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
```
````

For code tabs, use only `tab` and optional `tabGroup`. When code blocks are
alternatives for the same step, keep the fences consecutive and add `tab`. Use
the same `tabGroup` when multiple tab sets on the page should share one
selection.

````mdx
```bash tab="npm" tabGroup="package-manager"
npm install agora-rtc-sdk-ng
```

```bash tab="pnpm" tabGroup="package-manager"
pnpm add agora-rtc-sdk-ng
```

```bash tab="bun" tabGroup="package-manager"
bun add agora-rtc-sdk-ng
```
````

Rules:

- Keep all fences in one tab group adjacent. Only blank lines may appear between
  them.
- If two code blocks are sequential steps, not alternatives, separate them with
  prose or a heading instead of `tab` metadata.

## Tabs

For code-only alternatives, use code fence tabs. Use MDX tabs only when a pane
contains mixed prose, lists, images, or multiple code blocks.

When several steps share one scenario choice and include mixed content, use
MDX tabs for every synchronized set, including a step containing only code.
Give those sets the same `groupId` and stable values (for example, `live` and
`rtc`) so code, instructions, and expected results switch together.

````mdx
<Tabs defaultValue="macos" groupId="install-os" persist>
<TabsList>
  <TabsTrigger value="macos">macOS</TabsTrigger>
  <TabsTrigger value="windows">Windows</TabsTrigger>
</TabsList>

<TabsContent value="macos">

Run the installer from Terminal.

```bash
brew install agora-cli
```

</TabsContent>

<TabsContent value="windows">

Run the installer from PowerShell.

```text
winget install Agora.CLI
```

</TabsContent>
</Tabs>
````

Rules:

- Every `TabsTrigger value` must have exactly one matching `TabsContent value`.
- Keep blank lines inside `TabsContent` before nested Markdown blocks.
- Keep the `Tabs`, `TabsList`, `TabsTrigger`, and `TabsContent` tags at column
  0.
- Do not nest tabs inside lists, callouts, or tables.
- Tabs inside a platform block are allowed only for subordinate variants, such
  as the Android and iOS host operating systems of one React Native SDK page.
  Give these tabs a distinct `groupId`; they must not reuse or replace the
  page-level SDK platform preference.
- Do not invent `PlatformTabs`, `CodeTabs`, or Docusaurus `TabItem` syntax.

## Accordions

Use `<Accordions>` and `<Accordion>` for collapsible content. For a version
history, use `type="multiple"` so readers can compare releases, and `openFirst`
to open the first version in the source when the page or platform changes.
Keep version heading anchors needed by historical links in `id`; set
`headingLevel` to the level of the heading it replaces and give each version a
unique `value`.

```mdx
### Versions [#versions]

<Accordions type="multiple" openFirst>

<Accordion title="v4.24.8" id="v4248" headingLevel={3} value="v4248">

Released on August 31, 2026.

</Accordion>

<Accordion title="v4.24.7" id="v4247" headingLevel={3} value="v4247">

Released on August 3, 2026.

</Accordion>

</Accordions>
```

Rules:

- Keep accordion tags at column 0, with blank lines around Markdown blocks
  inside each `<Accordion>`. Close each accordion before starting the next.
- Use `openFirst` for a version history instead of hard-coding a release in
  `defaultValue`. Preserve version IDs and any enclosing `<section id="...">`
  needed by historical links. Section heading anchors may change intentionally
  when renaming the section.
- For other collapsible content, omit `headingLevel` and `openFirst` unless it
  is a navigable version history. Use plain headings and prose when content
  does not need to collapse.
- When the Web release notes need spacing between known issues and the version
  histories, a top-level `<div className="mt-10 pt-8">` may wrap the Versions
  and Extensions sections. Close it before Notifications; use Markdown for
  the content inside. This is a layout exception, not a general-purpose raw
  HTML pattern.

## Platform Variants

Prefer separate files or folders when the whole page differs by platform. When
one page intentionally mixes shared prose with platform-specific blocks, use
the repo's platform blocks as consecutive top-level siblings.

```mdx
Shared setup note.

<PlatformStructured platform="android">

### Install on Android

Use Gradle to add the SDK.

</PlatformStructured>

<PlatformStructured platform="ios">

### Install on iOS

Use CocoaPods to add the SDK.

</PlatformStructured>

Shared follow-up note.
```

Use `PlatformInline` only for short platform-specific paragraphs.

```mdx
<PlatformInline platform="android">
Use Android Studio to open the sample project.
</PlatformInline>

<PlatformInline platform="ios">
Use Xcode to open the sample project.
</PlatformInline>
```

Rules:

- Platform blocks must be top-level page flow. Do not nest them inside lists,
  blockquotes, callouts, tables, tabs, or other platform blocks.
- Start every `<PlatformStructured>` and `<PlatformInline>` tag at column 0.
- Use platform blocks only for two or more consecutive platform alternatives.
  If there is only one platform, write normal Markdown.
- Do not duplicate the same platform key in one consecutive group.
- Use platform keys from `src/lib/platforms/registry.ts`.

## Lists With Nested Content

If a list item contains an image, paragraph, callout, code block, table, or
another list, align every line of that nested block to the list content column
and keep a blank line before it. Do not use a fixed four-space rule:

- `- Text` continues with two spaces.
- `1. Text` continues with three spaces.
- `10. Text` continues with four spaces.

````mdx
1. Open the project settings.

   ![Project settings](./assets/project-settings.png)

   :::note
   The App ID is visible only to project members.
   :::

   ```bash
   agora project list
   ```

2. Copy the App ID.
````

Do not outdent nested media or code unless the list item is finished. Do not
indent it past the list content column.

When a note is intentionally a standalone callout between list items, close
the preceding item with a blank line and put both the callout fences and its
body at column 0. Do not indent only the fences: the body may render outside
the callout. This pattern is used by the Unreal release notes.

```mdx
1. **Wildcard token**

   Wildcard tokens work across channels.

:::info[Note]
All 4.x SDKs support using wildcard tokens.
:::

1. **Preloading channels**

   Preloading reduces join time.
```

## Images

Use Markdown image syntax.

```mdx
![Console project settings](./assets/project-settings.png)
```

Rules:

- Put images on their own line with a blank line before and after.
- Use meaningful alt text that describes the UI or state shown.
- If the image belongs to a list item, indent the image line and its surrounding
  blank lines to the list content column.
- Do not use raw `<img>` tags in docs content.

For small UI icons embedded in a sentence, use the approved `InlineImage`
primitive with meaningful alt text and an explicit pixel width or height. It preserves
inline alignment and does not open the screenshot zoom dialog. This is the
exception to the standalone Markdown image rule.

```mdx
Click <InlineImage alt="Run" src="https://example.com/run.png" width={25} /> to build.
Click <InlineImage alt="Play" src="https://example.com/play.png" height={20} /> to start.
```

Keep screenshots as Markdown unless they require an explicit display width.
For that case, use `DocsImage` with `displayWidth` (a CSS width), which sizes
the thumbnail but keeps the full-size zoom preview. For screenshots with a
legacy height limit, use `displayHeight` (a CSS maximum height); the thumbnail
keeps its aspect ratio and stays within the available width. Indent it to the list
content column when it belongs to a list item.

```mdx
<DocsImage alt="Karaoke room" src="https://example.com/room.png" displayWidth="40%" />
<DocsImage alt="Unity scenes" src="https://example.com/scenes.png" displayHeight="320px" />
```

## Tables

Use GFM tables only for simple, inline cell content.

```mdx
| Parameter | Type | Description |
| --- | --- | --- |
| `uid` | string | User ID. |
| `token` | string | Token used to authenticate the request. |
```

Rules:

- Do not put lists, callouts, code fences, images, or raw HTML lists directly
  inside a GFM table cell.
- If a GFM cell needs block content, move that content below the table under a
  heading or list item, or use the approved table `Slot` pattern when preserving
  the tabular shape matters.
- For table slots, put `<Slot name="..." />` alone in the table cell, then put
  the matching `<Slot for="...">...</Slot>` block immediately after the table.
- Put totals or other prose after all of the table's Slot definitions; text
  between the table and those definitions prevents rich cells from rendering.
- Keep table rows single-line whenever possible.
- Preserve merged cells with the approved native MDX `DocsTable` primitive,
  which uses the same accessible scroll container as GFM tables. Use native
  `thead`, `tbody`, `tr`, `th` and `td` elements with explicit `rowSpan` and
  `colSpan` positive integers. Keep multiple header rows inside `thead`.
- Preserve the source's merge boundaries, including group labels, shared
  allowances and aggregate totals. Do not repeat their text to simulate a merge,
  and do not automatically merge independent cells just because values match.
- For dense numeric comparisons, use `<DocsTable compact>` to fit columns to
  the content width and wrap headings and formulas. It keeps a 40rem minimum
  width so narrow screens can scroll without breaking numeric values apart.
- Inside a `DocsTable` cell, write inline Markdown directly. For lists, code
  blocks or multiple paragraphs, put blank lines after the opening cell tag and
  before its closing tag. Rich content belongs directly in its owning cell;
  the GFM `Slot` placeholder pattern is unnecessary there.
- Escape literal pipes as `\|`, including inside inline code. Every body row
  must have the same number of cells as its header. Run `bun run docs:tables`
  to check all Chinese documents for unsupported raw HTML tables, mismatched
  logical column counts, overlapping/out-of-range spans and rich-cell Slot placement.

```mdx
<DocsTable>
<thead>
<tr><th>Option</th><th>Key</th></tr>
</thead>
<tbody>
<tr><td rowSpan={2}>`beauty_effect_option`</td><td>`enable`</td></tr>
<tr><td>`smoothness`</td></tr>
</tbody>
</DocsTable>
```

## Search Aliases (zh-CN)

A Chinese guide page can list other titles that customers search for. Chinese
search ranks them like the page title. Other locales ignore the field.

```yaml
---
title: "设置视频编码属性"
searchAliases:
  - "设置视频分辨率、帧率、码率"
---
```

- Use it only when customers name the page differently from its title.
- Write each alias as a title, not as a list of keywords.
- The alias belongs to the page entry. It does not apply to sections, API
  references, or FAQ pages.
- Several pages can have the same alias. Normal ranking and the product filter
  decide the order.

## Agent Checklist

Before finishing a docs content change, scan for these issues:

- Unclosed or misaligned `:::` fences.
- Consecutive code blocks that should be code tabs, or code tabs split by prose.
- Accordion tags that are unclosed, nested in lists, or missing version anchors.
- `PlatformStructured` or `PlatformInline` nested below top-level page flow.
- Images, callouts, or code blocks after a list marker that are not aligned to
  the list content column.
- Block syntax inside table cells.
- Legacy JSX or raw HTML that should be Markdown, directive, tabs, or platform
  blocks.

For substantial `content/docs` edits, run `bun run types:check` before handoff.

## HTTP method presentation

English REST articles may declare `httpMethod` for one operation, or an
`httpMethods` map keyed by existing heading fragments for multiple operations.
These optional fields add colors and labels to existing navigation entries;
they do not add entries, folders, routes, redirects, or platform destinations.
Existing article headings, anchors, links, TOC, return links, and layout remain
unchanged. A complete HTTP message or curl example remains ordinary code.

A single existing method/URL declaration can use an explicit `http endpoint`
fence to display the method label and literal URL. Preserve its values and
copy output. Broadcast Streaming retains its original source presentation and
catalog visibility; this migration does not opt that retained content in.

Do not repeat the same method and URL in an endpoint heading and its request
frame. Keep the operation title and retain the original explicit heading ID
when replacing a redundant method/URL heading with a short caption.
