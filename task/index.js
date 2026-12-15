'use strict';
// Azure Pipelines task: installs the CLI and runs it. Reporting never fails the pipeline.
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { install } = require('./install');

function input(name) {
  return (process.env[`INPUT_${name.replace(/ /g, '_').toUpperCase()}`] || '').trim();
}

function warn(message) {
  console.log(`##vso[task.logissue type=warning]${message}`);
}

function buildArgs(inputs) {
  const args = ['--platform', 'azure', '--timeout', inputs.timeout || '2m', `--comment=${inputs.comment || 'true'}`];
  if (inputs.runInfoFile) args.push('--run-info-file', inputs.runInfoFile);
  if (inputs.key) args.push('--key', inputs.key);
  return args;
}

async function main() {
  let bin;
  try {
    bin = await install(path.join(os.tmpdir(), 'orangebeard-pipeline-summary'), input('version') || 'latest');
  } catch (error) {
    warn(`The Orangebeard pipeline summary could not be installed, so no summary was made (${error.message}).`);
    return;
  }
  const env = { ...process.env, ORANGEBEARD_TOKEN: input('token') };
  if (process.env.SYSTEM_ACCESSTOKEN) env.SYSTEM_ACCESSTOKEN = process.env.SYSTEM_ACCESSTOKEN;
  const result = spawnSync(bin, buildArgs({
    timeout: input('timeout'), comment: input('comment'), runInfoFile: input('runInfoFile'), key: input('key'),
  }), { env, stdio: 'inherit' });
  if (result.status !== 0) warn('The Orangebeard pipeline summary failed.');
}

if (require.main === module) {
  main().catch((error) => warn(`The Orangebeard pipeline summary failed (${error.message}).`));
}

module.exports = { buildArgs, input };
