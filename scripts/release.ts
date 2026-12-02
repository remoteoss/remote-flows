#!/usr/bin/env tsx

import { execFileSync, execSync } from 'child_process';
import { readFileSync, writeFileSync } from 'fs';
import { createInterface } from 'readline';
import {
  bumpVersion,
  Commit,
  formatReleaseNotes,
  formatReleasePrBody,
  generateChangesetContent,
  GIT_LOG_FORMAT,
  parseGitLog,
  VersionBump,
} from './release-changelog';
import { GITHUB_ORIGIN_MESSAGE, originRepo, openReviewRequest } from './forge';

async function getLatestPublishedVersion(): Promise<string> {
  console.log('📦 Reading version from package.json...');
  const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
  const version = packageJson.version;
  console.log(`📦 Current version: ${version}`);
  return version;
}

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function getCommitsSinceLastRelease(): Commit[] {
  console.log('Fetching main and the version tags from origin...');
  git(['fetch', 'origin', 'main', '--tags']);

  if (git(['rev-parse', 'HEAD']) !== git(['rev-parse', 'origin/main'])) {
    throw new Error(
      'Run the release from an up-to-date main: git checkout main && git pull',
    );
  }

  const lastTag = git([
    'describe',
    '--tags',
    '--abbrev=0',
    '--match',
    'v[0-9]*.[0-9]*.[0-9]*',
    '--exclude',
    '*-*',
  ]);
  console.log(`Getting commits since ${lastTag}`);

  return parseGitLog(
    git([
      'log',
      `${lastTag}..HEAD`,
      '--no-merges',
      `--format=${GIT_LOG_FORMAT}`,
    ]),
  );
}

function tagExists(tag: string): boolean {
  try {
    git(['rev-parse', '--quiet', '--verify', `refs/tags/${tag}`]);
    return true;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  console.log('🚀 Preparing release...');

  const repo = originRepo();
  if (repo.forge === 'github') {
    console.error(GITHUB_ORIGIN_MESSAGE);
    process.exitCode = 1;
    return;
  }

  // Get the latest published version from npm
  const latestPublishedVersion = await getLatestPublishedVersion();

  const commits = getCommitsSinceLastRelease();
  console.log(`📊 Found ${commits.length} commits since last release`);

  if (commits.length === 0) {
    console.log('No commits found');
    return;
  }

  const changeset = generateChangesetContent(commits);

  if (!changeset) {
    console.log('No conventional commits found');
    return;
  }

  console.log(`📝 Detected version bump: ${changeset.versionBump}`);
  console.log(`📋 Changeset content:\n${changeset.content}`);

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  // Ask if the detected version is correct
  const versionCorrect = await new Promise<string>((resolve) => {
    rl.question(
      `Is '${changeset.versionBump}' the correct version bump? (Y/n): `,
      resolve,
    );
  });

  let finalVersionBump = changeset.versionBump;

  // If not correct, ask for the correct type
  if (versionCorrect.toLowerCase() === 'n') {
    const userVersionBump = await new Promise<string>((resolve) => {
      rl.question('Specify version bump (patch/minor/major): ', resolve);
    });

    const validVersions = ['patch', 'minor', 'major'];
    if (validVersions.includes(userVersionBump.toLowerCase())) {
      finalVersionBump = userVersionBump.toLowerCase() as VersionBump;

      console.log(
        `📝 Using version bump: ${finalVersionBump} (${latestPublishedVersion} → ${bumpVersion(latestPublishedVersion, finalVersionBump)})`,
      );
    } else {
      console.log('Invalid version bump. Exiting.');
      rl.close();
      return;
    }
  }

  // Update the changeset with the confirmed version
  changeset.versionBump = finalVersionBump;

  const proceed = await new Promise<string>((resolve) => {
    rl.question('Proceed with release? (y/N): ', resolve);
  });

  if (proceed.toLowerCase() !== 'y') {
    console.log('Release cancelled');
    rl.close();
    return;
  }

  // Manual version bumping and changelog generation
  console.log('📦 Updating version and changelog...');

  const newVersion = bumpVersion(latestPublishedVersion, changeset.versionBump);
  if (tagExists(`v${newVersion}`)) {
    console.error(
      `❌ The tag v${newVersion} already exists (a hotfix?): pick another version bump.`,
    );
    process.exitCode = 1;
    rl.close();
    return;
  }

  console.log(`📈 Version bump: ${latestPublishedVersion} → ${newVersion}`);

  // Read current package.json and update it
  const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
  packageJson.version = newVersion;
  writeFileSync('package.json', JSON.stringify(packageJson, null, 2) + '\n');

  const changelogEntry = `${formatReleaseNotes(newVersion, changeset)}\n\n`;

  // Read existing changelog
  let changelog = '';
  try {
    changelog = readFileSync('CHANGELOG.md', 'utf8');
  } catch {
    changelog = '# @remoteoss/remote-flows\n\n';
  }

  // Add new entry at the top (after the header)
  const lines = changelog.split('\n');
  // Look for any version line (## followed by version number)
  const headerEndIndex = lines.findIndex((line) =>
    line.match(/^## \d+\.\d+\.\d+/),
  );
  if (headerEndIndex === -1) {
    changelog = changelog + '\n' + changelogEntry;
  } else {
    lines.splice(headerEndIndex, 0, changelogEntry);
    changelog = lines.join('\n');
  }

  writeFileSync('CHANGELOG.md', changelog);

  console.log(`✅ Updated version to ${newVersion}`);
  console.log(`✅ Updated CHANGELOG.md`);

  // Format files with oxfmt before creating PR
  console.log(`🎨 Formatting files with oxfmt...`);
  try {
    execSync('pnpm run format', { stdio: 'inherit' });
    console.log(`✅ Files formatted with oxfmt`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`⚠️  oxfmt formatting failed: ${message}`);
    console.log(`Continuing with release...`);
  }

  // Update pnpm-lock.yaml
  try {
    execSync('pnpm install', { stdio: 'inherit' });
    console.log('✅ Updated pnpm-lock.yaml');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`⚠️  Failed to update pnpm-lock.yaml: ${message}`);
  }

  // Create release branch
  const branchName = `release/${newVersion}`;
  console.log(`🌿 Creating release branch: ${branchName}`);

  execFileSync('git', ['checkout', '-b', branchName], { stdio: 'inherit' });
  execFileSync('git', ['add', '.'], { stdio: 'inherit' });
  // Titled like the merge request: one opened by hand prefills this title.
  execFileSync('git', ['commit', '-m', newVersion], { stdio: 'inherit' });
  execFileSync('git', ['push', 'origin', branchName], { stdio: 'inherit' });

  console.log(`✅ Created release branch: ${branchName}`);

  console.log(`🔗 Creating the merge request...`);
  const opened = openReviewRequest(repo, {
    title: newVersion,
    body: formatReleasePrBody(newVersion, changeset),
    branch: branchName,
    base: 'main',
  });
  if (opened) {
    console.log(`✅ Created the merge request: ${newVersion}`);
  } else {
    console.log(
      `⚠️  Could not create the merge request automatically. Please create it manually, titled ${newVersion}.`,
    );
  }

  console.log(`📋 Next steps:`);
  console.log(`1. Get the merge request reviewed and merge it to main`);
  console.log(
    `2. The pipeline on main tags v${newVersion} on the merged commit`,
  );
  console.log(
    `3. The tag reaches GitHub, where the Release workflow publishes to npm and creates the GitHub release`,
  );

  rl.close();
}

main().catch(console.error);
