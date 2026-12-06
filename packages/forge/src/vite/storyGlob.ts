import { dirname, matchesGlob } from 'node:path';
import { posixRelative } from './posixPath.ts';

/**
 * The first of the `stories` globs that names `path`, a posix path relative to the vite root. A glob may be written
 * with a leading `./`, as Storybook's are; `matchesGlob` matches nothing against one.
 */
export function storyGlobOf(path: string, stories: readonly string[]): string | undefined {
  return stories.find((pattern) => matchesGlob(path, pattern.replace(/^\.\//, '')));
}

/** Whether `file`, an absolute path, is a story file: one the `stories` globs name, relative to `root`, outside `node_modules`. */
export function isStoryFile(root: string, file: string, stories: readonly string[]): boolean {
  const path = posixRelative(root, file);
  return !path.split('/').includes('node_modules') && storyGlobOf(path, stories) !== undefined;
}

/** The directory a stories glob searches from: picomatch `scan`'s `prefix + base`, or a file's directory. */
export function globDirectory(pattern: string): string {
  const segments = pattern.split('/');
  const magic = segments.findIndex((segment) => /^!|(^|[^\\])[*?[{(]/.test(segment));
  return magic === -1 ? dirname(pattern) : segments.slice(0, magic).join('/');
}

/** The directory every match of `pattern` lies under, as `globDirectory` reads it, without a leading `./`. */
export function globBase(pattern: string): string {
  return globDirectory(pattern.replace(/^\.\//, '')) || '.';
}
