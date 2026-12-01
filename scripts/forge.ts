import { execFileSync } from 'node:child_process';

export type Forge = 'github' | 'gitlab';

/** Why the release scripts stop when origin is GitHub, which only receives the mirror. */
export const GITHUB_ORIGIN_MESSAGE =
  '❌ origin is GitHub, which only mirrors the repository where development happens (see CONTRIBUTING.md). Releases are prepared there: point origin at it and run this again.';

export type OriginRepo = {
  forge: Forge;
  host: string;
  path: string;
};

const SCP_LIKE_URL = /^[\w.-]+@([^:/]+):(.+)$/;

/**
 * Tells which forge hosts a git remote URL (https, ssh:// or git@host:path),
 * and returns its host and project path. Credentials in the URL are dropped.
 */
export function parseRemoteUrl(url: string): OriginRepo {
  const trimmed = url.trim();
  let host: string;
  let rawPath: string;
  const scpLike = trimmed.match(SCP_LIKE_URL);
  if (scpLike) {
    [, host, rawPath] = scpLike;
  } else {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error('The origin remote is not a URL git understands.');
    }
    host = parsed.hostname;
    rawPath = parsed.pathname;
  }
  const path = rawPath.replace(/^\/+/, '').replace(/\.git$/, '');
  const lowerHost = host.toLowerCase();
  if (lowerHost === 'github.com' || lowerHost.endsWith('.github.com')) {
    return { forge: 'github', host: lowerHost, path };
  }
  if (lowerHost.split('.').includes('gitlab')) {
    return { forge: 'gitlab', host: lowerHost, path };
  }
  throw new Error(
    `The origin remote is on ${lowerHost}, which is neither GitHub nor GitLab.`,
  );
}

/** The forge of the `origin` remote of the current checkout. */
export function originRepo(cwd?: string): OriginRepo {
  const url = execFileSync('git', ['remote', 'get-url', 'origin'], {
    cwd,
    encoding: 'utf8',
  });
  return parseRemoteUrl(url);
}

export function cliFor(forge: Forge): 'gh' | 'glab' {
  return forge === 'github' ? 'gh' : 'glab';
}

/** The `glab api` arguments for a project endpoint of the origin repository. */
export function glabApiArgs(repo: OriginRepo, endpoint: string): string[] {
  return [
    'api',
    '--hostname',
    repo.host,
    `projects/${encodeURIComponent(repo.path)}/${endpoint}`,
  ];
}

/** The `--repo` value glab needs to act on the origin repository. */
export function glabRepoFlag(repo: OriginRepo): string[] {
  return ['--repo', `https://${repo.host}/${repo.path}`];
}

export type ReviewRequest = {
  title: string;
  body: string;
  branch: string;
  base: string;
};

/**
 * The commands that open a pull request (GitHub) or a merge request (GitLab)
 * for a pushed branch, then open it in the browser. On GitLab the description
 * is read from standard input, so `input` must be passed to the first command.
 */
export function reviewRequestCommands(
  repo: OriginRepo,
  request: ReviewRequest,
): { create: { args: string[]; input?: string }; open: string[] } {
  if (repo.forge === 'github') {
    return {
      create: {
        args: [
          'pr',
          'create',
          '--title',
          request.title,
          '--body',
          request.body,
          '--base',
          request.base,
          '--head',
          request.branch,
        ],
      },
      open: ['pr', 'view', request.branch, '--web'],
    };
  }
  return {
    create: {
      args: [
        'mr',
        'create',
        ...glabRepoFlag(repo),
        '--title',
        request.title,
        '--description-file',
        '-',
        '--target-branch',
        request.base,
        '--source-branch',
        request.branch,
        '--remove-source-branch',
        '--yes',
      ],
      input: request.body,
    },
    open: ['mr', 'view', ...glabRepoFlag(repo), request.branch, '--web'],
  };
}

/** Opens the pull or merge request; returns false when the CLI failed. */
export function openReviewRequest(
  repo: OriginRepo,
  request: ReviewRequest,
): boolean {
  const cli = cliFor(repo.forge);
  const { create, open } = reviewRequestCommands(repo, request);
  try {
    execFileSync(cli, create.args, {
      input: create.input,
      stdio: [
        create.input === undefined ? 'inherit' : 'pipe',
        'inherit',
        'inherit',
      ],
    });
  } catch {
    return false;
  }
  try {
    execFileSync(cli, open, { stdio: 'inherit' });
  } catch {
    console.warn('⚠️  Could not open it in the browser automatically');
  }
  return true;
}
