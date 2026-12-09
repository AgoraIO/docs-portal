import { describe, expect, it } from 'vitest';
import generated from '../../generated/api-page-navigation.json';
import { zhCNApiReferenceCards } from '../api-reference-cards-data.zh-cn';
import { resolveCnSdkPublication } from '../search/cn-sdk-publication.server';
import {
  type ApiPageNavigationIndex,
  resolveApiPageNavigation,
} from './page-navigation';

const index = generated as ApiPageNavigationIndex;
const catalogs = [
  ...new Set(Object.values(index.pages).map((page) => page.catalogHref)),
];
describe('all published Chinese product page destinations', () => {
  it.each(catalogs)(
    '%s preserves its product, catalog and current publication across every indexed source',
    (sourceCatalog) => {
      for (const page of Object.values(index.pages).filter(
        (page) => page.catalogHref === sourceCatalog,
      )) {
        const context = resolveApiPageNavigation(
          index,
          page.url,
          page.sourcePath,
          {
            schemaVersion: 1,
            sourcePath: page.sourcePath,
            fingerprint: page.fingerprint,
            documentId: page.documentId,
          },
          page.productId,
          resolveCnSdkPublication,
        );
        expect(context.state, page.url).toBe('ready');
        for (const [catalog, target] of Object.entries(context.targets)) {
          const actual = index.pages[target.url];
          expect(actual, target.url).toBeDefined();
          expect(actual.productId).toBe(page.productId);
          expect(actual.catalogHref).toBe(catalog);
          expect(resolveCnSdkPublication(target.url).searchable).toBe(true);
          expect(resolveCnSdkPublication(target.url).version).toBe(
            resolveCnSdkPublication(catalog).version,
          );
          expect(target.version).toBe(actual.version);
        }
      }
    },
  );
  it('has page coverage for every published local SDK catalog', () => {
    for (const entry of zhCNApiReferenceCards.all.filter(
      (entry) =>
        entry.apiType !== 'restful-api' && entry.href.startsWith('/zh-CN/'),
    ))
      expect(
        Object.values(index.pages).some(
          (page) => page.catalogHref === entry.href,
        ),
        entry.href,
      ).toBe(true);
  });
});
