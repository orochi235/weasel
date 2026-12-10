import { readFileSync } from 'node:fs';
import type { IndexEntry } from '../story/types.ts';
import { autoTitle } from './autoTitle.ts';
import type { ResolveImport } from './componentGraph.ts';
import { foreignCallees, indexFile, type UnreadExport } from './indexFile.ts';
import { foreignFrom } from './nativeExports.ts';
import { createWrapperResolver, type WrapperResolution } from './wrappers.ts';

/** Where a project keeps its stories: the vite root, and the globs relative to it. */
export interface StorySource {
  root: string;
  stories: readonly string[];
  /** Tags every story starts with, before its meta's and its own, as Storybook's project tags; a `!tag` removes one. */
  tags?: readonly string[] | undefined;
}

/**
 * The stories `file` declares, titled as its place under `source` titles it. `resolved` is what following the
 * file's imports found, which `indexStoryResolved` works out: without it a `meta` or `story` reaching forge through
 * another module is not recognized, and an import the file exports is taken for a story.
 */
export function indexStory(
  code: string,
  file: string,
  source: StorySource,
  resolved?: Pick<WrapperResolution, 'wrappers' | 'foreign'>,
  unread?: (what: UnreadExport) => void,
): IndexEntry[] {
  const foreign = resolved ? foreignFrom(resolved.foreign) : undefined;
  return indexFile(code, file, autoTitle(file, source.root, source.stories), resolved?.wrappers, foreign, unread, source.tags);
}

/**
 * `indexStory`, after following the file's imports to decide which callees are forge's `meta` and `story`. Every
 * caller that indexes a file on its own goes through here, so a meta built by a project helper reads the same to
 * the workshop, to `forgeTest`, and to a script.
 */
export async function indexStoryResolved(
  code: string,
  file: string,
  source: StorySource,
  resolve: ResolveImport,
  decide = createWrapperResolver((path) => readFileSync(path, 'utf8')),
): Promise<{ entries: IndexEntry[]; resolution: WrapperResolution }> {
  const resolution = await decide(file, foreignCallees(code, file), resolve, code);
  return { entries: indexStory(code, file, source, resolution), resolution };
}
