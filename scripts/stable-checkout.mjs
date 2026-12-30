#!/usr/bin/env node
/**
 * Keeps `.worktrees/stable` in the main checkout at `stable`, the last commit of `main` that passed whole, for an app
 * that takes weasel from a checkout through alpo and should not break with `main`. `onto promote` runs it after each
 * run (`.onto/promote`).
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitIn } from './lib/commit-tree.mjs';
import { cli } from './lib/help.mjs';
import { holdAt } from './lib/landing.mjs';

cli(import.meta.url, { summary: 'Keeps .worktrees/stable at stable, the last commit of main that passed whole, for apps that take weasel from a checkout.' });
try {
  const git = gitIn(fileURLToPath(new URL('..', import.meta.url)));
  const dir = join(git('worktree', 'list', '--porcelain').split('\n')[0].replace(/^worktree /, ''), '.worktrees', 'stable');
  console.log(`stable-checkout: ${holdAt(git, dir)}`);
  execFileSync(process.execPath, [join(dir, 'scripts', 'link-workspaces.mjs')], { cwd: dir, stdio: 'inherit' });
} catch (error) {
  console.error(`stable-checkout: ${error.message}`);
  process.exit(1);
}
