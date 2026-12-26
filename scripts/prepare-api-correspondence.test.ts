import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareApiCorrespondence } from './prepare-api-correspondence.mjs';

const repo = process.cwd();
const scripts = JSON.parse(
  readFileSync(path.join(repo, 'package.json'), 'utf8'),
).scripts as Record<string, string>;

afterEach(() => vi.unstubAllEnvs());

describe('API correspondence preparation at build/dev entrances', () => {
  it.each(['dev', 'build:static', 'build:service'])(
    '%s skips Chinese generation for a Global build before any writes',
    (command) => {
      const first = scripts[command].split(' && ')[0];
      const [, name, ...args] = first.match(/^bun run (\S+)(.*)$/) ?? [];
      expect(name).toBeTruthy();
      const entry = scripts[name].split(' ');
      const fixture = mkdtempSync(path.join(tmpdir(), 'api-prepare-global-'));
      try {
        const result = spawnSync(
          process.execPath,
          [
            path.resolve(repo, entry[1]),
            ...entry.slice(2),
            ...args.join('').trim().split(/\s+/).filter(Boolean),
          ],
          {
            cwd: fixture,
            env: { ...process.env, VITE_DOCS_REGION: 'global' },
            encoding: 'utf8',
            timeout: 10_000,
          },
        );
        expect(result.status, result.stderr).toBe(0);
        expect(result.stdout).toMatch(/Skipping.*global/i);
        expect(existsSync(path.join(fixture, 'node_modules'))).toBe(false);
      } finally {
        rmSync(fixture, { recursive: true, force: true });
      }
    },
  );

  it('generates for CN and propagates generation failures', async () => {
    vi.stubEnv('VITE_DOCS_REGION', 'cn');
    const generate = vi.fn().mockResolvedValue(undefined);
    await prepareApiCorrespondence({ generate });
    expect(generate).toHaveBeenCalledOnce();
    generate.mockRejectedValue(new Error('stale source'));
    await expect(prepareApiCorrespondence({ generate })).rejects.toThrow(
      'stale source',
    );
  });

  it('uses mode-specific env files, with the shell region taking precedence', async () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'api-prepare-env-'));
    const generate = vi.fn().mockResolvedValue(undefined);
    vi.stubEnv('VITE_DOCS_REGION', undefined);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      writeFileSync(path.join(fixture, '.env'), 'VITE_DOCS_REGION=cn\n');
      writeFileSync(
        path.join(fixture, '.env.development.local'),
        'VITE_DOCS_REGION=global\n',
      );
      await prepareApiCorrespondence({
        cwd: fixture,
        mode: 'development',
        generate,
      });
      expect(generate).not.toHaveBeenCalled();
      await prepareApiCorrespondence({
        cwd: fixture,
        mode: 'production',
        generate,
      });
      expect(generate).toHaveBeenCalledOnce();
      generate.mockClear();
      vi.stubEnv('VITE_DOCS_REGION', 'global');
      await prepareApiCorrespondence({
        cwd: fixture,
        mode: 'production',
        generate,
      });
      expect(generate).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
      rmSync(fixture, { recursive: true, force: true });
    }
  });

  it.each(['', 'invalid'])(
    'defaults to Global or rejects invalid region %j without generation',
    async (region) => {
      vi.stubEnv('VITE_DOCS_REGION', region);
      const generate = vi.fn();
      if (region)
        await expect(prepareApiCorrespondence({ generate })).rejects.toThrow(
          'Unsupported VITE_DOCS_REGION',
        );
      else await prepareApiCorrespondence({ generate });
      expect(generate).not.toHaveBeenCalled();
    },
  );

  it('keeps explicit Chinese generate/check maintenance commands available', () => {
    expect(scripts['api:correspondence:generate']).toBe(
      'node scripts/generate-api-correspondence.mjs',
    );
    expect(scripts['api:correspondence:check']).toBe(
      'node scripts/generate-api-correspondence.mjs --check',
    );
  });
});
