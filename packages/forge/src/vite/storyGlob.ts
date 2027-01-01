import { dirname, matchesGlob } from 'node:path';
import { posixRelative } from './posixPath.ts';

/**
 * The first of the `stories` globs that names `path`, a posix path relative to the vite root. A glob may be written
 * with a leading `./`, as Storybook's are; `matchesGlob` matches nothing against one.
 */
export function storyGlobOf(path: string, stories: readonly string[]): string | undefined {
  return stories.find((pattern) => matchesGlob(path, nodeGlob(pattern).replace(/^\.\//, '')));
}

/** Node's glob APIs use bracket quoting for wildcard characters. */
export const nodeGlob = (pattern: string): string => pattern.replace(/\\([*?\[\]])/g, '[$1]');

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

/** The filesystem directory denoted by a glob's directory text. */
export const unescapeGlobDirectory = (directory: string): string => directory.replace(/\\([*?\[\]{}()!,+@\\])/g, '$1');

/** The directory every match of `pattern` lies under, as `globDirectory` reads it, without a leading `./`. */
export function globBase(pattern: string): string {
  return globDirectory(pattern.replace(/^\.\//, '')) || '.';
}

/**
 * Every directory a match of `pattern` lies under: `globBase` of each alternative its brace lists spell out, so
 * `{../common,../extra}/**` searches from `../common` and `../extra` rather than from the root.
 */
export function globBases(pattern: string): string[] {
  return [...new Set(braceAlternatives(pattern).map(globBase))];
}

/** `pattern` with each brace list `{a,b}` spelled out into its alternatives; a brace holding no top-level comma is left as written. */
function braceAlternatives(pattern: string): string[] {
  for (let open = pattern.indexOf('{'); open !== -1; open = pattern.indexOf('{', open + 1)) {
    if (pattern[open - 1] === '\\') continue;
    const cuts = [open];
    let depth = 0;
    for (let at = open; at < pattern.length; at++) {
      const char = pattern[at];
      if (pattern[at - 1] === '\\' && at > open) continue;
      if (char === '{') depth++;
      else if (char === ',' && depth === 1) cuts.push(at);
      else if (char === '}' && --depth === 0) {
        if (cuts.length === 1) break;
        const head = pattern.slice(0, open);
        const tail = pattern.slice(at + 1);
        return [...cuts, at].slice(1).flatMap((end, k) => braceAlternatives(head + pattern.slice(cuts[k]! + 1, end) + tail));
      }
    }
  }
  return [pattern];
}
