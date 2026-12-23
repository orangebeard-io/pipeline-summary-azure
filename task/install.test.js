'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { platformNames, archiveName, checksumFor, verify, tarCommand, extract } = require('./install');
const { buildArgs } = require('./index');

test('archive names match the goreleaser output', () => {
  assert.strictEqual(archiveName('1.2.3', platformNames('win32', 'x64')), 'orangebeard-pipeline-summary_1.2.3_windows_amd64.zip');
  assert.strictEqual(archiveName('1.2.3', platformNames('linux', 'arm64')), 'orangebeard-pipeline-summary_1.2.3_linux_arm64.tar.gz');
  assert.throws(() => platformNames('freebsd', 'x64'));
});

test('the checksum is found by archive name', () => {
  const sums = 'aaa  one.tar.gz\r\nbbb  two.tar.gz\n';
  assert.strictEqual(checksumFor(sums, 'two.tar.gz'), 'bbb');
  assert.strictEqual(checksumFor(sums, 'three.tar.gz'), null);
});

test('a tampered or unlisted archive is refused', () => {
  const data = Buffer.from('archive');
  const good = crypto.createHash('sha256').update(data).digest('hex');
  verify(data, good);
  assert.throws(() => verify(Buffer.from('other'), good), /checksum mismatch/);
  assert.throws(() => verify(data, null), /no checksum/);
});

test('Windows uses its own tar, not one from PATH', () => {
  assert.strictEqual(tarCommand('win32', { SystemRoot: 'D:\\Windows' }), 'D:\\Windows\\System32\\tar.exe');
  assert.strictEqual(tarCommand('linux', {}), 'tar');
  assert.strictEqual(tarCommand('darwin', {}), 'tar');
});

// The tar of Git for Windows takes C: for a remote host and cannot read zip files.
const gitTar = 'C:\\Program Files\\Git\\usr\\bin';
test('a zip is extracted when the tar of Git comes first in PATH',
  { skip: !fs.existsSync(path.join(gitTar, 'tar.exe')) && 'needs Git for Windows' }, () => {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'orangebeard-ps-'));
    const oldPath = process.env.PATH;
    try {
      const out = path.join(work, 'out');
      const zip = path.join(work, 'cli.zip');
      fs.mkdirSync(out);
      fs.writeFileSync(path.join(work, 'cli.txt'), 'hello');
      execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', work, 'cli.txt']);
      process.env.PATH = `${gitTar};${oldPath}`;
      extract(zip, out);
      assert.strictEqual(fs.readFileSync(path.join(out, 'cli.txt'), 'utf8'), 'hello');
    } finally {
      process.env.PATH = oldPath;
      fs.rmSync(work, { recursive: true, force: true });
    }
  });

test('the cli arguments follow the task inputs', () => {
  assert.deepStrictEqual(buildArgs({}), ['--platform', 'azure', '--timeout', '2m', '--comment=true']);
  assert.deepStrictEqual(buildArgs({ timeout: '1m', comment: 'false', runInfoFile: 'f', key: 'k' }),
    ['--platform', 'azure', '--timeout', '1m', '--comment=false', '--run-info-file', 'f', '--key', 'k']);
});
