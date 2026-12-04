import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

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

// Disable Jekyll processing on GitHub Pages
writeFileSync(resolve(distDir, '.nojekyll'), '');

const distGitDir = resolve(distDir, '.git');
if (existsSync(distGitDir)) {
  rmSync(distGitDir, { recursive: true, force: true });
}

try {
  console.log(`Deploying dist/ to ${targetRepo} (${targetBranch})...`);
  run('git', ['init'], distDir);
  run('git', ['checkout', '-B', targetBranch], distDir);
  run('git', ['add', '-A'], distDir);
  run('git', ['commit', '-m', `Deploy music player (${new Date().toISOString()})`], distDir);
  run('git', ['push', '-f', targetRepo, `HEAD:${targetBranch}`], distDir);
  console.log('Deployment complete!');
} finally {
  if (existsSync(distGitDir)) {
    rmSync(distGitDir, { recursive: true, force: true });
  }
}
