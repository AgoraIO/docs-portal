/** Fumadocs bundler mode pads removed frontmatter; runtime mode does not. */
export function normalizeApiSourceForFingerprint(value: unknown) {
  return String(value)
    .replace(/\r\n?/g, '\n')
    .replace(/^(?:[\t ]*\n)+/, '')
    .replace(/(?:\n[\t ]*)+$/, '');
}
