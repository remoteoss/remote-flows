import { glabApiArgs, parseRemoteUrl, reviewRequestCommands } from './forge';

describe('parseRemoteUrl', () => {
  it.each([
    [
      'https://github.com/remoteoss/remote-flows.git',
      'github',
      'github.com',
      'remoteoss/remote-flows',
    ],
    [
      'git@github.com:remoteoss/remote-flows.git',
      'github',
      'github.com',
      'remoteoss/remote-flows',
    ],
    [
      'ssh://git@gitlab.com/acme/remote-flows',
      'gitlab',
      'gitlab.com',
      'acme/remote-flows',
    ],
    [
      'git@gitlab.com:acme/sdk/remote-flows.git',
      'gitlab',
      'gitlab.com',
      'acme/sdk/remote-flows',
    ],
    [
      'https://gitlab.example.org/acme/remote-flows',
      'gitlab',
      'gitlab.example.org',
      'acme/remote-flows',
    ],
  ] as const)('reads %s', (url, forge, host, path) => {
    expect(parseRemoteUrl(url)).toEqual({ forge, host, path });
  });

  it('drops credentials from an https URL', () => {
    expect(
      parseRemoteUrl('https://user:secret@gitlab.com/acme/remote-flows.git'),
    ).toEqual({
      forge: 'gitlab',
      host: 'gitlab.com',
      path: 'acme/remote-flows',
    });
  });

  it('refuses a remote that is on neither forge, without echoing the URL', () => {
    expect(() =>
      parseRemoteUrl('https://user:secret@bitbucket.org/acme/remote-flows.git'),
    ).toThrow(/bitbucket\.org, which is neither GitHub nor GitLab/);
    expect(() =>
      parseRemoteUrl('https://user:secret@bitbucket.org/acme/remote-flows.git'),
    ).not.toThrow(/secret/);
  });
});

describe('glabApiArgs', () => {
  it('addresses the origin project by its encoded path', () => {
    expect(
      glabApiArgs(
        { forge: 'gitlab', host: 'gitlab.com', path: 'acme/sdk/remote-flows' },
        'pipelines?ref=main',
      ),
    ).toEqual([
      'api',
      '--hostname',
      'gitlab.com',
      'projects/acme%2Fsdk%2Fremote-flows/pipelines?ref=main',
    ]);
  });
});

describe('reviewRequestCommands', () => {
  const request = {
    title: '1.73.0',
    body: '## 1.73.0\n\nA "quoted" `body`',
    branch: 'release/1.73.0',
    base: 'main',
  };

  it('opens a pull request with gh on GitHub', () => {
    expect(
      reviewRequestCommands(
        { forge: 'github', host: 'github.com', path: 'remoteoss/remote-flows' },
        request,
      ),
    ).toEqual({
      create: {
        args: [
          'pr',
          'create',
          '--title',
          '1.73.0',
          '--body',
          request.body,
          '--base',
          'main',
          '--head',
          'release/1.73.0',
        ],
      },
      open: ['pr', 'view', 'release/1.73.0', '--web'],
    });
  });

  it('opens a merge request with glab on GitLab, the description on stdin', () => {
    expect(
      reviewRequestCommands(
        { forge: 'gitlab', host: 'gitlab.com', path: 'acme/remote-flows' },
        request,
      ),
    ).toEqual({
      create: {
        args: [
          'mr',
          'create',
          '--repo',
          'https://gitlab.com/acme/remote-flows',
          '--title',
          '1.73.0',
          '--description-file',
          '-',
          '--target-branch',
          'main',
          '--source-branch',
          'release/1.73.0',
          '--remove-source-branch',
          '--yes',
        ],
        input: request.body,
      },
      open: [
        'mr',
        'view',
        '--repo',
        'https://gitlab.com/acme/remote-flows',
        'release/1.73.0',
        '--web',
      ],
    });
  });
});
