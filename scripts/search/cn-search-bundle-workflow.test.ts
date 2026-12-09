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
import { runInNewContext } from 'node:vm';
import { load } from 'js-yaml';
import { expect, it } from 'vitest';

const workflow = readFileSync('.github/workflows/cn-search-bundle.yml', 'utf8');
type Job = {
  steps: {
    id?: string;
    run?: string;
    uses?: string;
    with?: { ref?: string };
  }[];
};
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

function resolveBundleRef(eventName: string, sha: string, revision = '') {
  const checkout = parsed.jobs.bundle.steps.find((step) =>
    step.uses?.startsWith('actions/checkout@'),
  );
  const expression = checkout?.with?.ref;
  if (typeof expression !== 'string') {
    throw new Error('The CN bundle checkout must select a revision');
  }
  // The checkout expression uses the same boolean operators as JavaScript.
  return runInNewContext(expression.slice(3, -2), {
    inputs: { revision },
    github: {
      event_name: eventName,
      sha,
      event: { pull_request: { number: 1555 } },
    },
    format: (template: string, number: number) =>
      template.replace('{0}', String(number)),
  }) as string;
}

it('builds a PR merge candidate with verifier scripts added after the PR branched', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cn-bundle-checkout-'));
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
      { cwd: directory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim();
  const verifier = 'scripts/search/verify-cn-user-journeys.ts';
  try {
    git('init', '-q', '-b', 'main');
    git('commit', '--allow-empty', '-qm', 'base');
    git('branch', 'old-pr');
    mkdirSync(dirname(join(directory, verifier)), { recursive: true });
    writeFileSync(join(directory, verifier), 'export const verify = true;\n');
    git('add', '.');
    git('commit', '-qm', 'add verifier on target branch');
    git('checkout', '-q', 'old-pr');
    writeFileSync(join(directory, 'changed-guide.mdx'), 'PR content');
    git('add', '.');
    git('commit', '-qm', 'change docs on older branch');
    git('update-ref', 'refs/pull/1555/head', git('rev-parse', 'HEAD'));
    git('checkout', '-q', 'main');
    git('merge', '--no-ff', '-qm', 'PR merge candidate', 'old-pr');
    const mergeSha = git('rev-parse', 'HEAD');
    const buildRef = resolveBundleRef('pull_request', mergeSha);
    expect(git('show', `${buildRef}:${verifier}`)).toContain('verify = true');
    expect(git('show', `${buildRef}:changed-guide.mdx`)).toBe('PR content');
    expect(git('rev-parse', buildRef)).toBe(mergeSha);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it.each(['push', 'workflow_dispatch', 'workflow_call'])(
  'keeps the event revision and explicit release override for %s',
  (eventName) => {
    expect(resolveBundleRef(eventName, 'event-sha')).toBe('event-sha');
    expect(resolveBundleRef(eventName, 'event-sha', 'release-sha')).toBe(
      'release-sha',
    );
  },
);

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

it('runs the rendered OpenAPI field/index/query contract against the CI engine', () => {
  const step = parsed.jobs.bundle.steps.find((step) =>
    step.run?.includes('src/lib/search/cn-search.integration.test.ts'),
  );
  expect(step?.run).toContain(
    'src/lib/search/openapi-field-search.integration.test.tsx',
  );
});
