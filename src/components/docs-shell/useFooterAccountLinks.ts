import { useSyncExternalStore } from 'react';
import { redactSearchQuery } from '@/lib/analytics/measurement-privacy';
import { subscribeToLocationChange } from '@/lib/location-change';

const campaignFields = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
];
const consentEvent = 'agora:marketing-consent';

function subscribe(onChange: () => void) {
  const unsubscribe = subscribeToLocationChange(onChange);
  window.addEventListener(consentEvent, onChange);
  window.addEventListener('pageshow', onChange);
  return () => {
    unsubscribe();
    window.removeEventListener(consentEvent, onChange);
    window.removeEventListener('pageshow', onChange);
  };
}

// null suppresses the referrer. An empty string shares just the browser origin.
// Only a positive marketing grant permits campaign values.
function accountSearch() {
  if (
    navigator.doNotTrack === '1' ||
    Reflect.get(window, 'doNotTrack') === '1' ||
    Reflect.get(navigator, 'globalPrivacyControl') === true
  )
    return null;
  const site = window as Window & {
    AgoraCookieConsent?: { getMarketingConsent?: () => unknown };
  };
  try {
    const granted = site.AgoraCookieConsent?.getMarketingConsent?.();
    if (granted === false) return null;
    if (granted !== true) return '';
  } catch {
    return '';
  }

  const incoming = new URLSearchParams(window.location.search);
  const campaign = new URLSearchParams();
  for (const key of campaignFields) {
    // Use the first value, including when it is empty. Never copy arbitrary query keys.
    const value = incoming.get(key)?.trim();
    if (
      value &&
      !/[;\p{Cc}\uFFFD]|%[a-f\d]{2}/iu.test(value) &&
      redactSearchQuery(value) === value
    ) {
      campaign.set(key, value);
    }
  }
  return campaign.toString();
}

const noReferrer = () => null;
const noSubscription = () => () => {};

export function useFooterAccountLinks(english: boolean) {
  const query = useSyncExternalStore(
    english ? subscribe : noSubscription,
    english ? accountSearch : noReferrer,
    noReferrer,
  );
  return (link: { href: string; accountAction?: boolean }) => {
    if (!link.accountAction || query === null) {
      return { href: link.href, rel: 'noopener noreferrer' };
    }
    // Let the browser identify the referring site without exposing a path or search.
    return {
      href: query ? `${link.href}?${query}` : link.href,
      rel: 'noopener',
      referrerPolicy: 'strict-origin' as const,
    };
  };
}
