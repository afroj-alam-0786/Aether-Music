import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);

function getArg(name) {
  const idx = args.indexOf(`--${name}`);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) {
    return args[idx + 1];
  }
  const eq = args.find((a) => a.startsWith(`--${name}=`));
  return eq ? eq.split('=').slice(1).join('=') : undefined;
}

const targetRepo = getArg('repo') || process.env.DEPLOY_REPO;
const targetBranch = getArg('branch') || process.env.DEPLOY_BRANCH || 'gh-pages';
const skipBuild = args.includes('--skip-build');

if (!targetRepo) {
  console.error(
    'Missing target repository URL.\n' +
      'Usage:\n' +
      '  npm run deploy -- --repo https://github.com/<user>/<target-repo>.git --branch gh-pages\n' +
      'Or set DEPLOY_REPO in your environment.'
  );
  process.exit(1);
}

const rootDir = process.cwd();
const distDir = resolve(rootDir, 'dist');

function run(cmd, cmdArgs, cwd = rootDir) {
  const bin = process.platform === 'win32' && cmd === 'npm' ? 'npm.cmd' : cmd;
  execFileSync(bin, cmdArgs, { cwd, stdio: 'inherit' });
}

if (!skipBuild) {
  console.log('Building production bundle...');
  run('npm', ['run', 'build'], rootDir);
}

if (!existsSync(distDir)) {
  console.error('dist/ directory not found after build.');
  process.exit(1);
}

const stageDir = mkdtempSync(join(tmpdir(), 'mehfil-deploy-'));

try {
  console.log(`Deploying dist/ to ${targetRepo} (${targetBranch})...`);

  let cloned = false;
  try {
    run('git', ['clone', '--depth', '1', '--branch', targetBranch, targetRepo, stageDir], rootDir);
    cloned = true;
  } catch {
    // Target branch does not exist yet; create an initial branch
    run('git', ['init', '-b', targetBranch], stageDir);
  }

  // Clear existing tracked files in stageDir (keep .git)
  for (const entry of readdirSync(stageDir)) {
    if (entry === '.git') continue;
    rmSync(join(stageDir, entry), { recursive: true, force: true });
  }

  // Copy dist/ contents, add .nojekyll, and write deploy timestamp so Pages always sees a file change
  cpSync(distDir, stageDir, { recursive: true });
  writeFileSync(join(stageDir, '.nojekyll'), '');
  writeFileSync(
    join(stageDir, 'deploy-meta.json'),
    JSON.stringify({ deployedAt: new Date().toISOString() }, null, 2) + '\n'
  );

  run('git', ['add', '-A'], stageDir);
  run('git', ['commit', '-m', `Deploy music player (${new Date().toISOString()})`], stageDir);
  if (cloned) {
    run('git', ['push', 'origin', `HEAD:${targetBranch}`], stageDir);
  } else {
    run('git', ['push', '-u', targetRepo, `HEAD:${targetBranch}`], stageDir);
  }
  console.log('Deployment complete!');
} finally {
  rmSync(stageDir, { recursive: true, force: true });
}
