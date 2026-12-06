import { useLatest } from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FrameSetup } from '../frame/FrameController';
import type { FrameImporters } from '../frame/mountFrame';
import { loadIndexBundle } from '../story/indexBundle';
import { indexId, isIndexId } from '../story/indexPages';
import type { Libraries } from '../story/library';
import type { StoryLoader } from '../story/load';
import type { IndexEntry } from '../story/types';
import type { Loaded } from './documentInstrument';

/** A map less every key `ids` does not hold; the same map when there is none. */
export const pruned = <V>(map: ReadonlyMap<string, V>, ids: Set<string>): ReadonlyMap<string, V> =>
  [...map.keys()].every((id) => ids.has(id)) ? map : new Map([...map].filter(([id]) => ids.has(id)));

const toError = (error: unknown): Error => (error instanceof Error ? error : new Error(String(error)));

type Imports = Map<string, Promise<Record<string, unknown>>>;

/** A file's stories, each loaded and prepared or failed on its own, by entry id. */
interface FileOutcome {
  loaded: Map<string, Loaded>;
  faults: Map<string, Error>;
}

/** A file's stories, loaded and prepared once from one import of it, for every entry that asks while it holds. */
interface FileLoad {
  module: Promise<Record<string, unknown>>;
  /** What it was loaded with: a change to any of them loads the file again. */
  ids: string;
  setup: FrameSetup;
  load: StoryLoadSource['load'];
  result: Promise<FileOutcome>;
}

/**
 * `importOf`, noting each import it hands out, and whether each is still its file's in `current`: a reload drops a
 * file's import for a newer one, whose answer a load that read the old one must not overwrite when it lands late.
 */
function trackedImports(importOf: (file: string) => Promise<Record<string, unknown>>, current: Imports) {
  const read: Imports = new Map();
  return {
    importOf: (file: string) => {
      const loading = importOf(file);
      read.set(file, loading);
      return loading;
    },
    latest: () => [...read].every(([file, loading]) => current.get(file) === loading),
  };
}

/** `entry`'s file, imported as `mod`: each of `siblings` loaded and prepared under `setup`, or faulted, on its own. */
async function prepareFile(
  mod: Record<string, unknown>,
  entry: IndexEntry,
  siblings: readonly IndexEntry[],
  setup: FrameSetup,
  load: StoryLoader,
): Promise<FileOutcome> {
  const stories = load(mod, entry.title, setup.parameters, entry.metaId);
  const out: FileOutcome = { loaded: new Map(), faults: new Map() };
  for (const sibling of siblings) {
    const story = stories.find((s) => s.exportName === sibling.exportName);
    if (!story) continue;
    try {
      await setup.prepare?.(story);
      out.loaded.set(sibling.id, { kind: 'story', story });
    } catch (error) {
      out.faults.set(sibling.id, toError(error));
    }
  }
  return out;
}

/** What stories load from: read at the time of each load, so a load asked for earlier sees the newest. */
export interface StoryLoadSource {
  index: readonly IndexEntry[];
  importers: FrameImporters | undefined;
  setup: FrameSetup;
  load: StoryLoader;
  libraries: Libraries;
}

/** The stories loaded into the workshop document so far, and the calls that load them. */
export interface StoryLoads {
  /** Each entry's loaded story or index page, by id. */
  loaded: ReadonlyMap<string, Loaded>;
  /** Each entry whose load failed, by id. */
  faults: ReadonlyMap<string, Error>;
  /** Per entry id, how many reloads of a file it reads it has had: an index page counts each of its files'. */
  generations: ReadonlyMap<string, number>;
  /** Load `entry`, with every story its file holds. */
  request: (entry: IndexEntry) => void;
  /** Drops what was loaded from `file`, so the entries that had it load again. */
  reload: (file: string) => void;
  /**
   * Forget every entry `index` does not hold or now names another file for, and every file none of them names. Called
   * while rendering, as the index changes.
   */
  prune: (index: readonly IndexEntry[]) => void;
}

