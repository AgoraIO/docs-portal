import { execFileSync } from 'node:child_process';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

type WorkflowStep = {
  id?: string;
  'continue-on-error'?: boolean;
  env?: Record<string, string>;
  if?: string;
  name?: string;
  run?: string;
  uses?: string;
  with?: Record<string, unknown>;
};

type VercelDeployWorkflow = {
  jobs: {
    'deploy-preview': {
      steps: WorkflowStep[];
    };
    'deploy-production': {
      steps: WorkflowStep[];
    };
  };
};

const workflowPath = resolve('.github/workflows/vercel-deploy.yml');

async function previewSteps(): Promise<WorkflowStep[]> {
  const workflow = load(
    await readFile(workflowPath, 'utf8'),
  ) as VercelDeployWorkflow;

  return workflow.jobs['deploy-preview'].steps;
}

async function productionSteps(): Promise<WorkflowStep[]> {
  const workflow = load(
    await readFile(workflowPath, 'utf8'),
  ) as VercelDeployWorkflow;

  return workflow.jobs['deploy-production'].steps;
}

function stepIndex(steps: WorkflowStep[], name: string): number {
  return steps.findIndex((step) => step.name === name);
}

describe('Vercel deployment workflow', () => {
  it('sets the same asset policy after static output checks on both Global deploy paths', async () => {
    const preview = await previewSteps();
    for (const steps of [preview, await productionSteps()]) {
      const index = stepIndex(steps, 'Set Global asset cache headers');
      expect(index).toBeGreaterThan(stepIndex(steps, 'Verify Vercel output'));
      expect(index).toBeLessThan(stepIndex(steps, 'Deploy prebuilt output'));
      expect(steps[index].run).toBe('node scripts/set-asset-cache-headers.mjs');
      expect(steps[index].if).toBe(
        steps === preview
          ? "steps.preview-context.outputs.should_deploy == 'true' && steps.vercel-config.outputs.path == 'vercel.json'"
          : undefined,
      );
    }
  });

  it('limits cache headers to fingerprinted JS and CSS hits without moving redirects or errors', async () => {
    const cwd = await mkdtemp(resolve(tmpdir(), 'asset-headers-'));
    const path = resolve(cwd, '.vercel/output/config.json');
    const run = () =>
      execFileSync(
        process.execPath,
        [resolve('scripts/set-asset-cache-headers.mjs')],
        {
          cwd,
          stdio: 'pipe',
        },
      );
    const redirect = {
      src: '^/old$',
      status: 301,
      headers: { Location: '/new' },
    };
    const errors = [
      { handle: 'error' },
      { src: '^/.*$', status: 404, dest: '/404.html' },
    ];
    try {
      await mkdir(dirname(path), { recursive: true });
      for (const tail of [errors, []]) {
        const input = {
          version: 3,
          routes: [redirect, ...tail],
          overrides: {},
        };
        await writeFile(path, JSON.stringify(input));
        run();
        const output = JSON.parse(await readFile(path, 'utf8'));
        const rule = output.routes[2];
        expect(output).toEqual({
          ...input,
          routes: [redirect, { handle: 'hit' }, rule, ...tail],
        });
        expect(rule).toEqual({
          src: expect.any(String),
          methods: ['GET', 'HEAD'],
          headers: {
            'Cache-Control':
              'public, max-age=60, s-maxage=3600, must-revalidate',
            'Vercel-CDN-Cache-Control': 'public, max-age=3600',
          },
          continue: true,
        });
        const pattern = new RegExp(rule.src);
        expect('/assets/index-A1_B-c9D.js').toMatch(pattern);
        expect('/assets/app.min-abcdef12.css').toMatch(pattern);
        for (const url of [
          '/assets/app.js',
          '/assets/app-abcdef1.css',
          '/assets/app-abcdef123.js',
          '/assets/app-abcdef12.js.map',
          '/assets/app-abcdef12.json',
          '/assets/nested/app-abcdef12.js',
          '/api/app-abcdef12.js',
          '/en/introduction',
          '/en/introduction.md',
        ]) {
          expect(url).not.toMatch(pattern);
        }
        expect(run).toThrow(/existing hit rules/);
        expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(output);
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it('selects the CN config only for CN previews and uses it for build and deploy', async () => {
    const steps = await previewSteps();
    const selectIndex = stepIndex(steps, 'Select Vercel configuration');
    expect(selectIndex).toBeGreaterThanOrEqual(0);
    const select = steps[selectIndex];
    expect(select.id).toBe('vercel-config');
    expect(select.env?.DOCS_REGION).toContain("'global'");
    const selectRun = select.run;
    if (!selectRun) throw new Error('Missing Vercel config selection script');
    const directory = await mkdtemp(resolve(tmpdir(), 'vercel-region-'));
    try {
      for (const region of ['cn', 'global']) {
        const output = resolve(directory, region);
        execFileSync('bash', ['-eu', '-c', selectRun], {
          env: { ...process.env, DOCS_REGION: region, GITHUB_OUTPUT: output },
        });
        expect(await readFile(output, 'utf8')).toBe(
          `path=${region === 'cn' ? 'vercel.cn.json' : 'vercel.json'}\n`,
        );
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
    for (const name of ['Build with Vercel', 'Deploy prebuilt output']) {
      expect(steps[stepIndex(steps, name)].run).toMatch(
        /--local-config="\$\{\{ steps\.vercel-config\.outputs\.path \}\}"/,
      );
      const production = await productionSteps();
      expect(production[stepIndex(production, name)].run).toContain(
        '--local-config=vercel.json',
      );
    }
  });

  it('checks English search on stacked PRs using repository data', async () => {
    const workflow = load(
      await readFile('.github/workflows/english-search-pr.yml', 'utf8'),
    ) as {
      on: { pull_request: { branches?: string[] } };
      jobs: Record<string, { steps: WorkflowStep[] }>;
    };
    expect(workflow.on.pull_request.branches).toBeUndefined();
    const steps = Object.values(workflow.jobs).flatMap((job) => job.steps);
    const tests = steps.find((step) => step.run?.includes('vitest run'));
    expect(tests?.run).toContain('golden-search-*.test.ts');
    expect(tests?.run).toContain('DocsSearchDialog.test.tsx');
    expect(tests?.['continue-on-error']).toBeUndefined();
    expect(JSON.stringify(workflow.jobs)).not.toMatch(
      /ALGOLIA_[A-Z_]*(?:KEY|APP_ID)|search:(?:sync|replay)|replay-algolia-search\.ts|check-english-search-ui\.ts/,
    );
    expect(JSON.stringify(await previewSteps())).not.toMatch(
      /search:(?:sync|replay)|gh workflow run global-search\.yml/,
    );
  });

  it('uses the last confirmed publication, including a sync followed by a failing replay', async () => {
    const workflow = load(
      await readFile('.github/workflows/global-search-monitor.yml', 'utf8'),
    ) as { jobs: Record<string, { needs?: string; steps: WorkflowStep[] }> };
    const select = workflow.jobs.publication.steps.find(
      (step) => step.id === 'release',
    )?.run;
    expect(select).toBeDefined();
    const directory = await mkdtemp(resolve(tmpdir(), 'search-publication-'));
    const output = resolve(directory, 'output');
    const env = {
      ...process.env,
      GITHUB_STEP_SUMMARY: resolve(directory, 'summary'),
      GITHUB_OUTPUT: output,
      GITHUB_REPOSITORY: 'owner/docs',
      TRIGGER_SHA: '',
    };
    // The newest run failed before publishing. The previous one swapped the index, then failed its replay.
    const gh = `gh() {
      case "$2" in
        */runs?*page=1) printf '42\tnewer\n41\tpublished\n' ;;
        */runs/42/jobs*) echo false ;;
        */runs/41/jobs*) echo "$SWAPPED" ;;
      esac
    }
    export -f gh`;
    try {
      execFileSync('bash', ['-eu', '-c', `${gh}\n${select}`], {
        env: { ...env, SWAPPED: 'true' },
      });
      expect(await readFile(output, 'utf8')).toBe('sha=published\n');
      expect(() =>
        execFileSync('bash', ['-eu', '-c', `${gh}\n${select}`], {
          env: { ...env, SWAPPED: 'false' },
          stdio: 'pipe',
        }),
      ).toThrow();
      for (const [name, job] of Object.entries(workflow.jobs)) {
        if (name === 'publication') continue;
        expect(job.needs).toBe('publication');
        expect(job.steps[0].with?.ref).toBe(
          '${{ needs.publication.outputs.sha }}',
        );
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('keeps a successful publication from an earlier attempt on another jobs page', () => {
    // The latest attempt and the first page of jobs contain no successful sync.
    const history = `gh() {
      case "$2" in
        */runs?*page=1) printf '42\\tretried\\n41\\tolder\\n' ;;
        */runs/42/jobs*)
          echo false
          if [[ "$2" == *filter=all* && " $* " == *" --paginate "* ]]; then
            echo true
          fi ;;
        */runs/41/jobs*) echo true ;;
        *) return 2 ;;
      esac
    }
    export -f gh
    bash .github/scripts/last-global-search.sh`;
    expect(
      execFileSync('bash', ['-eu', '-c', history], {
        encoding: 'utf8',
        env: { ...process.env, GITHUB_REPOSITORY: 'owner/docs' },
      }).trim(),
    ).toBe('retried');
  });

  it('keeps search dispatch and indexing credentials out of Vercel deployments', async () => {
    const deploy = await readFile(workflowPath, 'utf8');
    expect(deploy).not.toMatch(
      /global-search\.yml|actions: write|ALGOLIA_ADMIN_API_KEY|search:(sync|replay)/,
    );
    expect(
      stepIndex(await productionSteps(), 'Deploy prebuilt output'),
    ).toBeGreaterThan(0);
  });

  it('only schedules changed, deployed English releases when explicitly enabled', async () => {
    const workflow = load(
      await readFile('.github/workflows/global-search-schedule.yml', 'utf8'),
    ) as {
      on: Record<string, unknown>;
      jobs: { 'schedule-search': { if: string; steps: WorkflowStep[] } };
    };
    expect(workflow.on).toEqual({ schedule: [{ cron: '0 18 * * *' }] });
    const job = workflow.jobs['schedule-search'];
    expect(job.if).toContain("vars.GLOBAL_SEARCH_SCHEDULE_ENABLED == 'true'");
    const schedule = job.steps.find((step) => step.run)?.run;
    if (!schedule) throw new Error('Missing schedule script');
    const cwd = await mkdtemp(resolve(tmpdir(), 'search-schedule-'));
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
    async function commit(path: string) {
      const file = resolve(cwd, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, 'update');
      git('add', path);
      git(
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.com',
        '-c',
        'commit.gpgsign=false',
        'commit',
        '-qm',
        'update',
      );
      return git('rev-parse', 'HEAD');
    }
    try {
      git('init', '-q');
      await mkdir(resolve(cwd, '.github/scripts'), { recursive: true });
      const script = '.github/scripts/last-global-search.sh';
      await copyFile(script, resolve(cwd, script));
      const published = await commit('content/docs/en/old.mdx');
      const cn = await commit('content/docs/zh-CN/new.mdx');
      const cnApi = await commit('content/openapi/rtc/rest.zh-CN.yaml');
      const legacy = await commit('content/openapi/speech-to-text/v7.yaml');
      const speechEn = await commit(
        'content/openapi/speech-to-text/v7.en.yaml',
      );
      const en = await commit('content/docs/en/new.mdx');
      const api = await commit('content/openapi/rtc/rest.en.yaml');
      const mocks = `
        gh() {
          case "$1 $2" in
            "api "*/branches/*) echo "$RELEASE" ;;
            "api "*/workflows/vercel-deploy.yml/*) echo 12 ;;
            "api "*/runs/12/jobs*) echo "$DEPLOYED" ;;
            "api "*/workflows/global-search.yml/*head_sha=*) echo "$ACTIVE" ;;
            "api "*/workflows/global-search.yml/*page=1) printf '10\\t%s\\n' "$PUBLISHED" ;;
            "api "*/workflows/global-search.yml/*page=2) return 0 ;;
            "api "*/runs/10/jobs*) echo true ;;
            "workflow run") echo "$*" ;;
            *) return 2 ;;
          esac
        }
        export -f gh
        git() { if [[ "$1" != fetch ]]; then command git "$@"; fi; }
      `;
      const run = (
        release: string,
        { deployed = 'true', active = 'false', prior = published } = {},
      ) =>
        execFileSync('bash', ['-eu', '-c', `${mocks}\n${schedule}`], {
          cwd,
          encoding: 'utf8',
          env: {
            ...process.env,
            GITHUB_STEP_SUMMARY: resolve(cwd, 'summary'),
            GITHUB_REPOSITORY: 'owner/docs',
            RELEASE: release,
            DEPLOYED: deployed,
            PUBLISHED: prior,
            ACTIVE: active,
          },
        }).trim();
      expect(run(published)).toBe('');
      expect(run(cn)).toBe('');
      expect(run(cnApi)).toBe('');
      expect(run(legacy, { prior: cnApi })).toBe('');
      expect(run(en, { deployed: 'false' })).toBe('');
      expect(run(en, { active: 'true' })).toBe('');
      for (const [sha, prior] of [
        [speechEn, legacy],
        [en, speechEn],
        [api, en],
      ]) {
        expect(run(sha, { prior })).toBe(
          `workflow run global-search.yml --ref release/prod -f release_sha=${sha} -f scheduled=true`,
        );
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it('rechecks queued automatic syncs without suppressing manual rebuilds', async () => {
    const workflow = load(
      await readFile('.github/workflows/global-search.yml', 'utf8'),
    ) as {
      on: { workflow_dispatch: { inputs: Record<string, unknown> } };
      permissions: Record<string, string>;
      jobs: { 'sync-search': { steps: WorkflowStep[] } };
    };
    expect(workflow.on.workflow_dispatch.inputs.scheduled).toMatchObject({
      type: 'boolean',
      default: false,
    });
    expect(workflow.permissions.actions).toBe('read');
    const steps = workflow.jobs['sync-search'].steps;
    const check = steps.find((step) => step.id === 'publication');
    if (!check?.run) throw new Error('Missing publication check');
    expect(check.if).toBe('inputs.scheduled');
    expect(check.env?.RELEASE_SHA).toContain('inputs.release_sha');
    const start = steps.indexOf(check);
    const sync = stepIndex(steps, 'Sync Algolia search index');
    expect(start).toBeGreaterThan(stepIndex(steps, 'Verify deployed revision'));
    expect(sync).toBeGreaterThan(start);
    for (const step of steps.slice(start + 1, sync + 1)) {
      expect(step.if).toBe("steps.publication.outputs.skip != 'true'");
    }

    const history = `gh() {
      case "$2" in
        */runs?*page=1) printf '42\\trelease\\n' ;;
        */runs/42/jobs*) echo "$SWAPPED" ;;
        */runs?*page=2) return 0 ;;
        *) return 2 ;;
      esac
    }
    export -f gh`;
    const directory = await mkdtemp(resolve(tmpdir(), 'search-queue-'));
    try {
      for (const swapped of [true, false]) {
        const output = resolve(directory, 'output');
        await writeFile(output, '');
        execFileSync('bash', ['-eu', '-c', `${history}\n${check.run}`], {
          env: {
            ...process.env,
            GITHUB_REPOSITORY: 'owner/docs',
            RELEASE_SHA: 'release',
            SWAPPED: String(swapped),
            GITHUB_OUTPUT: output,
            GITHUB_STEP_SUMMARY: resolve(directory, 'summary'),
          },
        });
        expect(await readFile(output, 'utf8')).toBe(
          swapped ? 'skip=true\n' : '',
        );
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('verifies the release before updating the index and reports search failures separately', async () => {
    const workflow = load(
      await readFile('.github/workflows/global-search.yml', 'utf8'),
    ) as {
      on: Record<string, unknown>;
      concurrency: { group: string; queue: string };
      jobs: { 'sync-search': { if: string; steps: WorkflowStep[] } };
    };
    expect(Object.keys(workflow.on)).toEqual(['workflow_dispatch']);
    expect(workflow.concurrency.queue).toBe('max');
    const job = workflow.jobs['sync-search'];
    expect(job.if).toContain("github.ref == 'refs/heads/release/prod'");
    const steps = job.steps;
    const verify = stepIndex(steps, 'Verify deployed revision');
    const sync = stepIndex(steps, 'Sync Algolia search index');
    const replay = stepIndex(steps, 'Replay Global search golden queries');
    const upload = stepIndex(steps, 'Upload Global search replay evidence');
    expect(steps[0].with?.ref).toBe('release/prod');
    expect(verify).toBeGreaterThan(0);
    expect(steps[verify].run).toContain('git rev-parse HEAD');
    expect(sync).toBeGreaterThan(verify);
    expect(steps[sync].run).toContain('bun run search:sync');
    expect(steps[sync].env?.ALGOLIA_CANDIDATE_SEARCH_API_KEY).toContain(
      'secrets.VITE_ALGOLIA_SEARCH_API_KEY',
    );
    const candidateReport = steps[sync].env?.ALGOLIA_CANDIDATE_REPLAY_REPORT;
    expect(candidateReport).toBe('global-search-candidate-replay.json');
    expect(steps[upload].with?.path).toContain(candidateReport);
    expect(replay).toBeGreaterThan(sync);
    expect(steps[replay].if).toContain("steps.sync.outcome == 'failure'");
    expect(steps[replay].run).toContain('--out=global-search-replay.json');
    expect(
      stepIndex(steps, 'Verify published English records'),
    ).toBeGreaterThan(sync);
    expect(steps[replay].run).toContain('bun run search:replay');
    expect(steps[sync]['continue-on-error']).toBeUndefined();
    expect(steps[replay]['continue-on-error']).toBeUndefined();
    expect(upload).toBeGreaterThan(replay);
    expect(steps[upload].if).toBe(
      "always() && steps.sync.outcome != 'skipped'",
    );
  });
});

describe('Vercel preview search indexing', () => {
  it('blocks indexing before the preview build', async () => {
    const steps = await previewSteps();
    const noindexIndex = stepIndex(steps, 'Block search indexing on preview');
    const buildIndex = stepIndex(steps, 'Build with Vercel');

    expect(noindexIndex).toBeGreaterThanOrEqual(0);
    expect(buildIndex).toBeGreaterThan(noindexIndex);
    expect(steps[noindexIndex].run).toBe(
      'node scripts/apply-preview-noindex.mjs',
    );
  });

  it('never blocks indexing on production', async () => {
    const steps = await productionSteps();

    expect(
      steps.some((step) => step.run?.includes('apply-preview-noindex')),
    ).toBe(false);
  });
});
