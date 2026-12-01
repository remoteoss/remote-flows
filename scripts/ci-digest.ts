import { execFileSync } from 'node:child_process';

import {
  classifyFailure,
  cleanGitLabTrace,
  extractErrorWindows,
  extractPlaywrightFailures,
  gitlabJobsToChecks,
  jobsToChecks,
  parseCheckLink,
  renderDigest,
  type CheckRun,
  type GitLabJob,
} from './ci-digest-utils';
import { glabApiArgs, glabRepoFlag, originRepo } from './forge';

const repo = originRepo();

type RawCheck = {
  name: string;
  workflow: string;
  link: string;
  bucket: string;
  jobId?: string | null;
  runId?: string | null;
};

function gh(args: string[]): string {
  return execFileSync('gh', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function tryGh(args: string[]): string {
  try {
    return gh(args);
  } catch {
    return '';
  }
}

function glab(args: string[]): string {
  return execFileSync('glab', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function glabApi<T>(endpoint: string): T {
  return JSON.parse(glab(glabApiArgs(repo, endpoint)));
}

function fetchFailedLog(check: CheckRun): string {
  if (repo.forge === 'gitlab') {
    if (!check.jobId) {
      return '';
    }
    try {
      return cleanGitLabTrace(
        glab(glabApiArgs(repo, `jobs/${check.jobId}/trace`)),
      );
    } catch {
      return '';
    }
  }
  if (!check.runId) {
    return '';
  }
  const target = check.jobId ? ['--job', check.jobId] : [];
  const log = tryGh(['run', 'view', check.runId, ...target, '--log-failed']);
  if (log || !check.jobId) {
    return log;
  }
  const endpoint = `repos/{owner}/{repo}/actions/jobs/${check.jobId}/logs`;
  return (
    tryGh(['api', '--allow-escape-sequences', endpoint]) ||
    tryGh(['api', endpoint])
  );
}

type Checks = { subject: string; failed: RawCheck[]; passing: number };

function branchChecks(branch: string): Checks {
  const runs: { databaseId: number; workflowName: string; headSha: string }[] =
    JSON.parse(
      gh([
        'run',
        'list',
        '--branch',
        branch,
        '--limit',
        '30',
        '--json',
        'databaseId,workflowName,headSha',
      ]),
    );
  if (runs.length === 0) {
    throw new Error(`No workflow runs found on branch ${branch}`);
  }
  const headSha = runs[0].headSha;
  const failed: RawCheck[] = [];
  let passing = 0;
  const latestRunPerWorkflow = new Map<string, (typeof runs)[number]>();
  for (const run of runs) {
    if (
      run.headSha === headSha &&
      !latestRunPerWorkflow.has(run.workflowName)
    ) {
      latestRunPerWorkflow.set(run.workflowName, run);
    }
  }
  for (const run of latestRunPerWorkflow.values()) {
    const { jobs } = JSON.parse(
      gh(['run', 'view', String(run.databaseId), '--json', 'jobs']),
    );
    const result = jobsToChecks(run.workflowName, jobs);
    passing += result.passing;
    failed.push(
      ...result.failed.map((check) => ({ ...check, bucket: 'fail' })),
    );
  }
  return { subject: `${branch} @ ${headSha.slice(0, 7)}`, failed, passing };
}

function prChecks(prNumber: string): Checks {
  let raw: RawCheck[];
  try {
    raw = JSON.parse(
      gh(['pr', 'checks', prNumber, '--json', 'name,workflow,link,bucket']),
    );
  } catch (error) {
    const stdout = (error as { stdout?: string }).stdout;
    if (!stdout) {
      throw error;
    }
    raw = JSON.parse(stdout);
  }
  const failed = raw.filter((check) => check.bucket === 'fail');
  return {
    subject: `PR #${prNumber}`,
    failed,
    passing: raw.length - failed.length,
  };
}

type GitLabPipeline = { id: number; sha: string };

function pipelineChecks(subject: string, pipeline: GitLabPipeline): Checks {
  const jobs = glabApi<GitLabJob[]>(
    `pipelines/${pipeline.id}/jobs?per_page=100`,
  );
  const result = gitlabJobsToChecks(jobs);
  return {
    subject: `${subject} @ ${pipeline.sha.slice(0, 7)}`,
    failed: result.failed.map((check) => ({
      ...check,
      bucket: 'fail',
      runId: String(pipeline.id),
    })),
    passing: result.passing,
  };
}

function gitlabBranchChecks(branch: string): Checks {
  const [pipeline] = glabApi<GitLabPipeline[]>(
    `pipelines?ref=${encodeURIComponent(branch)}&per_page=1`,
  );
  if (!pipeline) {
    throw new Error(`No pipelines found on branch ${branch}`);
  }
  return pipelineChecks(branch, pipeline);
}

function gitlabMergeRequestChecks(iid: string): Checks {
  const [pipeline] = glabApi<GitLabPipeline[]>(
    `merge_requests/${iid}/pipelines?per_page=1`,
  );
  if (!pipeline) {
    throw new Error(`No pipelines found for merge request !${iid}`);
  }
  return pipelineChecks(`MR !${iid}`, pipeline);
}

function gitlabCurrentChecks(): Checks {
  const branch = currentBranch();
  let iid: string;
  try {
    iid = String(
      JSON.parse(
        glab(['mr', 'view', branch, ...glabRepoFlag(repo), '--output', 'json']),
      ).iid,
    );
  } catch {
    return gitlabBranchChecks(branch);
  }
  return gitlabMergeRequestChecks(iid);
}

function currentBranch(): string {
  return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
}

function prChecksOrBranch(): Checks {
  let prNumber: string;
  try {
    prNumber = JSON.parse(
      gh(['pr', 'view', '--json', 'number']),
    ).number.toString();
  } catch {
    return branchChecks(currentBranch());
  }
  return prChecks(prNumber);
}

function main() {
  const args = process.argv.slice(2);
  const maxLinesFlag = args.find((arg) => arg.startsWith('--max-lines='));
  const maxLines = maxLinesFlag ? Number(maxLinesFlag.split('=')[1]) : 40;
  if (!Number.isInteger(maxLines) || maxLines < 1) {
    throw new Error(
      `--max-lines must be a positive integer, got ${maxLinesFlag}`,
    );
  }
  const branchFlag = args.find((arg) => arg.startsWith('--branch='));
  const prArg = args.find((arg) => /^\d+$/.test(arg));
  const onGitLab = repo.forge === 'gitlab';
  const { subject, failed, passing } = branchFlag
    ? (onGitLab ? gitlabBranchChecks : branchChecks)(branchFlag.split('=')[1])
    : prArg
      ? (onGitLab ? gitlabMergeRequestChecks : prChecks)(prArg)
      : onGitLab
        ? gitlabCurrentChecks()
        : prChecksOrBranch();

  const failures = failed.map((rawCheck) => {
    const parsed = parseCheckLink(rawCheck.link);
    const check: CheckRun = {
      ...rawCheck,
      ...parsed,
      runId: rawCheck.runId ?? parsed.runId,
      jobId: rawCheck.jobId ?? parsed.jobId,
    };
    const log = fetchFailedLog(check);
    if (!log) {
      return {
        check,
        kind: 'unknown' as const,
        excerpt: [
          check.runId
            ? `Could not fetch the job log from ${onGitLab ? 'GitLab' : 'GitHub'}; open the link.`
            : 'No CI job log for this check (external service); open the link.',
        ],
      };
    }
    const kind = classifyFailure(check.name, log);
    return {
      check,
      kind,
      excerpt: extractErrorWindows(log, { maxLines }),
      failingSpecs: kind === 'e2e' ? extractPlaywrightFailures(log) : [],
    };
  });

  console.log(renderDigest(subject, failures, passing));
}

main();
