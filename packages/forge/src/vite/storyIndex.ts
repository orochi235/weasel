import { globSync, readFileSync, statSync } from 'node:fs';
import { basename, relative } from 'node:path';
import { posixRelative, posixResolve } from './posixPath.ts';
import type { Logger } from 'vite';
import { byComponent } from '../story/indexPages.ts';
import type { IndexEntry } from '../story/types.ts';
import type { ResolveImport } from './componentGraph.ts';
import { foreignCallees, type UnreadExport } from './indexFile.ts';
import { indexStory } from './indexStory.ts';
import type { OnRead } from './outsideWatch.ts';
import { isStoryFile, nodeGlob, storyGlobOf } from './storyGlob.ts';
import { UncertainIsolation } from './storySpec.ts';
import { importBase } from './trace.ts';
import { warnShared } from './titleReport.ts';
import { createWrapperResolver, sameResolution, type WrapperResolution } from './wrappers.ts';

/** What the story index reads from: the story globs, and the plugin's state, each read when it is needed. */
export interface StoryIndexOptions {
  /** Globs of story files, relative to the root. */
  stories: string[];
  root(): string;
  logger(): Logger | undefined;
  logError(err: unknown): void;
  /** Hears every file read to decide a story file's wrappers, and the paths imports were resolved from: a change at one must re-decide it. */
  onRead?: OnRead;
}

/**
 * What an update did: the new index and whether it changed, and whether the set of files with stories changed. Either
 * can change alone: a file whose only story id another file already declares adds an importable file to an unchanged
 * index.
 */
export interface IndexUpdate {
  index: IndexEntry[];
  indexChanged: boolean;
  importablesChanged: boolean;
}

/** The story files, each read into its entries, kept current as files change. */
export interface StoryIndex {
  /** Story files, each with its entries; a file that failed to parse has none. */
  files(): Map<string, IndexEntry[]>;
  /** Every entry, ordered by component. */
  index(): IndexEntry[];
  /** The first pass deciding every story file's wrappers, run once before the index is first served. */
  settleAll(resolveImport: ResolveImport): Promise<void>;
  /** Re-reads a story file after `event`, and any story file whose meta or stories were resolved through it. */
  update(file: string, event: 'add' | 'change' | 'unlink', resolveImport: ResolveImport): Promise<IndexUpdate | null>;
  /** Forgets every file read, for a new root. */
  reset(): void;
}

const unreadMessage = (what: UnreadExport, file: string): string =>
  what === 'meta'
    ? `[forge] ${file}: its meta is declared in another module, so its title, includeStories, and excludeStories are not read; declare the meta in this file`
    : `[forge] ${file}: stories re-exported by export * are not listed; export them by name`;

/** The files the story globs match under `root`, each once. */
function storyFilesIn(root: string, stories: readonly string[]): string[] {
  const files = stories.flatMap((pattern) =>
    globSync(nodeGlob(pattern), { cwd: root, exclude: (name) => basename(String(name)) === 'node_modules' })
      .map((f) => posixResolve(root, f))
      // A failed story run leaves `__screenshots__/<file>.stories.tsx/` directories that match the globs.
      .filter((f) => statSync(f, { throwIfNoEntry: false })?.isFile() === true)
      .sort(),
  );
  return [...new Set(files)];
}

type StoryEvent = 'add' | 'change' | 'unlink';

function affectsWrappers({ reads, unresolved, bases }: WrapperResolution, file: string, event: StoryEvent): boolean {
  return reads.has(file) || (event === 'add' && (unresolved || bases.has(importBase(file))));
}

/**
 * The story files whose wrappers `event` on `file` can change: each that read it, and on an add, each with an import
 * that resolved to nothing or that the added file can take over (`helper.ts` beside `helper/index.ts`).
 */
function storiesThrough(wrappersOf: ReadonlyMap<string, WrapperResolution>, file: string, event: 'add' | 'change' | 'unlink'): string[] {
  return [...wrappersOf]
    .filter(([story, resolution]) => story !== file && affectsWrappers(resolution, file, event))
    .map(([story]) => story);
}

type StoryFiles = Map<string, IndexEntry[]>;

/** Orders newly discovered files by the same glob precedence and path order as the initial scan. */
function orderFiles(files: StoryFiles, root: string, stories: readonly string[]): void {
  const ranks = new Map(stories.map((pattern, i) => [pattern, i]));
  const ordered = [...files].map(([path, entries]) => ({
    path,
    entries,
    rank: ranks.get(storyGlobOf(posixRelative(root, path), stories) ?? '') ?? Infinity,
  }));
  ordered.sort((a, b) => (a.rank === b.rank ? Number(a.path > b.path) - Number(a.path < b.path) : a.rank - b.rank));
  files.clear();
  for (const { path, entries } of ordered) files.set(path, entries);
}

