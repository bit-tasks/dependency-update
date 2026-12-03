import * as core from '@actions/core';
import { DefaultArtifactClient } from '@actions/artifact';
import run from './scripts/dependency-update';

async function uploadBitLog() {
  try {
    const { getExecOutput } = await import('@actions/exec');
    const output = await getExecOutput('bit', ['globals', '--json'], { silent: true });
    const globals = JSON.parse(output.stdout);
    const logFile = globals['Log file'];
    if (!logFile) return;
    const fs = await import('fs');
    if (!fs.existsSync(logFile)) return;
    const path = await import('path');
    const artifact = new DefaultArtifactClient();
    await artifact.uploadArtifact(
      'bit-debug-log-dependency-update',
      [logFile],
      path.dirname(logFile),
      { retentionDays: 5 }
    );
    core.info(`Uploaded Bit log: ${logFile}`);
  } catch (e) {
    core.warning(`Failed to upload Bit log: ${(e as Error).message}`);
  }
}

const shouldUploadLog = core.getInput('upload-bit-log') === 'true';

async function main() {
  const wsDir: string = core.getInput('ws-dir') || process.env.WSDIR || './';
  const branch: string = core.getInput('branch') || 'main';
  const allow = core.getInput('allow').replace(/\s+/g, '').split(',');
  const versionUpdatePolicy = core.getInput('version-update-policy') || '';
  const packagePatterns = core.getInput('package-patterns') || '';
  const componentPatterns = core.getInput('component-patterns') || '';
  const envPatterns = core.getInput('env-patterns') || '';

  const allowExternalDependencies =
    allow.includes('external-dependencies') || allow.includes('all');

  if (!allowExternalDependencies && versionUpdatePolicy) {
    core.warning(
      'External dependency updates are not allowed. "Version update policy" is ignored.'
    );
  }

  const githubToken = process.env.GITHUB_TOKEN;
  if (!githubToken) {
    throw new Error('GitHub token not found');
  }

  const gitUserName = process.env.GIT_USER_NAME;
  if (!gitUserName) {
    throw new Error('Git user name not found');
  }

  const gitUserEmail = process.env.GIT_USER_EMAIL;
  if (!gitUserEmail) {
    throw new Error('Git user email token not found');
  }

  await run(
    branch,
    githubToken,
    gitUserName,
    gitUserEmail,
    wsDir,
    allow,
    versionUpdatePolicy,
    packagePatterns,
    componentPatterns,
    envPatterns
  );
}

main()
  .catch((error) => core.setFailed((error as Error).message))
  .finally(async () => {
    if (shouldUploadLog) await uploadBitLog();
  });
