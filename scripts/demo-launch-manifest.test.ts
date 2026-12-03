import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('publishes the same launch timestamp on restarts and leaves unlaunched environments inactive', () => {
  const root = mkdtempSync(join(tmpdir(), 'demo-launch-'));
  const launchedAt = '2026-12-15T10:00:00+08:00';
  const run = (time: string) =>
    spawnSync('sh', ['docker/40-demo-launches.sh'], {
      env: {
        ...process.env,
        DOCS_WEB_ROOT: root,
        IM_WEB_DEMO_LAUNCHED_AT: time,
      },
      encoding: 'utf8',
    });
  try {
    expect(run('').status).toBe(0);
    expect(
      JSON.parse(readFileSync(join(root, '__demo-launches.json'), 'utf8')),
    ).toEqual({ 'im-web-demo': null });
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(run(launchedAt).status).toBe(0);
      expect(
        JSON.parse(readFileSync(join(root, '__demo-launches.json'), 'utf8')),
      ).toEqual({ 'im-web-demo': launchedAt });
    }
    expect(run('invalid"json').status).not.toBe(0);
    expect(run(`${launchedAt}\n`).status).not.toBe(0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
