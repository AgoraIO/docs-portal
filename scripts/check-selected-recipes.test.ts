import { expect, it } from 'vitest';
import { checkSelectedRecipes } from './check-selected-recipes.mjs';

const url = 'https://recipes.agora.io/recipes/';
const cards = `
  { href: "/en/guide", title: "Guide" },
  { href: "https://github.com/example/repo", title: "Example" },
  { href: "${url}mobile", title: "Mobile" },
  { href: "${url}web", title: "Web" }
`;

it('checks only selected catalog URLs, regardless of catalog order or repeated links', () => {
  const index = `- [Web](${url}web/index.md)
- [Extra](${url}extra/index.md)
- [Mobile](${url}mobile/index.md)
- [Web](${url}web/index.md)`;
  expect(checkSelectedRecipes(cards, index)).toEqual({
    checked: 2,
    issues: [],
  });
});

it('reports missing and renamed entries without matching a similar title', () => {
  const index = `- [Web](${url}mobile/index.md)`;
  expect(checkSelectedRecipes(cards, index).issues).toEqual([
    `${url}mobile: expected "Web", found "Mobile"`,
    `Missing from catalog: ${url}web`,
  ]);
  expect(() =>
    checkSelectedRecipes(cards, `${index}\n- [Other](${url}mobile/index.md)`),
  ).toThrow('Conflicting');
  expect(() =>
    checkSelectedRecipes(
      cards
        .replace('href: "', 'url: "')
        .replace('href: "' + url, 'url: "' + url),
      index,
    ),
  ).toThrow('every Recipes card');
});
