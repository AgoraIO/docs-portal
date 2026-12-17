import { execFileSync } from 'node:child_process';
import { hash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { load } from 'js-yaml';
import { expect, it } from 'vitest';
import { download, previousRelease } from './global-asset-history.mjs';

const repository = { full_name: 'AgoraIO/docs-portal' };
const revision = 'a'.repeat(40);
const now = Date.now();
const time = (seconds: number) => new Date(now - seconds * 1000).toISOString();
const release = {
  id: 2,
  run_attempt: 1,
  workflow_id: 77,
  path: '.github/workflows/vercel-deploy.yml',
  head_branch: 'release/prod',
  repository,
  head_repository: repository,
  head_sha: revision,
  event: 'push',
  status: 'completed',
  conclusion: 'success',
  updated_at: time(90),
};
const current = {
  ...release,
  id: 3,
  status: 'in_progress',
  updated_at: time(0),
};
const older = { ...release, id: 1, updated_at: time(300) };

function history(runs: (typeof release)[], skip = false) {
  return (path: string) => {
    if (path.includes('event=workflow_dispatch'))
      return { total_count: 0, workflow_runs: [] };
    if (path.includes('event=push'))
      return { total_count: runs.length, workflow_runs: runs };
    const skipped = skip && path.startsWith('runs/2/');
    return {
      jobs: [
        {
          name: 'Deploy Production to Vercel',
          conclusion: skipped ? 'failure' : 'success',
          steps: [
            {
              name: 'Deploy prebuilt output',
              conclusion: skipped ? 'skipped' : 'success',
              started_at: time(path.startsWith('runs/2/') ? 100 : 310),
            },
          ],
        },
      ],
    };
  };
}

it('selects by publication order and only passes a proven pre-publish failure', () => {
  expect(previousRelease(3, history([older, current, release]))).toBe(release);
  expect(
    previousRelease(
      3,
      history([older, current, { ...release, conclusion: 'failure' }], true),
    ),
  ).toBe(older);
  expect(
    previousRelease(
      3,
      history([current, { ...older, run_attempt: 2, updated_at: time(50) }]),
    ).id,
  ).toBe(1);
});

it.each([
  { event: 'pull_request' },
  { head_branch: 'main' },
  { head_repository: { full_name: 'other/repo' } },
  { repository: { full_name: 'other/repo' } },
  { path: 'preview.yml' },
  { workflow_id: 78 },
  { status: 'in_progress' },
  { conclusion: 'failure' },
  { conclusion: 'cancelled' },
  { updated_at: time(300) },
])('rejects uncertain or untrusted history %o', (override) => {
  expect(() =>
    previousRelease(3, history([older, { ...release, ...override }, current])),
  ).toThrow();
});

it('seeds on a first run, expired history or a retry without guessing an older release', () => {
  expect(() => previousRelease(3, history([current]))).toThrow();
  expect(() =>
    previousRelease(3, history([{ ...current, run_attempt: 2 }, release])),
  ).toThrow();
  expect(() =>
    previousRelease(
      3,
      history([current, { ...release, updated_at: time(8 * 86400) }]),
    ),
  ).toThrow();
});

it('pins the attempt, artifact digest and release SHA without extracting files', () => {
  const root = mkdtempSync(join(tmpdir(), 'release-'));
  try {
    const file = 'global-assets.json';
    const payload = { revision };
    writeFileSync(join(root, file), JSON.stringify(payload));
    const zip = execFileSync('zip', ['-q', '-', file], { cwd: root });
    rmSync(join(root, file));
    const artifact = {
      id: 123,
      name: 'global-assets-1',
      digest: `sha256:${hash('sha256', zip)}`,
      size_in_bytes: zip.length,
      expired: false,
    };
    const request = (path: string) => {
      if (path === 'artifacts/123/zip') return zip;
      if (path === 'runs/2/artifacts?name=global-assets-1')
        return Buffer.from(JSON.stringify({ artifacts: [artifact] }));
      return Buffer.from(
        JSON.stringify(history([current, release, older])(path)),
      );
    };
    expect(download(root, 3, request)).toEqual(payload);
    expect(() => readFileSync(join(root, file))).toThrow();
    artifact.digest = 'invalid';
    expect(() => download(root, 3, request)).toThrow(/Archive mismatch/);
    artifact.expired = true;
    expect(() => download(root, 3, request)).toThrow(/manifest/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it('captures before deployment and uploads only on publication, outside previews', () => {
  const { jobs } = load(
    readFileSync('.github/workflows/vercel-deploy.yml', 'utf8'),
  ) as {
    jobs: Record<
      string,
      {
        steps: { name: string; if?: string; with?: Record<string, unknown> }[];
        concurrency: { queue: string };
      }
    >;
  };
  expect(JSON.stringify(jobs['deploy-preview'])).not.toContain('global-assets');
  const job = jobs['deploy-production'];
  expect(job.concurrency.queue).toBe('max');
  const names = job.steps.map((step) => step.name);
  const deploy = names.indexOf('Deploy prebuilt output');
  expect(job.steps[deploy - 1].if).toContain(
    "vars.DOCS_DISABLE_ASSET_CONTINUITY != 'true'",
  );
  expect(job.steps[deploy - 1].if).toContain('refs/heads/release/prod');
  const save = job.steps[deploy + 1];
  expect(save.if).toBe("steps.global-assets.outputs.captured == 'true'");
  expect(save.with?.path).toMatch(/runner\.temp \}\}\/global-assets\.json$/);
  expect(save.with?.['retention-days']).toBe(7);
});
