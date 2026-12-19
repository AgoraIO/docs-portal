import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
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
    const select = workflow.jobs.publication.steps[0].run;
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
    }`;
    try {
      execFileSync('bash', ['-eu', '-c', gh + '\n' + select], {
        env: { ...env, SWAPPED: 'true' },
      });
      expect(await readFile(output, 'utf8')).toBe('sha=published\n');
      expect(() =>
        execFileSync('bash', ['-eu', '-c', gh + '\n' + select], {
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

  it('dispatches search only after publishing the production site', async () => {
    const steps = await productionSteps();
    const deploy = stepIndex(steps, 'Deploy prebuilt output');
    const dispatch = stepIndex(steps, 'Start Global search sync');
    expect(deploy).toBeGreaterThanOrEqual(0);
    expect(dispatch).toBeGreaterThan(deploy);
    expect(steps[dispatch].if).toBeUndefined();
    expect(steps[dispatch]['continue-on-error']).toBe(true);
    expect(steps[dispatch].run).toContain(
      'gh workflow run global-search.yml --ref release/prod',
    );
    expect(steps[dispatch].env?.RELEASE_SHA).toContain(
      'inputs.release_sha || github.sha',
    );
    expect(JSON.stringify(steps)).not.toMatch(
      /ALGOLIA_ADMIN_API_KEY|bun run search:(sync|replay)/,
    );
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
    expect(steps[upload].if).toBe('always()');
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
