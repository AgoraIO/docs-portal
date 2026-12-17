import { execFileSync } from 'node:child_process';
import { hash } from 'node:crypto';
import { appendFileSync, lstatSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspectAssets } from './global-assets.ts';

const repository = 'AgoraIO/docs-portal';
const workflow = 'vercel-deploy.yml';
const manifestFile = 'global-assets.json';
const day = 86400000;
const limit = 160 * 1024;

function api(path, maxBuffer = 5 * 1024 * 1024) {
  return execFileSync('gh', ['api', `repos/${repository}/actions/${path}`], {
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 15000,
    maxBuffer,
  });
}

// Look at attempts, not commits. A rerun can publish after a newer run.
// Cover the rerun window plus retention. Ambiguity costs one transition.
export function previousRelease(runId, get, now = Date.now()) {
  const since = new Date(now - 40 * day).toISOString().slice(0, 10);
  const runs = [];
  for (const filter of [
    'event=push&branch=release%2Fprod',
    'event=workflow_dispatch',
  ]) {
    const query = `workflows/${workflow}/runs?${filter}&created=%3E%3D${since}&per_page=100`;
    const first = get(query);
    if (first.total_count > 300) throw new Error('Run history over budget');
    const items = first.workflow_runs;
    for (let page = 2; page <= Math.ceil(first.total_count / 100); page++) {
      items.push(...get(`${query}&page=${page}`).workflow_runs);
    }
    if (
      first.total_count !== items.length ||
      new Set(items.map((run) => run.id)).size !== items.length
    )
      throw new Error('Incomplete run history');
    runs.push(...items);
  }
  const current = runs.find((run) => run.id === runId);
  const others = runs.filter((run) => run.id !== runId);
  if (
    current?.run_attempt !== 1 ||
    others.some(
      (run) => run.status !== 'completed' || !Date.parse(run.updated_at),
    )
  ) {
    throw new Error('Uncertain publication order');
  }
  others.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  for (const [i, run] of others.slice(0, 5).entries()) {
    if (
      !Number.isSafeInteger(run.id) ||
      !Number.isSafeInteger(run.run_attempt) ||
      Date.parse(run.updated_at) < now - 7 * day ||
      run.repository.full_name !== repository ||
      run.head_repository.full_name !== repository ||
      run.path !== `.github/workflows/${workflow}` ||
      !['push', 'workflow_dispatch'].includes(run.event) ||
      run.workflow_id !== current.workflow_id
    )
      break;
    const { jobs } = get(`runs/${run.id}/attempts/${run.run_attempt}/jobs`);
    const deploy = jobs.find(
      (job) => job.name === 'Deploy Production to Vercel',
    );
    const publish = deploy?.steps?.find(
      (step) => step.name === 'Deploy prebuilt output',
    );
    // Only skip a preview or a known pre-publish failure. Never search for
    // an older artifact when the last publication has no usable manifest.
    if (
      run.run_attempt === 1 &&
      (deploy?.conclusion === 'skipped' || publish?.conclusion === 'skipped')
    )
      continue;
    if (
      run.head_branch !== 'release/prod' ||
      run.conclusion !== 'success' ||
      deploy?.conclusion !== 'success' ||
      publish?.conclusion !== 'success' ||
      !(
        Date.parse(publish.started_at) >
        Date.parse(others[i + 1]?.updated_at ?? '1970-01-01')
      )
    )
      break;
    return run;
  }
  throw new Error('No confirmed previous publication');
}

export function download(directory, runId, request = api) {
  const get = (path) => JSON.parse(request(path));
  const run = previousRelease(runId, get);
  const { artifacts } = get(
    `runs/${run.id}/artifacts?name=global-assets-${run.run_attempt}`,
  );
  const [artifact] = artifacts;
  if (
    artifacts.length !== 1 ||
    artifact.expired !== false ||
    !Number.isSafeInteger(artifact.id) ||
    artifact.name !== `global-assets-${run.run_attempt}` ||
    !Number.isSafeInteger(artifact.size_in_bytes) ||
    artifact.size_in_bytes > limit
  ) {
    throw new Error('Missing or oversized manifest');
  }
  const zip = request(`artifacts/${artifact.id}/zip`, limit);
  if (artifact.digest !== `sha256:${hash('sha256', zip)}`)
    throw new Error('Archive mismatch');
  const path = join(directory, 'previous-assets.zip');
  writeFileSync(path, zip, { flag: 'wx' });
  // Stream one bounded member. Never extract a directory or execute inputs.
  const previous = JSON.parse(
    execFileSync('unzip', ['-p', path, manifestFile], {
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: limit,
      timeout: 5000,
    }),
  );
  if (previous.revision !== run.head_sha) throw new Error('Revision mismatch');
  return previous;
}

function prepare() {
  const { GITHUB_SHA, RELEASE_SHA, RUNNER_TEMP } = process.env;
  if (!GITHUB_SHA || GITHUB_SHA !== RELEASE_SHA)
    throw new Error('Release mismatch');
  if (lstatSync('public/assets', { throwIfNoEntry: false }))
    throw new Error('Cannot distinguish public files from Vite output');
  const current = inspectAssets('.vercel/output/static', RELEASE_SHA);
  writeFileSync(
    join(RUNNER_TEMP, manifestFile),
    JSON.stringify(current.manifest),
    { flag: 'wx' },
  );
  appendFileSync(process.env.GITHUB_OUTPUT, 'captured=true\n');
  try {
    return current.plan(
      download(RUNNER_TEMP, Number(process.env.GITHUB_RUN_ID)),
    );
  } catch {
    console.warn(
      '::warning::No verified, compatible previous release. Publishing native browser assets only.',
    );
  }
}

if (import.meta.main) {
  let plan;
  try {
    plan = prepare();
  } catch {
    console.warn(
      '::warning::Cannot certify the native asset graph. Skipping continuity.',
    );
  }
  // A partial write must stop the job before publication.
  if (plan) {
    plan.apply();
    console.log(
      `Added ${plan.count} verified browser assets (${plan.extra} bytes).`,
    );
  }
}
