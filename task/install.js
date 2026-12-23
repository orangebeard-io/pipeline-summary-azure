'use strict';
// Downloads the orangebeard-pipeline-summary release for this machine and verifies its checksum.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const BASE = 'https://github.com/orangebeard-io/pipeline-summary/releases';

function platformNames(platform = process.platform, arch = process.arch) {
  const os = { linux: 'linux', darwin: 'darwin', win32: 'windows' }[platform];
  const cpu = { x64: 'amd64', arm64: 'arm64' }[arch];
  if (!os || !cpu) throw new Error(`unsupported platform ${platform}/${arch}`);
  return { os, cpu, ext: os === 'windows' ? 'zip' : 'tar.gz' };
}

function archiveName(version, names) {
  return `orangebeard-pipeline-summary_${version}_${names.os}_${names.cpu}.${names.ext}`;
}

function checksumFor(checksums, archive) {
  for (const line of checksums.split(/\r?\n/)) {
    const [hash, name] = line.trim().split(/\s+/);
    if (name === archive) return hash;
  }
  return null;
}

function verify(buffer, expected) {
  if (!expected) throw new Error('no checksum for the archive');
  const actual = crypto.createHash('sha256').update(buffer).digest('hex');
  if (actual !== expected) throw new Error('checksum mismatch');
}

// tar ships with Linux, macOS and Windows 10+. On Windows it must be the one of Windows itself, which reads zip files: the
// tar of Git for Windows, which can come first in PATH, does not, and takes the C: of a path for a remote host.
function tarCommand(platform = process.platform, env = process.env) {
  if (platform !== 'win32') return 'tar';
  return path.win32.join(env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
}

function extract(file, dir) {
  execFileSync(tarCommand(), ['-xf', file, '-C', dir], { stdio: 'inherit' });
}

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return { buffer: Buffer.from(await response.arrayBuffer()), url: response.url };
}

async function resolveVersion(version, base = BASE) {
  if (version && version !== 'latest') return version.replace(/^v/, '');
  const response = await fetch(`${base}/latest`, { redirect: 'follow' });
  return response.url.split('/').pop().replace(/^v/, '');
}

async function install(dir, version, base = BASE) {
  const names = platformNames();
  const resolved = await resolveVersion(version, base);
  const archive = archiveName(resolved, names);
  fs.mkdirSync(dir, { recursive: true });
  const [{ buffer }, { buffer: sums }] = await Promise.all([
    get(`${base}/download/v${resolved}/${archive}`),
    get(`${base}/download/v${resolved}/checksums.txt`),
  ]);
  verify(buffer, checksumFor(sums.toString('utf8'), archive));
  const file = path.join(dir, archive);
  fs.writeFileSync(file, buffer);
  extract(file, dir);
  const bin = path.join(dir, names.os === 'windows' ? 'orangebeard-pipeline-summary.exe' : 'orangebeard-pipeline-summary');
  if (names.os !== 'windows') fs.chmodSync(bin, 0o755);
  return bin;
}

module.exports = { platformNames, archiveName, checksumFor, verify, tarCommand, extract, install, resolveVersion };
