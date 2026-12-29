import { lstatSync, readlinkSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';

export type OutDirPolicy = { ok: false; reason: string } | { ok: true; outDir: string; emptyOutDir: boolean };

function isStrictlyInside(child: string, parent: string): boolean {
  const rel = relative(parent, child);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}

function physicalPath(path: string): string {
  try {
    return realpathSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    // A dangling link has no confirmed destination.
    if (lstatSync(path, { throwIfNoEntry: false })) throw error;
    const parent = dirname(path);
    if (parent === path) throw error;
    return resolve(physicalPath(parent), basename(path));
  }
}

function containsPathEntry(destination: string, path: string): boolean {
  const parent = dirname(path);
  if (parent === path) return false;
  const entry = resolve(physicalPath(parent), basename(path));
  if (entry === destination || isStrictlyInside(entry, destination)) return true;
  if (lstatSync(entry, { throwIfNoEntry: false })?.isSymbolicLink() &&
      containsPathEntry(destination, resolve(dirname(entry), readlinkSync(entry)))) return true;
  return containsPathEntry(destination, parent);
}

/**
 * Decide whether `--out` may be built into, and whether vite may empty it first: as the config's own
 * `build.emptyOutDir` says where it says, else only when it sits strictly inside the root. Refused when it is, or holds,
 * the current directory or the root, which the build would write over.
 */
export function outDirPolicy(out: string, cwd: string, root: string, configured?: boolean): OutDirPolicy {
  const outDir = resolve(cwd, out);
  const destination = physicalPath(outDir);
  if (containsPathEntry(destination, resolve(cwd))) {
    return { ok: false, reason: `refusing to build into ${outDir}: it contains the current directory` };
  }
  const rootDir = resolve(cwd, root);
  const project = physicalPath(rootDir);
  if (containsPathEntry(destination, rootDir)) {
    return { ok: false, reason: `refusing to build into ${outDir}: it contains the vite root ${rootDir}` };
  }
  const emptyOutDir = configured ?? isStrictlyInside(destination, project);
  return { ok: true, outDir, emptyOutDir };
}

export function formatError(error: unknown, env: Record<string, string | undefined>): string {
  if (!(error instanceof Error)) return `weaselforge: ${String(error)}`;
  const line = `weaselforge: ${error.message}`;
  return env.WEASELFORGE_DEBUG && error.stack ? `${line}\n${error.stack}` : line;
}
