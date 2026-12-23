import { describe, expect, it } from 'vitest';
import { publicPath } from './public-path';

describe('publicPath', () => {
  it('keeps default deployments at the root', () => {
    expect(publicPath('/en/ai')).toBe('/en/ai');
  });

  it('mounts local links and assets once and preserves search and hash', () => {
    const base = '/docs-portal/';
    expect(publicPath('/en/ai?version=1#intro', base)).toBe(
      '/docs-portal/en/ai?version=1#intro',
    );
    expect(publicPath('/__static/docs/en/ai/index.json', base)).toBe(
      '/docs-portal/__static/docs/en/ai/index.json',
    );
    for (const path of [
      '#intro',
      '../sdk',
      'https://agora.io',
      '//cdn.agora.io',
      '/docs-portal/en/ai',
    ]) {
      expect(publicPath(path, base)).toBe(path);
    }
  });
});
