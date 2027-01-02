// Node resolves a bare specifier by walking up the tree, so a worktree nested in the main checkout
// with no install of its own runs the main checkout's vitest, vite and tsc, and reads its
// `@weasel-js/*` links and `dist`. Nothing fails; the tools test the wrong code.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The ancestor of `root` whose `node_modules` would answer instead, or null. */
const borrowedFrom = (root) => {
  for (let dir = dirname(root); dir !== dirname(dir); dir = dirname(dir)) {
    if (existsSync(join(dir, 'node_modules'))) return dir;
  }
  return null;
};

/**
 * Why `root` cannot run its own tools, or null when it can. The workspace links `npm ci` writes
 * are the test: a `node_modules` holding only a tool's `.cache` does not count.
 * @param {string} root
 * @returns {string | null}
 */
export function ownInstallProblem(root) {
  if (existsSync(join(root, 'node_modules', '@weasel-js', 'core'))) return null;
  const other = borrowedFrom(root);
  return (
    `${root} has no install of its own` +
    (other ? `, so every tool here would resolve from ${other}/node_modules and test that checkout's packages` : '') +
    `.\nRun \`npm ci\` in ${root} first, or \`node scripts/link-workspaces.mjs\` there to link its packages and borrow the rest.`
  );
}

/** Throws when `root` has no install of its own: for a vite or vitest config. */
export function assertOwnInstall(root) {
  const problem = ownInstallProblem(root);
  if (problem) throw new Error(problem);
}

/** Exits 1 with the reason when `root` has no install of its own: for a script. */
export function exitUnlessOwnInstall(root) {
  const problem = ownInstallProblem(root);
  if (!problem) return;
  console.error(problem);
  process.exit(1);
}

/** The checkout `packageDir` is in: the nearest directory above it with a manifest, as neither `packages/` nor a family has one. */
const checkoutOf = (packageDir) => {
  let dir = dirname(packageDir);
  while (!existsSync(join(dir, 'package.json')) && dir !== dirname(dir)) dir = dirname(dir);
  return dir;
};

/**
 * For a package's own build config: refuses a checkout with no install, and a vitest run, which
 * would otherwise read the build config as its test config from inside the package and run the
 * package's files with no project's environment, setup or aliases.
 * @param {string} packageDir
 */
export function assertPackageBuild(packageDir) {
  assertOwnInstall(checkoutOf(packageDir));
  if (!process.env.VITEST) return;
  throw new Error(
    `${packageDir}/vite.config.ts builds the package and is no test config. ` +
      'Run `npm test` in the package (`-- <file>` for one file), or from the repo root ' +
      '`npx vitest run --project=<project> <path>`; `npm run check:test-projects` names the project.',
  );
}
