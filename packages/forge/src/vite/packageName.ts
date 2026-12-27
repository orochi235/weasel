import { existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, parse, relative, resolve } from 'node:path';
import { posixResolve } from './posixPath.ts';

/** A package's name and the directory holding its manifest. */
export interface PackageRoot {
  name: string;
  dir: string;
}

/** Whether `dir` is `top` or a directory under it, compared by path segments. */
const within = (dir: string, top: string): boolean => {
  const rel = relative(top, dir);
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !/^\.\.[\\/]/.test(rel));
};

/** The nearest `package.json` with a name that holds `file`, at or under `top`. */
export function packageRootOf(file: string, top: string = parse(resolve(file)).root): PackageRoot | null {
  const bound = resolve(top);
  for (let dir = dirname(resolve(file)); within(dir, bound); dir = dirname(dir)) {
    const manifest = join(dir, 'package.json');
    if (existsSync(manifest)) {
      try {
        const name = (JSON.parse(readFileSync(manifest, 'utf8')) as { name?: unknown }).name;
        if (typeof name === 'string') return { name, dir };
      } catch {
        // An unreadable manifest names no package; the next one up may.
      }
    }
    if (dir === dirname(dir)) break;
  }
  return null;
}

/** The name of the package `file` belongs to: the nearest `package.json` with a name, at or under `top`. */
export function packageNameOf(file: string, top?: string): string | null {
  return packageRootOf(file, top)?.name ?? null;
}

/** The files a manifest's `exports` target names under the `import` and `default` conditions, in the order written. */
function targetsOf(target: unknown): string[] {
  if (typeof target === 'string') return [target];
  if (Array.isArray(target)) return target.flatMap(targetsOf);
  if (!target || typeof target !== 'object') return [];
  return Object.entries(target).flatMap(([condition, under]) => (condition === 'import' || condition === 'default' ? targetsOf(under) : []));
}

/**
 * The files the manifest in `dir` names as the package's own entry, each once: `exports`' for an import, then
 * `module`, then `main`. None where the manifest cannot be read.
 */
export function packageEntriesOf(dir: string): string[] {
  let manifest: { exports?: unknown; module?: unknown; main?: unknown };
  try {
    manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as typeof manifest;
  } catch {
    return [];
  }
  const { exports, module, main } = manifest;
  const root = exports && typeof exports === 'object' && '.' in exports ? exports['.'] : exports;
  const named = [...targetsOf(root), module, main].filter((path) => typeof path === 'string');
  return [...new Set(named.map((path) => posixResolve(dir, path)))];
}
