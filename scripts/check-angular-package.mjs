import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const angularName = '@remoteoss/remote-flows-angular';
const coreName = '@remoteoss/remote-flows-core';
const queryName = '@tanstack/angular-query-experimental';
const fixture = new URL('../fixtures/angular-tarball/', import.meta.url);
const smokeRunner = fileURLToPath(
  new URL('./smoke-angular-package.mjs', import.meta.url),
);
const angularPeers = ['@angular/common', '@angular/core', '@angular/forms'];
const angularVersions = [
  { framework: '20.0.0', cli: '20.0.0', typescript: '5.8.3' },
  { framework: '20.3.34', cli: '20.3.9', typescript: '5.9.3' },
];
const queryVersions = ['5.70.0', '5.107.1'];

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function run(command, args, cwd = process.cwd()) {
  execFileSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, NG_BUILD_MAX_WORKERS: '2' },
  });
}

function verifyInstall(app) {
  const coreDir = join(app, 'node_modules', coreName);
  const angularManifest = join(
    app,
    'node_modules',
    angularName,
    'package.json',
  );
  const core = readJson(join(coreDir, 'package.json'));
  const angular = readJson(angularManifest);
  assert.equal(core.sideEffects, false, coreName);
  assert.equal(angular.sideEffects, false, angularName);
  assert.equal(
    angular.dependencies[coreName],
    core.version,
    'Publish this exact core version before Angular',
  );
  const resolveFromAngular = createRequire(angularManifest).resolve;
  assert.equal(
    resolveFromAngular(coreName),
    realpathSync(join(coreDir, core.exports['.'])),
  );

  const angularRange = `>=${angularVersions[0].framework} <21.0.0`;
  for (const peer of angularPeers) {
    assert.equal(
      angular.peerDependencies[peer],
      angularRange,
      `Update the smoke matrix for ${peer}`,
    );
  }
  assert.equal(
    angular.peerDependencies[queryName],
    `^${queryVersions[0]}`,
    `Update the smoke matrix for ${queryName}`,
  );
}

const coreArchive = resolve(process.argv[2]);
const scratch = mkdtempSync(join(tmpdir(), 'remote-flows-pack-'));
try {
  const filter = ['--filter', angularName];
  run('pnpm', [...filter, 'run', 'build']);
  run('pnpm', [...filter, 'pack', '--pack-destination', scratch]);
  const [angularArchive] = readdirSync(scratch).filter((file) =>
    file.endsWith('.tgz'),
  );
  assert.ok(angularArchive, 'Angular tarball was not produced');

  for (const { framework, cli, typescript } of angularVersions) {
    for (const query of queryVersions) {
      process.stdout.write(`\nAngular ${framework}, TanStack Query ${query}\n`);
      const app = join(scratch, `${framework}-${query}`);
      cpSync(fixture, app, { recursive: true });
      const angularPackages = [
        ...angularPeers,
        '@angular/compiler',
        '@angular/compiler-cli',
        '@angular/platform-browser',
      ];
      writeFileSync(
        join(app, 'package.json'),
        JSON.stringify({
          name: 'remote-flows-tarball-smoke',
          private: true,
          type: 'module',
          dependencies: {
            ...Object.fromEntries(
              angularPackages.map((name) => [name, framework]),
            ),
            '@angular/build': cli,
            '@angular/cli': cli,
            [angularName]: `file:${join(scratch, angularArchive)}`,
            [coreName]: `file:${coreArchive}`,
            [queryName]: query,
            rxjs: '7.8.2',
            tslib: '2.8.1',
            typescript,
            'zone.js': '0.15.1',
          },
        }),
      );
      run(
        'npm',
        [
          'install',
          '--strict-peer-deps',
          '--ignore-scripts',
          '--no-audit',
          '--no-fund',
        ],
        app,
      );
      verifyInstall(app);
      run(
        process.execPath,
        ['node_modules/@angular/cli/bin/ng.js', 'build'],
        app,
      );
      run(process.execPath, [smokeRunner], app);
    }
  }
} finally {
  rmSync(scratch, { force: true, recursive: true });
}
