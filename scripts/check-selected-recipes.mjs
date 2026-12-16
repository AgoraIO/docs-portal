import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Run on demand when curating the English gallery. The public Markdown index
// includes community projects omitted by the official-only recipes API.
export function checkSelectedRecipes(source, index) {
  const titles = new Map();
  for (const [, title, href] of index.matchAll(
    /^- \[(.+?)\]\((https:\/\/recipes\.agora\.io\/recipes\/[\w-]+)\/index\.md\)/gm,
  )) {
    if (titles.has(href) && titles.get(href) !== title)
      throw new Error(`Conflicting catalog titles for ${href}`);
    titles.set(href, title);
  }
  const issues = [];
  let checked = 0;
  for (const [card] of source.matchAll(/\{[^{}]*\bhref:\s*"[^"]+"[^{}]*\}/g)) {
    const href = /href:\s*"([^"]+)"/.exec(card)[1];
    if (new URL(href, 'https://docs.agora.io').hostname !== 'recipes.agora.io')
      continue;
    checked++;
    const title = /\btitle:\s*"([^"]+)"/.exec(card)?.[1];
    const expected = titles.get(href.replace(/\/$/, ''));
    if (!expected) issues.push(`Missing from catalog: ${href}`);
    else if (expected !== title)
      issues.push(`${href}: expected "${expected}", found "${title}"`);
  }
  if (
    !checked ||
    checked !== source.split('https://recipes.agora.io/recipes/').length - 1
  )
    throw new Error('Could not read every Recipes card');
  return { checked, issues };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const source = await readFile(
    new URL('../content/docs/en/api-reference/recipes.mdx', import.meta.url),
    'utf8',
  );
  const response = await fetch('https://recipes.agora.io/llms.txt');
  if (!response.ok) throw new Error(`Recipe catalog HTTP ${response.status}`);
  const { checked, issues } = checkSelectedRecipes(
    source,
    await response.text(),
  );
  console.log(
    `Checked ${checked} selected recipe titles. Found ${issues.length} issues.`,
  );
  for (const issue of issues) console.error(issue);
  if (issues.length) process.exitCode = 1;
}
