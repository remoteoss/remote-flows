import {
  bumpVersion,
  Commit,
  formatReleaseNotes,
  formatReleasePrBody,
  generateChangesetContent,
  GIT_LOG_FORMAT,
  parseConventionalCommit,
  parseGitLog,
} from './release-changelog';

const commit = (subject: string, body = ''): Commit => ({
  hash: 'abc1234',
  subject,
  body,
});

const pr = (n: number) =>
  `[#${n}](https://github.com/remoteoss/remote-flows/pull/${n})`;

describe('generateChangesetContent', () => {
  it('groups commits by type, keeping commit order within each section', () => {
    const changeset = generateChangesetContent([
      commit('ci(e2e): only surface failures (#5)'),
      commit('fix(onboarding): disable submit while checking (#2)'),
      commit('feat(onboarding): wire onBlur events (#1)'),
      commit('docs: keep public JSDoc short (#4)'),
      commit('test(e2e): cover China salary conversion (#6)'),
      commit('fix: pre-fill resumed steps (#3)'),
      commit('chore(example): bump GBR schema version (#7)'),
      commit('refactor: extract helper (#8)'),
    ]);

    expect(changeset).toEqual({
      versionBump: 'minor',
      content: `#### Features

- wire onBlur events (#1) ${pr(1)}

#### Fixes

- disable submit while checking (#2) ${pr(2)}
- pre-fill resumed steps (#3) ${pr(3)}

#### Docs

- keep public JSDoc short (#4) ${pr(4)}

#### Chores

- only surface failures (#5) ${pr(5)}
- cover China salary conversion (#6) ${pr(6)}
- bump GBR schema version (#7) ${pr(7)}
- extract helper (#8) ${pr(8)}`,
    });
  });

  it('leaves out empty sections', () => {
    expect(
      generateChangesetContent([
        commit('fix: stable pricing plan schema (#9)'),
        commit('chore: bump tsx (#10)'),
      ]),
    ).toEqual({
      versionBump: 'patch',
      content: `#### Fixes

- stable pricing plan schema (#9) ${pr(9)}

#### Chores

- bump tsx (#10) ${pr(10)}`,
    });
  });

  it('bumps major when a feat or fix body has a BREAKING CHANGE footer', () => {
    expect(
      generateChangesetContent([
        commit('feat: add flag (#1)'),
        commit('fix: drop legacy prop (#2)', 'BREAKING CHANGE: prop removed'),
      ])?.versionBump,
    ).toBe('major');
  });

  it('keeps backticks and quotes in descriptions as-is', () => {
    expect(
      generateChangesetContent([
        commit('fix: stop stripping the required `name` field "now" (#11)'),
      ])?.content,
    ).toBe(
      `#### Fixes\n\n- stop stripping the required \`name\` field "now" (#11) ${pr(11)}`,
    );
  });

  it('links the commit when the subject has no PR number', () => {
    expect(
      generateChangesetContent([
        {
          hash: '94a733f920db7ff60c0fcaef8f0d512197fdcf00',
          subject: 'docs: explain where development happens',
          body: '',
        },
      ])?.content,
    ).toBe(
      '#### Docs\n\n- explain where development happens [94a733f](https://github.com/remoteoss/remote-flows/commit/94a733f920db7ff60c0fcaef8f0d512197fdcf00)',
    );
  });

  it('omits the link when the commit has neither a PR number nor a hash', () => {
    expect(
      generateChangesetContent([
        { hash: '', subject: 'chore: tidy up', body: '' },
      ])?.content,
    ).toBe('#### Chores\n\n- tidy up');
  });

  it('bumps major for a "!" title even without a body', () => {
    expect(
      generateChangesetContent([
        commit('feat: add flag'),
        commit('fix(onboarding)!: drop the legacy prop'),
      ]),
    ).toEqual({
      versionBump: 'major',
      content: `#### Features

- add flag [abc1234](https://github.com/remoteoss/remote-flows/commit/abc1234)

#### Fixes

- drop the legacy prop [abc1234](https://github.com/remoteoss/remote-flows/commit/abc1234)`,
    });
  });

  it('returns null when no commit is conventional', () => {
    expect(generateChangesetContent([commit('Update README')])).toBeNull();
  });
});

describe('parseConventionalCommit', () => {
  it.each([
    ['feat!: remove the old flow', 'major'],
    ['fix(onboarding)!: change the default', 'major'],
    ['refactor!: drop a deprecated export', 'major'],
    ['feat(onboarding): add a step', 'minor'],
    ['fix: keep the value', 'patch'],
  ] as const)('reads "%s" as a %s bump', (subject, versionBump) => {
    expect(parseConventionalCommit(commit(subject))?.versionBump).toBe(
      versionBump,
    );
  });

  it('keeps the description without the breaking mark', () => {
    expect(
      parseConventionalCommit(commit('feat(core)!: split the client'))
        ?.description,
    ).toBe('split the client');
  });

  it('still reads a BREAKING-CHANGE footer on feat and fix only', () => {
    expect(
      parseConventionalCommit(commit('feat: x', 'BREAKING-CHANGE: y'))
        ?.versionBump,
    ).toBe('major');
    expect(
      parseConventionalCommit(commit('chore: x', 'BREAKING CHANGE: y'))
        ?.versionBump,
    ).toBe('patch');
  });
});

describe('parseGitLog', () => {
  it('reads the format the release script asks git for', () => {
    expect(GIT_LOG_FORMAT).toBe('%H%x1f%s%x1f%b%x1e');
  });

  it('keeps multi-line bodies, including a footer after the first line', () => {
    const output =
      'aaa1111\x1ffeat: add a step (#1)\x1fFirst line\n\nBREAKING CHANGE: the step moved\n\x1e\n' +
      'bbb2222\x1ffix: a | pipe in the subject\x1f\x1e\n';
    const commits = parseGitLog(output);

    expect(commits).toEqual([
      {
        hash: 'aaa1111',
        subject: 'feat: add a step (#1)',
        body: 'First line\n\nBREAKING CHANGE: the step moved',
      },
      { hash: 'bbb2222', subject: 'fix: a | pipe in the subject', body: '' },
    ]);
    expect(generateChangesetContent(commits)?.versionBump).toBe('major');
  });

  it('returns nothing for an empty log', () => {
    expect(parseGitLog('')).toEqual([]);
  });
});

describe('bumpVersion', () => {
  it.each([
    ['patch', '1.60.1'],
    ['minor', '1.61.0'],
    ['major', '2.0.0'],
  ] as const)('applies a %s bump', (versionBump, expected) => {
    expect(bumpVersion('1.60.0', versionBump)).toBe(expected);
  });
});

describe('release notes', () => {
  const changeset = {
    versionBump: 'minor' as const,
    content: `#### Features\n\n- wire onBlur events (#1) ${pr(1)}`,
  };

  it('formats the changelog entry', () => {
    expect(formatReleaseNotes('1.61.0', changeset)).toBe(`## 1.61.0

### Minor Changes

#### Features

- wire onBlur events (#1) ${pr(1)}`);
  });

  it('appends the generated-by footer to the PR body', () => {
    expect(formatReleasePrBody('1.61.0', changeset)).toBe(`## 1.61.0

### Minor Changes

#### Features

- wire onBlur events (#1) ${pr(1)}

---

This release was automatically generated from conventional commits.`);
  });
});
