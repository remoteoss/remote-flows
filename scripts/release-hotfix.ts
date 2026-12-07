#!/usr/bin/env tsx

import { execFileSync, execSync } from 'child_process';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { createInterface } from 'readline';
import {
  GITHUB_ORIGIN_MESSAGE,
  glabApiArgs,
  openReviewRequest,
  originRepo,
} from './forge';

async function getChangeDescription(): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log(
    '\n📝 Enter the hotfix description (press Enter twice when done):',
  );
  console.log('Example: - Fix authentication timeout issue');
  console.log('         - Resolve memory leak in data processor\n');

  const lines: string[] = [];
  let emptyLineCount = 0;

  return new Promise<string>((resolve) => {
    rl.on('line', (line) => {
      if (line.trim() === '') {
        emptyLineCount++;
        if (emptyLineCount >= 2) {
          rl.close();
          resolve(lines.join('\n'));
        }
      } else {
        emptyLineCount = 0;
        lines.push(line);
      }
    });
  });
}

async function main(): Promise<void> {
  console.log('🔧 Preparing hotfix release...');

  const repo = originRepo();
  if (repo.forge === 'github') {
    console.error(GITHUB_ORIGIN_MESSAGE);
    process.exitCode = 1;
    return;
  }

  // Get current version from package.json
  const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
  const currentVersion = packageJson.version;
  console.log(`📦 Current version: ${currentVersion}`);

  // Verify we're on a release branch or have uncommitted hotfix changes
  try {
    const currentBranch = execSync('git rev-parse --abbrev-ref HEAD', {
      encoding: 'utf8',
    }).trim();
    console.log(`🌿 Current branch: ${currentBranch}`);
  } catch {
    console.error('Failed to get current branch');
    return;
  }

  // Get the hotfix description from user
  const changeDescription = await getChangeDescription();

  if (!changeDescription.trim()) {
    console.log('❌ No description provided. Hotfix release cancelled.');
    return;
  }

  console.log('\n📋 Hotfix description:');
  console.log(changeDescription);

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const proceed = await new Promise<string>((resolve) => {
    rl.question('\nProceed with hotfix release? (y/N): ', resolve);
  });

  if (proceed.toLowerCase() !== 'y') {
    console.log('Hotfix release cancelled');
    rl.close();
    return;
  }

  // Hotfixes always bump patch version only (never minor or major)
  const [major, minor, patch] = currentVersion.split('.').map(Number);
  const newVersion = `${major}.${minor}.${patch + 1}`;

  console.log(`\n📈 Patch version bump: ${currentVersion} → ${newVersion}`);

  // Update package.json
  packageJson.version = newVersion;
  writeFileSync('package.json', JSON.stringify(packageJson, null, 2) + '\n');

  // Generate changelog entry
  const changelogEntry = `## ${newVersion}

### Patch Changes

${changeDescription}

`;

  // Read existing changelog
  let changelog = '';
  try {
    changelog = readFileSync('CHANGELOG.md', 'utf8');
  } catch {
    changelog = '# @remoteoss/remote-flows\n\n';
  }

  // Add new entry at the top (after the header)
  const lines = changelog.split('\n');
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

  const packageManager = existsSync('pnpm-lock.yaml') ? 'pnpm' : 'npm';
  const lockfile =
    packageManager === 'pnpm' ? 'pnpm-lock.yaml' : 'package-lock.json';

  // Format files with oxfmt
  console.log(`\n🎨 Formatting files with oxfmt...`);
  try {
    execSync(`${packageManager} run format`, { stdio: 'inherit' });
    console.log(`✅ Files formatted`);
  } catch {
    console.log(`⚠️  oxfmt formatting failed, continuing...`);
  }

  // Update the lockfile
  try {
    execSync(`${packageManager} install`, { stdio: 'inherit' });
    console.log(`✅ Updated ${lockfile}`);
  } catch (error) {
    console.log(`⚠️  Failed to update ${lockfile}: ${error}`);
  }

  // Create release branch
  const branchName = `release/${newVersion}`;
  console.log(`\n🌿 Creating release branch: ${branchName}`);

  try {
    // An old tag carries the release workflow of its time, which a tag push may
    // not start: take the one from main.
    execFileSync('git', ['fetch', 'origin', 'main'], { stdio: 'inherit' });
    execFileSync(
      'git',
      ['checkout', 'origin/main', '--', '.github/workflows/release.yml'],
      { stdio: 'inherit' },
    );
    execFileSync('git', ['checkout', '-b', branchName], { stdio: 'inherit' });
    execFileSync('git', ['add', '.'], { stdio: 'inherit' });
    execFileSync(
      'git',
      ['commit', '-m', `chore: prepare hotfix release v${newVersion}`],
      { stdio: 'inherit' },
    );
    execFileSync('git', ['push', 'origin', branchName], { stdio: 'inherit' });

    console.log(`✅ Created and pushed release branch: ${branchName}`);
  } catch (error) {
    console.error(`❌ Failed to create release branch: ${error}`);
    rl.close();
    return;
  }

  console.log(`\n🔗 Creating the merge request...`);
  const opened = openReviewRequest(repo, {
    title: `Hotfix ${newVersion}`,
    body: `## ${newVersion}

### Patch Changes

${changeDescription}

---

This is a hotfix release.`,
    branch: branchName,
    base: 'main',
  });
  if (opened) {
    console.log(`✅ Created the merge request: Hotfix ${newVersion}`);
  } else {
    console.log(
      `⚠️  Could not create the merge request automatically. Please create it manually, titled "Hotfix ${newVersion}".`,
    );
  }

  const releaseCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const tag = `v${newVersion}`;
  const tagCommand = [
    'glab',
    ...glabApiArgs(repo, 'repository/tags'),
    '--method',
    'POST',
    '-f',
    `tag_name=${tag}`,
    '-f',
    `ref=${releaseCommit}`,
  ].join(' ');

  console.log(`\n📋 Next steps:`);
  console.log(`1. Get the merge request reviewed, but do not merge it yet`);
  console.log(
    `2. A maintainer creates the tag ${tag} on the release branch commit:`,
  );
  console.log(`   ${tagCommand}`);
  console.log(
    `3. The tag starts the Release workflow on GitHub, which publishes to npm (under the legacy dist-tag when older than latest) and creates the GitHub release`,
  );
  console.log(
    `4. Close the merge request. If main needs the fix too, cherry-pick the fix commit into its own merge request: the version and changelog of the old line stay out of main`,
  );

  rl.close();
}

main().catch(console.error);
