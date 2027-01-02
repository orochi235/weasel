/**
 * Where the workspace packages are. A package is a directory under `packages/` holding a `package.json`, or one
 * level deeper inside a family: a directory there with no `package.json` of its own, such as `packages/prefs/`.
 * A package's directory is named for it, so its name alone finds it.
 *
 * Everything that lists packages, or reads one out of a path, asks here. A script listing `packages/` itself skips
 * every package in a family and passes; `package-dirs.test.ts` fails on one that does.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const dirsIn = (dir) =>
  existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== 'node_modules').map((e) => e.name) : [];

/** Every package by name: `name`, `path` from the root, and `dir`, absolute. */
export function packageDirs(root = repoRoot) {
  const isPackage = (path) => existsSync(join(root, path, 'package.json'));
  return dirsIn(join(root, 'packages'))
    .flatMap((name) => {
      const path = `packages/${name}`;
      return isPackage(path) ? [path] : dirsIn(join(root, path)).map((inner) => `${path}/${inner}`).filter(isPackage);
    })
    .map((path) => ({ name: path.slice(path.lastIndexOf('/') + 1), path, dir: join(root, path) }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** The directory, from the root, of the package called `name`, without its scope; where a flat one would be if there is none. */
export const packagePath = (name, root = repoRoot) => packageDirs(root).find((p) => p.name === name)?.path ?? `packages/${name}`;

/** `packagePath`, absolute. */
export const packageDir = (name, root = repoRoot) => join(root, packagePath(name, root));

let ownNested;
const nestedHere = () => (ownNested ??= new Set(packageDirs().map((p) => p.path).filter((p) => p.split('/').length === 3)));

/**
 * The package or app directory a repo path is in, `packages/ui` or `packages/prefs/prefs-kernel`; undefined outside
 * both. `nested` is the packages inside families, this checkout's unless given. A path from before a package moved
 * into its family reads as the directory it was in then.
 */
export function workspaceOf(path, nested = nestedHere()) {
  const [top, name, inner, ...rest] = path.split('/');
  if ((top !== 'packages' && top !== 'apps') || name === undefined || inner === undefined) return undefined;
  const deep = `${top}/${name}/${inner}`;
  return rest.length > 0 && nested.has(deep) ? deep : `${top}/${name}`;
}

/** The name of the package or app a repo path is in. */
export const workspaceNameOf = (path, nested) => workspaceOf(path, nested)?.split('/').pop();

/** Each package's path at `ref`, by name, for a script that reads another commit's tree. */
export function packagePathsAt(ref, root = repoRoot) {
  const listed = execFileSync('git', ['ls-tree', '-r', '--name-only', ref, '--', 'packages'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const paths = listed.split('\n').filter((p) => /^packages\/(?:[^/]+\/){1,2}package\.json$/.test(p)).map((p) => dirname(p));
  const flat = new Set(paths.filter((p) => p.split('/').length === 2));
  return new Map(paths.filter((p) => flat.has(p) || !flat.has(dirname(p))).map((p) => [p.slice(p.lastIndexOf('/') + 1), p]));
}
