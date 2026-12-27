import { isAbsolute, relative, resolve, sep } from 'node:path';

/** `path` written with `/` between its segments, whatever separator the platform writes. */
export const posix = (path: string, separator: string = sep): string => path.split(separator).join('/');

/** `file`'s path relative to `root`, written with `/`. */
export const posixRelative = (root: string, file: string): string => posix(relative(root, file));

/** `paths` resolved to an absolute path written with `/`, as vite writes a module's id and file. */
export const posixResolve = (...paths: string[]): string => posix(resolve(...paths));

/** Whether `path` is `dir` or anywhere under it. Between two Windows drives a relative path is absolute, so outside. */
export const isWithin = (dir: string, path: string): boolean => {
  const rel = posixRelative(dir, path);
  return !isAbsolute(rel) && rel !== '..' && !rel.startsWith('../');
};