/** Loads story modules and index pages on request, one import per file shared by every entry it holds. */
export function useStoryLoads(source: StoryLoadSource): StoryLoads {
  const [loaded, setLoaded] = useState<ReadonlyMap<string, Loaded>>(() => new Map());
  const [faults, setFaults] = useState<ReadonlyMap<string, Error>>(() => new Map());
  // Per entry, how many reloads of its files it has had: a pending face keyed by it asks again after one.
  const [generations, setGenerations] = useState<ReadonlyMap<string, number>>(() => new Map());

  // One import per file, shared by every entry it holds; a reload drops the file's promise and asks again.
  const imports = useRef<Imports>(new Map());
  const liveRef = useLatest(source);
  // Files asked for before the importers held them: a story file added while the workshop runs lists first.
  const missing = useRef(new Set<string>());
  // Per file, its latest load: entries asking for a file its import still answers join it rather than load again.
  const fileLoads = useRef(new Map<string, FileLoad>());

  // Each entry's file as the index last pruned against named it: an entry moved to another file loads afresh.
  const filesRef = useRef<ReadonlyMap<string, string> | null>(null);
  filesRef.current ??= new Map(source.index.map((entry) => [entry.id, entry.file]));

  // Imports that rejected: the next request imports the file again rather than answer the same failure.
  const rejected = useRef(new WeakSet<Promise<Record<string, unknown>>>());

  const importOf = useCallback((file: string): Promise<Record<string, unknown>> => {
    let loading = imports.current.get(file);
    if (!loading || rejected.current.has(loading)) {
      const importer = getOwn(liveRef.current.importers ?? {}, file);
      if (!importer) missing.current.add(file);
      // An importer that throws before returning its promise rejects it, as one whose promise rejects does.
      const next = importer
        ? new Promise<Record<string, unknown>>((resolve) => resolve(importer()))
        : Promise.reject(new Error(`No importer for ${file}`));
      next.catch(() => rejected.current.add(next));
      imports.current.set(file, next);
      loading = next;
    }
    return loading;
  }, [liveRef]);

  const request = useCallback(
    (entry: IndexEntry): void => {
      const { setup: current, load: loadModule } = liveRef.current;
      const settle = (result: ReadonlyMap<string, Loaded>, failed: ReadonlyMap<string, Error> = new Map()) => {
        setLoaded((prev) => {
          const next = new Map(prev);
          for (const [id, value] of result) next.set(id, value);
          for (const id of failed.keys()) next.delete(id);
          return next;
        });
        setFaults((prev) => {
          const cleared = [...result.keys()].some((id) => prev.has(id)) ? pruned(prev, new Set([...prev.keys()].filter((id) => !result.has(id)))) : prev;
          return failed.size ? new Map([...cleared, ...failed]) : cleared;
        });
      };
      const fail = (ids: string[], error: unknown) => {
        const fault = toError(error);
        setLoaded((prev) => pruned(prev, new Set([...prev.keys()].filter((id) => !ids.includes(id)))));
        setFaults((prev) => new Map([...prev, ...ids.map((id): [string, Error] => [id, fault])]));
      };
      const reads = trackedImports(importOf, imports.current);
      if (isIndexId(entry.id)) {
        const { index: entries, libraries } = liveRef.current;
        const source = { index: entries, importOf: reads.importOf, load: loadModule, parameters: current.parameters, prepare: current.prepare, libraries };
        void loadIndexBundle(entry.id, source)
          .then((bundle) => { if (reads.latest()) settle(new Map<string, Loaded>([[entry.id, { kind: 'index', bundle }]])); })
          .catch((error: unknown) => { if (reads.latest()) fail([entry.id], error); });
        return;
      }
      const siblings = liveRef.current.index.filter((e) => e.file === entry.file && !isIndexId(e.id));
      const ids = siblings.map((e) => e.id);
      const module = reads.importOf(entry.file);
      const key = ids.join('\n');
      let shared = fileLoads.current.get(entry.file);
      if (!shared || shared.module !== module || shared.ids !== key || shared.setup !== current || shared.load !== loadModule) {
        const result = module.then((mod) => prepareFile(mod, entry, siblings, current, loadModule));
        shared = { module, ids: key, setup: current, load: loadModule, result };
        fileLoads.current.set(entry.file, shared);
      }
      const answered = shared;
      // A load the file's newer one replaced (a reload, a new setup or loader) must not overwrite it when it lands late.
      const latest = () => reads.latest() && fileLoads.current.get(entry.file) === answered;
      void answered.result
        .then(({ loaded: result, faults: failed }) => {
          if (!latest()) return;
          if (result.has(entry.id) || failed.has(entry.id)) settle(result, failed);
          else settle(result, new Map([...failed, [entry.id, new Error(`${entry.file} has no story export "${entry.exportName}"`)]]));
        })
        .catch((error: unknown) => { if (latest()) fail(ids, error); });
    },
    [importOf, liveRef],
  );

  const reload = useCallback(
    (file: string) => {
      imports.current.delete(file);
      fileLoads.current.delete(file);
      const affected = liveRef.current.index.filter((e) => e.file === file || (isIndexId(e.id) && liveRef.current.index.some((s) => s.file === file && indexId(s.title) === e.id)));
      const ids = new Set(affected.map((e) => e.id));
      setLoaded((prev) => pruned(prev, new Set([...prev.keys()].filter((id) => !ids.has(id)))));
      setFaults((prev) => pruned(prev, new Set([...prev.keys()].filter((id) => !ids.has(id)))));
      setGenerations((prev) => {
        const next = new Map(prev);
        for (const id of ids) next.set(id, (prev.get(id) ?? 0) + 1);
        return next;
      });
    },
    [liveRef],
  );

  const { importers } = source;
  useEffect(() => {
    for (const file of [...missing.current]) {
      if (!importers || !getOwn(importers, file)) continue;
      missing.current.delete(file);
      reload(file);
    }
  }, [importers, reload]);

  const prune = (index: readonly IndexEntry[]) => {
    const was = filesRef.current;
    filesRef.current = new Map(index.map((entry) => [entry.id, entry.file]));
    const ids = new Set(index.filter((entry) => (was?.get(entry.id) ?? entry.file) === entry.file).map((entry) => entry.id));
    const files = new Set(index.map((entry) => entry.file));
    for (const cache of [imports.current, fileLoads.current]) {
      for (const file of [...cache.keys()]) if (!files.has(file)) cache.delete(file);
    }
    for (const file of [...missing.current]) if (!files.has(file)) missing.current.delete(file);
    setLoaded((prev) => pruned(prev, ids));
    setFaults((prev) => pruned(prev, ids));
    setGenerations((prev) => pruned(prev, ids));
  };

  return { loaded, faults, generations, request, reload, prune };
}
