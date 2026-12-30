import { getPlatformLabel, type PlatformKey } from './platforms/registry';
import { getAppBranding } from './shared';

export type SeoContext = {
  product?: string;
  edition?: string;
  apiVersion?: string;
  repeated?: boolean;
  override?: string;
};

function includesLabel(title: string, label: string) {
  const words = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9+#]+/g, ' ')
      .trim();
  return ` ${words(title)} `.includes(` ${words(label)} `);
}

/** Return an unbranded label. Only the head renderer adds the site suffix. */
export function englishSeoTitle(
  title: string,
  context?: SeoContext,
  platform?: PlatformKey,
  isFaq = false,
) {
  const override = context?.override?.replace(/\s+/g, ' ').trim();
  const brand = getAppBranding('en').name;
  const parts = (override || title)
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part && part.toLowerCase() !== brand.toLowerCase());
  let label = parts.join(' | ') || brand;
  if (label === brand) return label;
  if (!override) label = qualifyTask(label, context);
  if (!platform) return label;
  const name = getPlatformLabel(platform, 'en');
  if (includesLabel(label, name)) return label;
  return isFaq ? qualify(label, name) : `${name} | ${label}`;
}

function qualifyTask(label: string, context?: SeoContext) {
  // Prefix short, generic task names only. Never infer a product from a URL slug.
  const product = context?.edition ?? context?.product;
  if (
    !context?.edition &&
    context?.apiVersion &&
    !includesLabel(label, context.apiVersion)
  ) {
    const prefix =
      product && !includesLabel(label, product)
        ? `${product} ${context.apiVersion}`
        : context.apiVersion;
    return `${prefix} | ${label}`;
  }
  if (
    context?.edition &&
    /^platform release notes$/i.test(label) &&
    / platform$/i.test(context.edition)
  ) {
    label = 'Release notes';
  }
  if (
    product &&
    /^(pricing|release notes|quickstart|downloads|authentication|status codes)$/i.test(
      label,
    )
  ) {
    label = `${product} ${/^quickstart$/i.test(label) ? label : label.toLowerCase()}`;
  } else if (context?.edition && !includesLabel(label, context.edition)) {
    label = qualify(label, context.edition);
  } else if (
    !context?.edition &&
    context?.repeated &&
    product &&
    !includesLabel(label, product)
  ) {
    label += ` | ${product}`;
  }
  return label;
}

function qualify(label: string, qualifier: string) {
  const separator = /\bfor\b|[?|]/i.test(label) ? ' | ' : ' for ';
  return label + separator + qualifier;
}