/** Pending resolutions share a resolver until a relevant watcher event invalidates its parse cache. */
function createSettler(
  isCurrent: (files: StoryFiles) => boolean,
  receive: (files: StoryFiles, file: string, resolution: WrapperResolution) => void,
) {
  const decisions = new Map<string, number>();
  const pending = new Set<Map<string, Set<StoryEvent>>>();
  let decided = 0;

  /**
   * Decides, for each of `targets`, which imports reached through another module are forge's `meta`/`story`, and
   * re-reads a file whose answer changed. Without it a meta imported from a project helper reads as no meta at all.
   */
  const settle = async (current: StoryFiles, targets: readonly string[], resolveImport: ResolveImport): Promise<void> => {
    const resolver = () => createWrapperResolver((file) => readFileSync(file, 'utf8'));
    let decide = resolver();
    const events = new Map<string, Set<StoryEvent>>();
    pending.add(events);
    try {
      for (const file of targets) {
        if (!isCurrent(current) || !current.has(file)) continue;
        const decision = ++decided;
        decisions.set(file, decision);
        const currentDecision = () => isCurrent(current) && current.has(file) && decisions.get(file) === decision;
        while (currentDecision()) {
          let next: WrapperResolution;
          try {
            const code = readFileSync(file, 'utf8');
            next = await decide(file, foreignCallees(code, file), resolveImport, code);
          } catch {
            // `read` has already logged a file that fails to parse.
            break;
          }
          if (!currentDecision()) break;
          if ([...events].some(([path, kinds]) => [...kinds].some((kind) => affectsWrappers(next, path, kind)))) {
            events.clear();
            decide = resolver();
            continue;
          }
          receive(current, file, next);
          break;
        }
      }
    } finally {
      pending.delete(events);
    }
  };

  return {
    settle,
    changed(file: string, event: StoryEvent) {
      for (const events of pending) {
        const kinds = events.get(file) ?? new Set<StoryEvent>();
        kinds.add(event);
        events.set(file, kinds);
      }
    },
    forget: (file: string) => decisions.delete(file),
    reset() {
      pending.clear();
      decisions.clear();
    },
  };
}

/** Reads the story files `options.stories` matches into the index, on first use. */
export function createStoryIndex(options: StoryIndexOptions): StoryIndex {
  const { stories, root, logger, logError, onRead } = options;
  let byFile: Map<string, IndexEntry[]> | null = null;
  /** Per story file, which of its foreign callees are forge's `meta`/`story`, and what was read to decide it. */
  const wrappersOf = new Map<string, WrapperResolution>();
  let settledAll: Promise<void> | null = null;

  const matches = (file: string): boolean => isStoryFile(root(), file, stories);
  /** Per story file, the source its unread exports were last warned of, so a re-read of the same source is quiet. */
  const warnedAt = new Map<string, string>();
  const deferred = new Set<string>();
  const report = (file: string, err: unknown) => {
    if (!wrappersOf.has(file) && err instanceof Error && err.cause instanceof UncertainIsolation) deferred.add(file);
    else logError(err);
  };
  const read = (file: string) => {
    const code = readFileSync(file, 'utf8');
    const unread = new Set<UnreadExport>();
    const entries = indexStory(code, file, { root: root(), stories }, wrappersOf.get(file), (what) => unread.add(what));
    if (unread.size > 0 && warnedAt.get(file) !== code) {
      warnedAt.set(file, code);
      const at = relative(root(), file);
      for (const what of unread) logger()?.warn(unreadMessage(what, at));
    }
    return entries;
  };
  /** A file that fails to parse stays in the map with no entries, so an edit that fixes it re-indexes it. */
  const files = (): Map<string, IndexEntry[]> => {
    byFile ??= new Map(
      storyFilesIn(root(), stories).map((file) => {
        try {
          return [file, read(file)];
        } catch (err) {
          report(file, err);
          return [file, []];
        }
      }),
    );
    return byFile;
  };
  const readInto = (current: Map<string, IndexEntry[]>, file: string) => {
    try {
      current.set(file, read(file));
    } catch (err) {
      report(file, err);
      current.set(file, []);
    }
  };
  const index = () => warnShared(byComponent([...files().values()].flat()), root(), logger());

  const settler = createSettler((current) => byFile === current, (current, file, next) => {
    const before = wrappersOf.get(file);
    wrappersOf.set(file, next);
    onRead?.(next.reads, next.bases);
    if (deferred.delete(file) || !sameResolution(before, next)) readInto(current, file);
  });

  const update: StoryIndex['update'] = async (file, event, resolveImport) => {
    settler.changed(file, event);
    const current = files();
    const own = event === 'add' ? matches(file) : current.has(file);
    const through = storiesThrough(wrappersOf, file, event);
    if (!own && through.length === 0) return null;

    const before = JSON.stringify(index());
    const importable = () => JSON.stringify([...current].filter(([, entries]) => entries.length > 0).map(([path]) => path));
    const importableBefore = importable();
    if (own && event === 'unlink') {
      current.delete(file);
      wrappersOf.delete(file);
      settler.forget(file);
      warnedAt.delete(file);
      deferred.delete(file);
    } else if (own) {
      readInto(current, file);
      if (event === 'add') orderFiles(current, root(), stories);
    }
    await settler.settle(current, [...(own && event !== 'unlink' ? [file] : []), ...through], resolveImport);
    const next = index();
    const indexChanged = JSON.stringify(next) !== before;
    const importablesChanged = importable() !== importableBefore;
    return indexChanged || importablesChanged ? { index: next, indexChanged, importablesChanged } : null;
  };

  return {
    files,
    index,
    settleAll: (resolveImport) => (settledAll ??= settler.settle(files(), [...files().keys()], resolveImport)),
    update,
    reset() {
      byFile = null;
      wrappersOf.clear();
      settler.reset();
      warnedAt.clear();
      deferred.clear();
      settledAll = null;
    },
  };
}
