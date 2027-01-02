#!/usr/bin/env node
// Gives a worktree nested in the main checkout an install of its own without `npm ci`: each
// workspace package is linked into the worktree's `node_modules`, each package installed in a
// package's own `node_modules` (where npm puts a version that conflicts with the root's) is linked
// from the main checkout's, and every other dependency still resolves from the main checkout's
// install. Refused when the two lockfiles differ.
//
// A worktree elsewhere, as `onto promote`'s is, has no ancestor to resolve those from, so each is linked too.
//
// The links are per package inside a directory of the worktree's own, never the directory itself:
// npm in the worktree renames a package it replaces out of the way first, and through a linked
// directory that rename lands in the main checkout's install, which then lost font's opentype.js
// and forge's @babel/parser (2026-11-16). A link to the package is renamed itself instead.
//
//   node scripts/link-workspaces.mjs [worktree]      default: the current directory
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { cli } from './lib/help.mjs';
import { MODULE_CACHE_ROOT } from './lib/module-cache.mjs';

const { positionals } = cli(import.meta.url, {
  summary:
    "Gives a worktree an install of its own without `npm ci`, by linking each workspace package and each package-level node_modules from the main checkout's install, and every other package too where the worktree is not nested in it. Refused when the two lockfiles differ.",
  positionals: '[<worktree>]',
  notes: 'worktree defaults to the current directory.',
});
const root = resolve(positionals[0] ?? '.');
const read = (p) => readFileSync(p, 'utf8');

const hasInstall = (dir) => existsSync(join(dir, 'node_modules', '@weasel-js', 'core'));
let host = null;
for (let dir = dirname(root); dir !== dirname(dir); dir = dirname(dir)) {
  if (hasInstall(dir)) {
    host = dir;
    break;
  }
}
const nestedInHost = host !== null;
if (!host) {
  try {
    const list = execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const main = list.split('\n')[0].replace(/^worktree /, '');
    if (hasInstall(main) && realpathSync(main) !== realpathSync(root)) host = main;
  } catch {
    // Not a git checkout.
  }
}
if (!host) {
  console.error(`neither an ancestor of ${root} nor its main checkout has an install to borrow; run \`npm ci\` there instead.`);
  process.exit(1);
}
/** The workspace packages of the checkout at `at`: each one's directory from there, and its name. */
const workspaces = (at) =>
  JSON.parse(read(join(at, 'package.json'))).workspaces.flatMap((pattern) => {
    const base = pattern.replace(/\/\*$/, '');
    const dirs = pattern.endsWith('/*') ? (existsSync(join(at, base)) ? readdirSync(join(at, base)) : []).map((d) => join(base, d)) : [base];
    return dirs
      .filter((dir) => existsSync(join(at, dir, 'package.json')))
      .map((dir) => ({ dir, name: JSON.parse(read(join(at, dir, 'package.json'))).name }));
  });
const ours = workspaces(root);
const theirs = workspaces(host);

// What the host installed: every lockfile entry under a `node_modules` that is not a workspace link.
// A branch adding a dependency on a sibling package changes only entries this leaves out. One in a package's own
// `node_modules` goes by the package's name, so a branch that moves the package can still borrow.
const installed = (dir, packagesThere) => {
  const nameOf = new Map(packagesThere.map((w) => [w.dir, w.name]));
  const { packages } = JSON.parse(read(join(dir, 'package-lock.json')));
  return JSON.stringify(
    Object.entries(packages)
      .filter(([path, entry]) => path.includes('node_modules/') && !entry.link)
      .map(([path, entry]) => {
        const owner = path.slice(0, path.indexOf('node_modules/')).replace(/\/$/, '');
        return [`${nameOf.get(owner) ?? owner}:${path.slice(path.indexOf('node_modules/'))}`, entry];
      })
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
};
if (installed(root, ours) !== installed(host, theirs)) {
  console.error(`${root} installs different dependencies from ${host}, so they cannot be borrowed; run \`npm ci\`.`);
  process.exit(1);
}

const isLink = (path) => {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
};

/** Links each package in `from`, a `node_modules`, that `to` lacks into `to`; a scope's packages
 *  one by one. Dot entries (`.bin`, npm's own records) stay behind, as does one `skip` answers true for. */
const linkPackages = (from, to, skip = () => false) => {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from)) {
    if (entry.startsWith('.')) continue;
    if (entry.startsWith('@')) linkPackages(join(from, entry), join(to, entry), skip);
    else if (!existsSync(join(to, entry)) && !skip(join(from, entry))) symlinkSync(join(from, entry), join(to, entry), 'dir');
  }
};

let linked = 0;
let nestedLinked = 0;
for (const { dir, name } of ours) {
  const nested = join(root, dir, 'node_modules');
  // A worktree this linked before linked the whole directory; relink it package by package.
  if (isLink(nested)) unlinkSync(nested);
  const lent = join(host, theirs.find((w) => w.name === name)?.dir ?? dir, 'node_modules');
  if (!existsSync(nested) && existsSync(lent)) {
    linkPackages(lent, nested);
    nestedLinked++;
  }
  if (!name) continue;
  const at = join(root, 'node_modules', name);
  // A link from before the package moved leads to its old directory, which may still exist.
  if (isLink(at) && !(existsSync(at) && realpathSync(at) === realpathSync(join(root, dir)))) unlinkSync(at);
  if (existsSync(at)) continue;
  mkdirSync(dirname(at), { recursive: true });
  symlinkSync(join(root, dir), at, 'dir');
  linked++;
}
// alpo writes a link's type paths into its own installed copy (`dist/tsconfig.json`), which tsconfig.json extends,
// so a borrowed copy would carry this worktree's links into the host's. Give the worktree a copy of its own.
const alpo = join('node_modules', '@msb235', 'alpo');
const alpoCopied = !existsSync(join(root, alpo)) && existsSync(join(host, alpo));
if (alpoCopied) cpSync(join(host, alpo), join(root, alpo), { recursive: true });
if (!nestedInHost) {
  // A workspace package of the host's that this worktree lacks is left out, not borrowed.
  const packages = realpathSync(host) + sep;
  const installs = join(realpathSync(host), 'node_modules') + sep;
  linkPackages(join(host, 'node_modules'), join(root, 'node_modules'), (path) => {
    const real = realpathSync(path);
    return real.startsWith(packages) && !real.startsWith(installs);
  });
}
// These caches hold imports already resolved, and are cleared only when the host's lockfile changes, so a
// run from before a link existed keeps its old resolution (font's opentype.js 1.3.4 in place of its 2.0.0).
if (linked + nestedLinked > 0 || alpoCopied) {
  for (const cache of ['.vitest-cache', '.vite', '.vite-browser']) {
    rmSync(join(root, 'node_modules', cache), { recursive: true, force: true });
  }
  rmSync(join(root, MODULE_CACHE_ROOT), { recursive: true, force: true });
}
console.log(
  `linked ${linked} workspace packages and ${nestedLinked} package node_modules into ${root}${alpoCopied ? ', copied alpo' : ''}; the rest ${nestedInHost ? 'resolves' : 'is linked'} from ${host}`,
);
