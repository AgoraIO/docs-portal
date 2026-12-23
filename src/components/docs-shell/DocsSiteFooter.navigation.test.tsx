import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { DocsSiteFooter } from './DocsSiteFooter';

it('links the English footer directly to Use Cases and Customers', () => {
  render(<DocsSiteFooter locale="en" />);
  const footer = within(screen.getByTestId('docs-site-footer'));
  for (const [name, href] of [
    ['Use Cases', 'https://www.agora.io/en/use-cases/'],
    ['Customers', 'https://www.agora.io/en/case-studies/'],
  ]) {
    expect(footer.getByRole('link', { name })).toHaveAttribute('href', href);
  }
  expect(
    footer.queryByRole('link', { name: /^(Solutions|Success Stories)$/ }),
  ).toBeNull();
});
