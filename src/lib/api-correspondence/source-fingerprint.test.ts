import { expect, it } from 'vitest';
import { normalizeApiSourceForFingerprint } from './source-fingerprint';

it('treats frontmatter padding and newline conventions identically across compilers', () => {
  const body =
    '<a id="toc_publishnsubscribe"></a>\n\n## API\n\n```java\nint method();\n```';
  expect(normalizeApiSourceForFingerprint(`\n\n${body}\n`)).toBe(
    normalizeApiSourceForFingerprint(`${'\n'.repeat(12)}${body}\n\n`),
  );
  expect(normalizeApiSourceForFingerprint(body.replaceAll('\n', '\r\n'))).toBe(
    body,
  );
});
it('retains semantically relevant indentation, code values and inner spacing', () => {
  expect(normalizeApiSourceForFingerprint('\n    int x;\n')).toBe('    int x;');
  expect(normalizeApiSourceForFingerprint('int x;\n\nint y;')).not.toBe(
    normalizeApiSourceForFingerprint('int x;\nint y;'),
  );
});
