export const legacyOneToOneDocsRedirect = {
  source: '/doc/one-to-one-live/:path*{/}?',
  destination: '/solutions/one-to-one-live',
  statusCode: 301,
};

/** @param {string} path */
export function isLegacyOneToOneDocsPath(path) {
  return /^\/doc\/one-to-one-live(?:\/|$)/.test(path);
}

/** @param {string} path */
export function getLegacyOneToOneDocsSource(path) {
  return `${path}{.html}?{/}?`;
}
