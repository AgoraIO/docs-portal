import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  inspectFieldDestination,
  selectFieldCases,
} from './check-openapi-field-navigation.mjs';

function box(element: Element, top: number, height: number) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 24, y: top, width: 400, height }),
  );
}
beforeEach(() => {
  document.body.innerHTML =
    '<header data-testid="docs-shell-header"></header><section><div class="openapi-schema-field-row" data-openapi-schema-highlighted><span id="field"></span><code>parameters</code><div class="openapi-schema-field-description">A long source explanation.</div></div></section>';
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 900,
  });
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: 1440,
  });
  box(document.querySelector('header')!, 0, 131);
  box(document.querySelector('code')!, 167, 20);
  box(document.querySelector('.openapi-schema-field-description')!, 207, 1800);
});
afterEach(() => vi.restoreAllMocks());
it('accepts a long explanation when its field name and beginning are visible', () => {
  expect(inspectFieldDestination('field')).toMatchObject({
    passed: true,
    nameVisible: true,
    descriptionVisible: true,
  });
});
it('rejects the observed centered long row whose name is above the viewport', () => {
  box(document.querySelector('code')!, -415, 20);
  box(document.querySelector('.openapi-schema-field-description')!, -375, 1800);
  expect(inspectFieldDestination('field')).toMatchObject({
    passed: false,
    nameVisible: false,
    descriptionVisible: false,
  });
});
it('rejects names hidden under the measured sticky header', () => {
  box(document.querySelector('code')!, 61, 20);
  expect(inspectFieldDestination('field').passed).toBe(false);
});
it('rejects a collapsed ancestor or duplicate destination IDs', () => {
  document.querySelector('section')!.hidden = true;
  expect(inspectFieldDestination('field').passed).toBe(false);
  document.querySelector('section')!.hidden = false;
  document.body.insertAdjacentHTML('beforeend', '<span id="field"></span>');
  expect(inspectFieldDestination('field')).toMatchObject({
    passed: false,
    matches: 2,
  });
});
it('runs the field browser gate in the real Vercel API quality step', () => {
  const workflow = load(
    readFileSync('.github/workflows/vercel-deploy.yml', 'utf8'),
  ) as { jobs: Record<string, { steps: { id?: string; run?: string }[] }> };
  const step = Object.values(workflow.jobs)
    .flatMap((job) => job.steps ?? [])
    .find((step) => step.id === 'api-browser');
  expect(step?.run).toMatch(
    /^\s*bun run qa:api:fields --region "\$VITE_DOCS_REGION" --root \.vercel\/output\/static\s*$/m,
  );
});

it('rejects an empty regional proof or an unexplained omitted case', () => {
  expect(() => selectFieldCases({ cases: [] }, 'cn')).toThrow('No field');
  expect(() =>
    selectFieldCases(
      {
        cases: [
          { page: '/a', path: 'field' },
          { page: '/b', path: 'field', regions: ['cn'] },
        ],
      },
      'global',
    ),
  ).toThrow('explicit reason');
});

it('fails closed without a real visible header measurement', () => {
  const header = document.querySelector('header')!;
  header.remove();
  expect(inspectFieldDestination('field')).toMatchObject({
    passed: false,
    headerValid: false,
  });
  document.body.prepend(header);
  box(header, 0, 0);
  expect(inspectFieldDestination('field')).toMatchObject({
    passed: false,
    headerValid: false,
  });
  box(header, 0, 131);
  header.hidden = true;
  expect(inspectFieldDestination('field')).toMatchObject({
    passed: false,
    headerValid: false,
  });
});
