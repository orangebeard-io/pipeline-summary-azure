'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const { platformNames, archiveName, checksumFor, verify } = require('./install');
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

test('the cli arguments follow the task inputs', () => {
  assert.deepStrictEqual(buildArgs({}), ['--platform', 'azure', '--timeout', '2m', '--comment=true']);
  assert.deepStrictEqual(buildArgs({ timeout: '1m', comment: 'false', runInfoFile: 'f', key: 'k' }),
    ['--platform', 'azure', '--timeout', '1m', '--comment=false', '--run-info-file', 'f', '--key', 'k']);
});
