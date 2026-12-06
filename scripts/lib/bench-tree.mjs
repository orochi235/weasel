import { execFileSync } from 'node:child_process';
import { relative } from 'node:path';
import { checkTree, treeStamp } from './fleet-tree.mjs';

/**
 * What a benchmark run measures, read once before its first case: `stamp`, to compare after each case;
 * `check`, the armed tree's verdict; `head` and `dirty`, the changes git sees outside `output`, the file
 * the run appends its records to; and `sha`, the commit measured, or null when the tree was not one.
 * Onto places uncommitted files over HEAD, so HEAD names the commit only when the tree is clean, or
 * when a launcher armed it (`armTree`) and it matches. The stamp is read first, so a sync landing
 * during the other reads changes the stamp the run's cases compare against.
 */
export const benchTree = (root, env, output) => {
  const stamp = treeStamp(root);
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const head = git('rev-parse', 'HEAD');
  const dirty = git('status', '--porcelain', '--', '.', `:(exclude)${relative(root, output)}`)
    .split('\n').filter(Boolean).length;
  const check = checkTree(root, env);
  return { stamp, check, head, dirty, sha: check.armed ? check.commit : dirty === 0 ? head : null };
};
