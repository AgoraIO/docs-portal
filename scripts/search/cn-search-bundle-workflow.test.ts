import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { load } from 'js-yaml';
import { expect, it } from 'vitest';

const workflow = readFileSync('.github/workflows/cn-search-bundle.yml', 'utf8');
type Job = { steps: { id?: string; run?: string }[] };
const parsed = load(workflow) as {
  on: { pull_request: { branches: string[] } };
  permissions: { contents: string };
  jobs: { scope: Job; bundle: Job };
};

it('runs the read-only Chinese candidate check on pull requests to main', () => {
  expect(parsed.on.pull_request.branches).toContain('main');
  expect(parsed.on).not.toHaveProperty('pull_request_target');
  expect(parsed.permissions).toEqual({ contents: 'read' });
  expect(workflow).not.toMatch(/\bsecrets\s*[.[]|sync-cn\.ts promote/);
  const gate = parsed.jobs.bundle.steps.find((s) =>
    s.run?.includes('verify-cn-user-journeys.ts'),
  );
  expect(gate?.run).toContain('--records=dist/search/cn-records.json');
});

it('selects changes to Chinese publication, the build and search using Git', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cn-gate-'));
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.invalid',
        ...args,
      ],
      { cwd: directory, encoding: 'utf8' },
    ).trim();
  const run = parsed.jobs.scope.steps.find((s) => s.id === 'scope')?.run;
  expect(run).toBeTypeOf('string');
  try {
    git('init', '-q');
    git('commit', '--allow-empty', '-qm', 'base');
    for (const [file, expected] of [
      ['content/docs/en/only.mdx', 'false'],
      ['docs/report.md', 'false'],
      ['content/docs/zh-CN/api-reference/example/新 页面.mdx', 'true'],
      ['content/docs/zh-CN/api-reference/example/meta.json', 'true'],
      ['scripts/generate-static-docs-payload.worker.mjs', 'true'],
      ['src/lib/published-docs-routes.ts', 'true'],
      ['vite.config.ts', 'true'],
    ]) {
      const base = git('rev-parse', 'HEAD');
      mkdirSync(dirname(join(directory, file)), { recursive: true });
      writeFileSync(join(directory, file), 'changed');
      git('add', '--', file);
      git('commit', '-qm', 'example');
      const output = join(directory, 'output');
      writeFileSync(output, '');
      execFileSync('bash', ['-c', run!], {
        cwd: directory,
        env: {
          ...process.env,
          PULL_REQUEST: 'true',
          BASE_SHA: base,
          GITHUB_OUTPUT: output,
        },
      });
      expect(readFileSync(output, 'utf8').trim(), file).toBe(`run=${expected}`);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('runs the coverage, presentation and frozen replay regression contracts against the CI engine', () => {
  const contract = parsed.jobs.bundle.steps.find((step) =>
    step.run?.includes('src/lib/search/cn-search.integration.test.ts'),
  );
  for (const file of [
    'src/lib/search/cn-search-coverage.integration.test.ts',
    'src/lib/search/cn-search-content-coverage.test.ts',
    'src/lib/search/cn-published-metadata.test.ts',
    'src/lib/search/cn-search-strategy.test.ts',
    'scripts/search/replay-cn-regression.test.ts',
  ])
    expect(contract?.run).toContain(file);
  expect((contract as { env?: Record<string, string> })?.env).toMatchObject({
    MEILI_INTEGRATION_URL: 'http://127.0.0.1:7700',
  });
});
