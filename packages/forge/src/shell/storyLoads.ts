import { useLatest } from '@weasel-js/core';
import { deepEqual, getOwn } from '@weasel-js/registry';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FrameSetup } from '../frame/FrameController';
import type { FrameImporters } from '../frame/mountFrame';
import { loadIndexBundle } from '../story/indexBundle';
import { isIndexId, pageIds } from '../story/indexPages';
import type { Libraries } from '../story/library';
import type { StoryLoader } from '../story/load';
import type { IndexEntry } from '../story/types';
import type { Loaded } from './documentInstrument';
import { type FileLoad, type ImportOf, type Imports, prepareFile, publishEach, sourceKeys, storySourceKey, trackedImports } from './storyFileLoads';
import { type LoadStates, useLoadStates } from './storyLoadStates';

export { pruned } from './storyLoadStates';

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
  /**
   * Per entry id, how many times what it had loaded was dropped for it to load again: a reload of a file it reads (an
   * index page counts each of its files'), or a change to what it loads from.
   */
  generations: ReadonlyMap<string, number>;
  /** Load `entry`, with every story its file holds. */
  request: (entry: IndexEntry) => void;
  /** Drops what was loaded from `file`, so the entries that had it load again. */
  reload: (file: string) => void;
  /**
   * Forget every entry `index` does not hold, and every file none of them names; an entry whose source changed (its
   * file, or an index page's stories) loads again. Called while rendering, as the index changes.
   */
  prune: (index: readonly IndexEntry[]) => void;
}

/** One request's view of the loads: where it settles, and whether what it read is still current. */
interface Asking {
  source: StoryLoadSource;
  reads: ReturnType<typeof trackedImports>;
  /** Settles only entries whose source is still the one the request read. */
  states: Pick<LoadStates, 'settle' | 'fail'>;
}

function requestIndex(entry: IndexEntry, asking: Asking, indexLoads: Map<string, object>): void {
  const { source, reads, states } = asking;
  const { index, load, setup, libraries } = source;
  // The newest request for a page answers it: an older one landing late, its stories since changed, must not.
  const token = {};
  indexLoads.set(entry.id, token);
  const latest = () => reads.latest() && indexLoads.get(entry.id) === token;
  const from = { index, importOf: reads.importOf, load, parameters: setup.parameters, prepare: setup.prepare, libraries };
  void loadIndexBundle(entry.id, from)
    .then((bundle) => { if (latest()) states.settle(new Map<string, Loaded>([[entry.id, { kind: 'index', bundle }]])); })
    .catch((error: unknown) => { if (latest()) states.fail([entry.id], error); });
}

function requestFile(entry: IndexEntry, asking: Asking, fileLoads: Map<string, FileLoad>): void {
  const { source, reads, states } = asking;
  const { setup, load } = source;
  const siblings = source.index.filter((e) => e.file === entry.file && !isIndexId(e.id));
  const ids = siblings.map((e) => e.id);
  const module = reads.importOf(entry.file);
  // What each sibling is loaded from, not only its id: an index naming another export under the same id loads again.
  const sources = JSON.stringify(siblings.map((e) => [e.id, storySourceKey(e)]));
  let shared = fileLoads.get(entry.file);
  const fresh = !shared || shared.module !== module || shared.sources !== sources || shared.setup !== setup || shared.load !== load;
  if (!shared || fresh) {
    const result = module.then((mod) => prepareFile(mod, entry, siblings, setup, load));
    shared = { module, sources, setup, load, result };
    fileLoads.set(entry.file, shared);
  }
  const answered = shared;
  // A load the file's newer one replaced (a reload, a new setup or loader) must not overwrite it when it lands late.
  const latest = () => reads.latest() && fileLoads.get(entry.file) === answered;
  // A load joined settles the asking entry from what it holds: what it published before may have been pruned since.
  publishEach(answered.result, latest, states.settle, fresh ? undefined : entry.id);
  void answered.result
    .then((outcomes) => {
      if (latest() && !outcomes.has(entry.id)) {
        states.settle(new Map(), new Map([[entry.id, new Error(`${entry.file} has no story export "${entry.exportName}"`)]]));
      }
    })
    .catch((error: unknown) => { if (latest()) states.fail(ids, error); });
}

