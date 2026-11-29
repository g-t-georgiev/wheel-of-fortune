import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  normalizeBranchPath,
  renderLandingPageHtml,
  type BranchBuildInfo,
} from './gh-pages-landing.js';

interface GitBranchRef {
  ref: string;
  name: string;
  commitSha: string;
  commitAuthor: string;
  commitDate: string;
  commitMessage: string;
}

const repoRoot = process.cwd();
const outputRoot = path.resolve(repoRoot, process.env.GH_PAGES_OUT_DIR ?? '_site');
const pagesBasePath = (process.env.GH_PAGES_BASE_PATH ?? '').replace(/\/+$/, '');
const repoSlug = process.env.GITHUB_REPOSITORY ?? 'g-t-georgiev/wheel-of-fortune';
const repoName = 'Wheel of Fortune';

function runGit(args: string[], cwd: string = repoRoot): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function listActiveBranches(): GitBranchRef[] {
  const rawRemote = runGit([
    'for-each-ref',
    '--format=%(refname:short)|%(objectname:short)|%(authorname)|%(committerdate:iso-strict)|%(subject)',
    'refs/remotes/origin',
  ]);

  const parsed = rawRemote
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [ref, commitSha, commitAuthor, commitDate, ...msgParts] = line.split('|');
      const name = ref.replace(/^origin\//, '');
      return {
        ref,
        name,
        commitSha,
        commitAuthor,
        commitDate,
        commitMessage: msgParts.join('|'),
      };
    })
    .filter((entry) => entry.name !== 'HEAD' && entry.name !== 'gh-pages');

  if (parsed.length > 0) {
    return parsed;
  }

  // Fallback for local repositories without remote origin refs
  const rawLocal = runGit([
    'for-each-ref',
    '--format=%(refname:short)|%(objectname:short)|%(authorname)|%(committerdate:iso-strict)|%(subject)',
    'refs/heads',
  ]);

  return rawLocal
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [name, commitSha, commitAuthor, commitDate, ...msgParts] = line.split('|');
      return {
        ref: name,
        name,
        commitSha,
        commitAuthor,
        commitDate,
        commitMessage: msgParts.join('|'),
      };
    })
    .filter((entry) => entry.name !== 'gh-pages');
}

function copyDir(srcDir: string, destDir: string): void {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '_site') continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function buildBranchTree(
  branch: GitBranchRef,
  worktreeDir: string,
  destDir: string
): BranchBuildInfo {
  const urlSlug = normalizeBranchPath(branch.name);
  const fullBase = `${pagesBasePath}/${urlSlug}/`;

  try {
    const isMonorepo = fs.existsSync(path.join(worktreeDir, 'apps/web/package.json'));
    const hasRootPkg = fs.existsSync(path.join(worktreeDir, 'package.json'));

    if (isMonorepo) {
      execSync('bun install --frozen-lockfile || bun install', {
        cwd: worktreeDir,
        stdio: 'inherit',
      });
      execSync('bun run --cwd packages/shared build && bun run --cwd apps/web build', {
        cwd: worktreeDir,
        stdio: 'inherit',
        env: {
          ...process.env,
          VITE_BASE_PATH: fullBase,
          VITE_STATIC_MODE: 'true',
        },
      });
      copyDir(path.join(worktreeDir, 'apps/web/dist'), destDir);
      return {
        name: branch.name,
        urlPath: `/${urlSlug}`,
        commitSha: branch.commitSha,
        commitAuthor: branch.commitAuthor,
        commitDate: branch.commitDate,
        commitMessage: branch.commitMessage,
        status: 'ready',
        kind: 'monorepo',
      };
    }

    if (
      hasRootPkg &&
      (fs.existsSync(path.join(worktreeDir, 'vite.config.ts')) ||
        fs.existsSync(path.join(worktreeDir, 'vite.config.js')))
    ) {
      execSync('bun install || npm install', {
        cwd: worktreeDir,
        stdio: 'inherit',
      });
      execSync(`npx vite build --base=${JSON.stringify(fullBase)}`, {
        cwd: worktreeDir,
        stdio: 'inherit',
      });
      copyDir(path.join(worktreeDir, 'dist'), destDir);
      return {
        name: branch.name,
        urlPath: `/${urlSlug}`,
        commitSha: branch.commitSha,
        commitAuthor: branch.commitAuthor,
        commitDate: branch.commitDate,
        commitMessage: branch.commitMessage,
        status: 'ready',
        kind: 'vite',
      };
    }

    // Legacy static branch fallback (vanilla HTML/CSS/JS)
    copyDir(worktreeDir, destDir);
    return {
      name: branch.name,
      urlPath: `/${urlSlug}`,
      commitSha: branch.commitSha,
      commitAuthor: branch.commitAuthor,
      commitDate: branch.commitDate,
      commitMessage: branch.commitMessage,
      status: 'ready',
      kind: 'static',
    };
  } catch (err) {
    console.error(`[build-gh-pages] Failed to build branch "${branch.name}":`, err);
    return {
      name: branch.name,
      urlPath: `/${urlSlug}`,
      commitSha: branch.commitSha,
      commitAuthor: branch.commitAuthor,
      commitDate: branch.commitDate,
      commitMessage: branch.commitMessage,
      status: 'failed',
      kind: 'monorepo',
    };
  }
}

function main(): void {
  fs.rmSync(outputRoot, { recursive: true, force: true });
  fs.mkdirSync(outputRoot, { recursive: true });

  const branches = listActiveBranches();
  const results: BranchBuildInfo[] = [];
  const tempBase = fs.mkdtempSync(path.join(os.tmpdir(), 'wof-gh-pages-'));

  try {
    for (const branch of branches) {
      const urlSlug = normalizeBranchPath(branch.name);
      const branchDest = path.join(outputRoot, urlSlug);
      const worktreeDir = path.join(tempBase, urlSlug.replaceAll('/', '__'));

      console.log(`\n[build-gh-pages] Preparing worktree for ${branch.name} (${branch.ref})...`);
      runGit(['worktree', 'add', '--detach', worktreeDir, branch.ref]);

      try {
        const info = buildBranchTree(branch, worktreeDir, branchDest);
        results.push(info);
      } finally {
        runGit(['worktree', 'remove', '--force', worktreeDir]);
      }
    }
  } finally {
    fs.rmSync(tempBase, { recursive: true, force: true });
  }

  fs.writeFileSync(path.join(outputRoot, 'branches.json'), JSON.stringify(results, null, 2));

  const landingHtml = renderLandingPageHtml(results, {
    repoSlug,
    repoName,
    basePath: pagesBasePath,
    generatedAt: new Date().toISOString(),
  });
  fs.writeFileSync(path.join(outputRoot, 'index.html'), landingHtml);
  fs.writeFileSync(path.join(outputRoot, '404.html'), landingHtml);

  console.log(`\n[build-gh-pages] Built ${results.length} branch(es) into ${outputRoot}`);

  const currentBranch = process.env.GITHUB_REF_NAME;
  const currentFailed = currentBranch
    ? results.some((r) => r.name === currentBranch && r.status === 'failed')
    : false;
  if (results.every((r) => r.status === 'failed') || currentFailed) {
    throw new Error('One or more required branch builds failed.');
  }
}

main();
