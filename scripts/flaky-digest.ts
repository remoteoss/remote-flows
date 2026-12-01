import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import {
  aggregate,
  MAIN_WORKFLOW,
  renderFlakyDigest,
  type RunReport,
} from './flaky-digest-utils';
import type { FlakyEntry } from './flaky-reporter';
import { glabApiArgs, originRepo, type OriginRepo } from './forge';
import { mapWithConcurrency } from './map-with-concurrency';

const NO_ARTIFACT_MESSAGE = /no artifact matches|no valid artifacts/i;

const WORKFLOWS = [MAIN_WORKFLOW, 'pr.yml'];

const DOWNLOAD_CONCURRENCY = 8;

const execFileAsync = promisify(execFile);

type RawRun = {
  databaseId: number;
  url: string;
  createdAt: string;
};

function gh(args: string[]): string {
  return execFileSync('gh', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function numberFlag(args: string[], name: string, fallback: number): number {
  const flag = args.find((arg) => arg.startsWith(`--${name}=`));
  const value = flag ? Number(flag.split('=')[1]) : fallback;
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`--${name} must be a positive integer, got ${flag}`);
  }
  return value;
}

async function fetchReport(
  run: RawRun,
  workflow: string,
): Promise<RunReport | null> {
  const dir = mkdtempSync(path.join(tmpdir(), 'flaky-'));
  try {
    await execFileAsync('gh', [
      'run',
      'download',
      String(run.databaseId),
      '-n',
      'flaky-tests',
      '-D',
      dir,
    ]);
  } catch (error) {
    rmSync(dir, { recursive: true, force: true });
    const stderr = (error as { stderr?: string }).stderr ?? '';
    if (NO_ARTIFACT_MESSAGE.test(stderr)) {
      return null;
    }
    throw error;
  }
  try {
    const file = path.join(dir, 'flaky-tests.json');
    if (!existsSync(file)) {
      return null;
    }
    const entries: FlakyEntry[] = JSON.parse(readFileSync(file, 'utf8'));
    return {
      runId: String(run.databaseId),
      url: run.url,
      workflow,
      createdAt: run.createdAt,
      entries,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The GitLab job that runs the unit tests and keeps out/flaky-tests.json.
const GITLAB_TEST_JOB = 'Tests with Coverage';
const GITLAB_MAX_PAGES = 20;

type GitLabTestJob = {
  id: number;
  name: string;
  ref: string;
  web_url: string;
  created_at: string;
};

function listGitLabTestJobs(repo: OriginRepo, limit: number): GitLabTestJob[] {
  const jobs: GitLabTestJob[] = [];
  for (let page = 1; page <= GITLAB_MAX_PAGES && jobs.length < limit; page++) {
    const batch: GitLabTestJob[] = JSON.parse(
      execFileSync(
        'glab',
        glabApiArgs(
          repo,
          `jobs?scope[]=success&scope[]=failed&per_page=100&page=${page}`,
        ),
        { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
      ),
    );
    if (batch.length === 0) {
      break;
    }
    jobs.push(...batch.filter((job) => job.name === GITLAB_TEST_JOB));
  }
  return jobs.slice(0, limit);
}

async function fetchGitLabReport(
  repo: OriginRepo,
  job: GitLabTestJob,
): Promise<RunReport | null> {
  let body: string;
  try {
    ({ stdout: body } = await execFileAsync(
      'glab',
      glabApiArgs(repo, `jobs/${job.id}/artifacts/out/flaky-tests.json`),
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    ));
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr ?? '';
    if (/404/.test(stderr)) {
      return null;
    }
    throw error;
  }
  return {
    runId: String(job.id),
    url: job.web_url,
    // Failures only count on main, as with ci-main.yml on GitHub.
    workflow: job.ref === 'main' ? MAIN_WORKFLOW : 'merge requests',
    createdAt: job.created_at,
    entries: JSON.parse(body) as FlakyEntry[],
  };
}

async function gitlabReports(
  repo: OriginRepo,
  limit: number,
): Promise<RunReport[]> {
  const fetched = await mapWithConcurrency(
    listGitLabTestJobs(repo, limit),
    DOWNLOAD_CONCURRENCY,
    (job) => fetchGitLabReport(repo, job),
  );
  return fetched.filter((report) => report !== null);
}

async function main() {
  const args = process.argv.slice(2);
  const limit = numberFlag(args, 'runs', 30);
  const minHits = numberFlag(args, 'min-hits', 1);

  const repo = originRepo();
  if (repo.forge === 'gitlab') {
    const reports = await gitlabReports(repo, limit * WORKFLOWS.length);
    console.log(renderFlakyDigest(aggregate(reports), reports.length, minHits));
    return;
  }

  const reports: RunReport[] = [];
  for (const workflow of WORKFLOWS) {
    const runs: RawRun[] = JSON.parse(
      gh([
        'run',
        'list',
        '--workflow',
        workflow,
        '--status',
        'completed',
        '--limit',
        String(limit),
        '--json',
        'databaseId,url,createdAt',
      ]),
    );
    const fetched = await mapWithConcurrency(
      runs,
      DOWNLOAD_CONCURRENCY,
      (run) => fetchReport(run, workflow),
    );
    reports.push(...fetched.filter((report) => report !== null));
  }

  console.log(renderFlakyDigest(aggregate(reports), reports.length, minHits));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
