import { globSync, readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import type { Plugin } from 'vite';
import { indexStoryResolved } from '../packages/forge/src/vite/indexStory.ts';
import { posixRelative, posixResolve } from '../packages/forge/src/vite/posixPath.ts';
import { stories } from '../apps/forge/viteShared.ts';

/** The module the accessibility sweep reads each story file's identity from. */
export const A11Y_INDEX = 'virtual:forge-a11y-index';
const RESOLVED = `\0${A11Y_INDEX}`;

/** The workshop's story globs forge's accessibility sweep renders: ui's and labkit's, as `apps/forge/a11y.files.ts` globs them. */
export const A11Y_STORIES = stories.filter((glob) => /^packages\/(ui|labkit)\//.test(glob));

/** A story file's identity as the workshop's index decides it: its title, autoTitle's where the meta names none,
 *  and its meta's `id`, where it names one. */
export interface A11yFileIndex {
  title: string;
  metaId?: string;
}

/**
 * Serves `virtual:forge-a11y-index`: every file `A11Y_STORIES` matches, by its path under `packages/` (`storyKey`),
 * with the title and meta id forge's indexer gives it, read against every workshop glob so a title computed from a
 * file's place is the workshop's. A file declaring no story is left out.
 */
export function a11yIndex(): Plugin {
  let root = process.cwd();
  return {
    name: 'weasel:forge-a11y-index',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      return id === A11Y_INDEX ? RESOLVED : undefined;
    },
    async load(id) {
      if (id !== RESOLVED) return undefined;
      const files = [
        ...new Set(
          A11Y_STORIES.flatMap((glob) =>
            globSync(glob, { cwd: root, exclude: (name) => basename(String(name)) === 'node_modules' }).map((f) => posixResolve(root, f)),
          ),
        ),
      ]
        .filter((f) => statSync(f, { throwIfNoEntry: false })?.isFile() === true)
        .sort();
      const index: Record<string, A11yFileIndex> = {};
      for (const file of files) {
        this.addWatchFile(file);
        const { entries } = await indexStoryResolved(
          readFileSync(file, 'utf8'),
          file,
          { root, stories },
          async (spec, importer) => (await this.resolve(spec, importer))?.id ?? null,
        );
        const first = entries[0];
        if (!first) continue;
        index[posixRelative(root, file).replace(/^packages\//, '')] = {
          title: first.title,
          ...(first.metaId === undefined ? {} : { metaId: first.metaId }),
        };
      }
      return `export default ${JSON.stringify(index)};\n`;
    },
  };
}