/** `states`, settling only the entries `holds` still says the request read the current source of. */
function guarded(states: Asking['states'], holds: (id: string) => boolean): Asking['states'] {
  const kept = <V>(map: ReadonlyMap<string, V>) => new Map([...map].filter(([id]) => holds(id)));
  return {
    settle: (result, failed = new Map()) => states.settle(kept(result), kept(failed)),
    fail: (ids, error) => states.fail(ids.filter(holds), error),
  };
}

/** Loads story modules and index pages on request, one import per file shared by every entry it holds. */
export function useStoryLoads(source: StoryLoadSource): StoryLoads {
  const states = useLoadStates();
  // One import per file, shared by every entry it holds; a reload drops the file's promise and asks again.
  const imports = useRef<Imports>(new Map());
  const liveRef = useLatest(source);
  // Files asked for before the importers held them: a story file added while the workshop runs lists first.
  const missing = useRef(new Set<string>());
  // Per file, its latest load: entries asking for a file its import still answers join it rather than load again.
  const fileLoads = useRef(new Map<string, FileLoad>());
  // Per index page, its latest request.
  const indexLoads = useRef(new Map<string, object>());
  // Every entry asked for: a mounted face waits on each, so dropping one's load sends it back to ask again.
  const asked = useRef(new Set<string>());

  // Each entry's source as the index last pruned against named it, and the entries whose source that changed. Kept as
  // state, and copied to the refs and caches as it commits, so a render React discards leaves the loads as they were.
  const [pruning, setPruning] = useState(() => ({ index: source.index, sources: sourceKeys(source.index), changed: new Set<string>() }));
  const sourcesRef = useRef<ReadonlyMap<string, string>>(pruning.sources);

  // Imports that rejected: the next request imports the file again rather than answer the same failure.
  const rejected = useRef(new WeakSet<Promise<Record<string, unknown>>>());
  // Each retry, to the rejected import it replaced; and the imports that fulfilled.
  const retries = useRef(new WeakMap<Promise<Record<string, unknown>>, Promise<Record<string, unknown>>>());
  const fulfilled = useRef(new WeakSet<Promise<Record<string, unknown>>>());

  const { settle, fail, drop, keepOnly, regenerate } = states;
  const faultsRef = useLatest(states.faults);

  // A retry that fulfils sends back to load what the failure it retried touched: the file's faulted stories and the
  // index pages reading it, less the entry that made it. A story's own load settles its siblings, so a story making it
  // sends back only the pages. Only on success: an import that always rejects would otherwise send them round for ever.
  const retried = useLatest((file: string, by: string | undefined) => {
    const { index } = liveRef.current;
    const stories = index.filter((e) => e.file === file && !isIndexId(e.id));
    const pages = pageIds(index);
    const read = new Set(stories.map((e) => pages.get(e.title)));
    const byStory = by !== undefined && !isIndexId(by);
    const ids = new Set([
      ...(byStory ? [] : stories.filter((e) => faultsRef.current.has(e.id)).map((e) => e.id)),
      ...index.filter((e) => read.has(e.id)).map((e) => e.id),
    ]);
    if (by !== undefined) ids.delete(by);
    if (ids.size === 0) return;
    for (const id of ids) indexLoads.current.delete(id);
    drop(ids);
    regenerate(null, ids);
  });

  const importOf = useCallback<ImportOf>((file, by) => {
    let loading = imports.current.get(file);
    if (!loading || rejected.current.has(loading)) {
      const replaced = loading;
      const importer = getOwn(liveRef.current.importers ?? {}, file);
      if (!importer) missing.current.add(file);
      // An importer that throws before returning its promise rejects it, as one whose promise rejects does.
      const next = importer
        ? new Promise<Record<string, unknown>>((resolve) => resolve(importer()))
        : Promise.reject(new Error(`No importer for ${file}`));
      next.then(
        () => {
          fulfilled.current.add(next);
          if (replaced && imports.current.get(file) === next) retried.current(file, by);
        },
        () => rejected.current.add(next),
      );
      if (replaced) retries.current.set(next, replaced);
      imports.current.set(file, next);
      loading = next;
    }
    return loading;
  }, [liveRef, retried]);

  // A rejected import still answers a request that read it while its retry is pending or has rejected too, so the
  // request settles with the failure; a retry that fulfils sends that request's entry back to load instead.
  const stands = useCallback((read: Promise<Record<string, unknown>>, now: Promise<Record<string, unknown>> | undefined): boolean => {
    if (read === now) return true;
    if (!now || !rejected.current.has(read) || fulfilled.current.has(now)) return false;
    for (let was = retries.current.get(now); was; was = retries.current.get(was)) if (was === read) return true;
    return false;
  }, []);

  // What was loaded holds only for what prepared it: a new `prepare`, `parameters`, loader or libraries sends every entry
  // asked for back to load afresh, and a load begun before no longer lands. The rest of the setup applies as it renders.
  const { load, libraries } = source;
  const { prepare } = source.setup;
  // Compared by content, a function or any other non-plain value by identity, so a new `format` function counts.
  const { parameters } = source.setup;
  const [madeWith, setMadeWith] = useState({ prepare, parameters, load, libraries });
  if (madeWith.prepare !== prepare || !deepEqual(madeWith.parameters, parameters) || madeWith.load !== load || madeWith.libraries !== libraries) {
    setMadeWith({ prepare, parameters, load, libraries });
    keepOnly(new Set());
    regenerate(null, asked.current);
  }
  const made = useRef(madeWith);
  useLayoutEffect(() => {
    if (made.current === madeWith) return;
    made.current = madeWith;
    fileLoads.current.clear();
    indexLoads.current.clear();
  }, [madeWith]);
  const request = useCallback(
    (entry: IndexEntry): void => {
      asked.current.add(entry.id);
      const stamp = sourcesRef.current;
      const holds = (id: string) => sourcesRef.current?.get(id) === stamp?.get(id);
      const reads = trackedImports(importOf, imports.current, entry.id, stands);
      const asking = { source: liveRef.current, reads, states: guarded({ settle, fail }, holds) };
      if (isIndexId(entry.id)) requestIndex(entry, asking, indexLoads.current);
      else requestFile(entry, asking, fileLoads.current);
    },
    [importOf, stands, liveRef, settle, fail],
  );

  const reload = useCallback(
    (file: string) => {
      imports.current.delete(file);
      fileLoads.current.delete(file);
      const { index } = liveRef.current;
      const stories = index.filter((e) => e.file === file);
      const pages = pageIds(index);
      const read = new Set(stories.map((e) => pages.get(e.title)));
      const ids = new Set([...stories, ...index.filter((e) => read.has(e.id))].map((e) => e.id));
      drop(ids);
      regenerate(null, ids);
    },
    [liveRef, drop, regenerate],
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
    const was = pruning.sources;
    const now = sourceKeys(index);
    const changed = new Set([...now].filter(([id, key]) => was.has(id) && was.get(id) !== key).map(([id]) => id));
    setPruning({ index, sources: now, changed });
    keepOnly(new Set([...now.keys()].filter((id) => !changed.has(id))));
    // Every changed entry, asked for in the document or not: a framed story's frame and readiness are keyed by it too.
    regenerate(new Set(now.keys()), changed);
  };

  // The caches let go of what the committed index no longer holds.
  useLayoutEffect(() => {
    const { index, sources: now, changed } = pruning;
    if (sourcesRef.current === now) return;
    sourcesRef.current = now;
    const files = new Set(index.map((entry) => entry.file));
    for (const cache of [imports.current, fileLoads.current]) {
      for (const file of [...cache.keys()]) if (!files.has(file)) cache.delete(file);
    }
    for (const file of [...missing.current]) if (!files.has(file)) missing.current.delete(file);
    for (const id of [...indexLoads.current.keys()]) if (!now.has(id) || changed.has(id)) indexLoads.current.delete(id);
    for (const id of [...asked.current]) if (!now.has(id)) asked.current.delete(id);
  }, [pruning]);

  return { loaded: states.loaded, faults: states.faults, generations: states.generations, request, reload, prune };
}
