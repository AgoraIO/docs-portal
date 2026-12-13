import { SDK_PRODUCTS_BY_DOCS_PRODUCT } from './english-sdk-scope';
import { FAQ_ALL_PRODUCTS, faqProducts } from './faq-data';
import { compactSearchText, tokenizeSearchText } from './search-normalization';

// Use the public product picker and the provider's product IDs. Page names
// and historical aliases are supplied by the published document index.
const names = [
  ...faqProducts.filter((name) => name !== FAQ_ALL_PRODUCTS),
  ...Object.keys(SDK_PRODUCTS_BY_DOCS_PRODUCT),
  ...Object.values(SDK_PRODUCTS_BY_DOCS_PRODUCT).flat(),
];
const productNames = new Set(names.map(compactSearchText));

export function isKnownProductIdentity(value: string) {
  return productNames.has(compactSearchText(value));
}

export function isProductLabel(value: string) {
  const terms = tokenizeSearchText(value);
  return (
    terms.length > 0 &&
    (names.some(
      (name) => tokenizeSearchText(name).join(' ') === terms.join(' '),
    ) ||
      (terms.length > 1 && /\s(?:sdk|cli)\??$/i.test(value.trim())))
  );
}
