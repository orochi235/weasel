import { stableStringify } from '@weasel-js/core';
import type { FrameSetup } from '../frame/FrameController';
import { indexId, isIndexId, pageIds } from '../story/indexPages';
import type { StoryLoader } from '../story/load';
import { prepareStory } from '../story/prepareStory';
import type { IndexEntry } from '../story/types';
import type { Loaded } from './documentInstrument';

export type Imports = Map<string, Promise<Record<string, unknown>>>;

/** One story of a file, loaded and prepared, or why it could not be. */
type LoadOutcome = { loaded: Loaded } | { fault: Error };

/** A file's stories by entry id, each settling once its own preparation does, so a slow one holds up no other. */
export type FileOutcomes = Map<string, Promise<LoadOutcome>>;

/** A file's stories, loaded and prepared once from one import of it, for every entry that asks while it holds. */
export interface FileLoad {
  module: Promise<Record<string, unknown>>;
  /** What it was loaded with: a change to any of them loads the file again. `sources` holds each story's id with
   *  {@link storySourceKey}. */
  sources: string;
  setup: FrameSetup;
  load: StoryLoader;
  result: Promise<FileOutcomes>;
}

/** Hands out a file's import; `by` is the entry whose request asked, so a retry it makes knows who made it. */
export type ImportOf = (file: string, by?: string) => Promise<Record<string, unknown>>;

/**
 * `importOf` for the request of entry `by`, noting each import it hands out, and whether each is still its file's in
 * `current`: a reload drops a file's import for a newer one, whose answer a load that read the old one must not
 * overwrite when it lands late. `stands` says whether an import read still answers though `current` holds another,
 * as a rejected one does while its retry is pending or has rejected too.
 */
export function trackedImports(
  importOf: ImportOf,
  current: Imports,
  by?: string,
  stands: (read: Promise<Record<string, unknown>>, now: Promise<Record<string, unknown>> | undefined) => boolean = (read, now) => read === now,
) {
  const read: Imports = new Map();
  return {
    /** Each file asked for so far, with the import handed out. */
    read: read as ReadonlyMap<string, Promise<Record<string, unknown>>>,
    importOf: (file: string) => {
      const loading = importOf(file, by);
      read.set(file, loading);
      return loading;
    },
    latest: () => [...read].every(([file, loading]) => stands(loading, current.get(file))),
  };
}

/** `entry`'s file, imported as `mod`: each of `siblings` loaded and prepared under `setup`, or faulted, on its own. */
export function prepareFile(
  mod: Record<string, unknown>,
  entry: IndexEntry,
  siblings: readonly IndexEntry[],
  setup: FrameSetup,
  load: StoryLoader,
): FileOutcomes {
  const stories = load(mod, entry.title, setup.parameters, entry.metaId);
  const out: FileOutcomes = new Map();
  for (const sibling of siblings) {
    const story = stories.find((s) => s.exportName === sibling.exportName);
    if (!story) continue;
    out.set(
      sibling.id,
      prepareStory(story, setup.prepare).then((o): LoadOutcome => ('story' in o ? { loaded: { kind: 'story', story } } : o)),
    );
  }
  return out;
}

/** Settles each of a file's stories as its own preparation does, while `latest` holds; only `only`'s, when given. */
export function publishEach(
  result: Promise<FileOutcomes>,
  latest: () => boolean,
  settle: (result: ReadonlyMap<string, Loaded>, failed?: ReadonlyMap<string, Error>) => void,
  only?: string,
): void {
  // The file's import or loader failing is the requests' to report.
  result.then((outcomes) => {
    for (const [id, outcome] of outcomes) {
      if (only !== undefined && id !== only) continue;
      void outcome.then((o) => {
        if (!latest()) return;
        if ('loaded' in o) settle(new Map([[id, o.loaded]]));
        else settle(new Map(), new Map([[id, o.fault]]));
      });
    }
  }, () => {});
}

/** What a story entry loads from: its file, the title and meta id its file is loaded under, and its export. */
export const storySourceKey = (entry: IndexEntry): string =>
  JSON.stringify([entry.file, entry.title, entry.exportName, entry.metaId ?? null]);

/**
 * What each entry of `index` loads from, by id: a story's file and export, and an index page's member entries. An
 * entry whose source changes has to load again, and a load begun before the change must not land.
 */
export function sourceKeys(index: readonly IndexEntry[]): Map<string, string> {
  const pages = pageIds(index);
  // A page links to other components' pages, whose ids are their titles' unless a meta names one.
  const named = [...pages].filter(([title, id]) => id !== indexId(title));
  const members = new Map<string, IndexEntry[]>();
  for (const entry of index) {
    if (isIndexId(entry.id)) continue;
    const page = pages.get(entry.title)!;
    const held = members.get(page);
    if (held) held.push(entry);
    else members.set(page, [entry]);
  }
  return new Map(
    index.map((entry) => [
      entry.id,
      isIndexId(entry.id)
        ? stableStringify([members.get(entry.id) ?? [], named])
        : storySourceKey(entry),
    ]),
  );
}
