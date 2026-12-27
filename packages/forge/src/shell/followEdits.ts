import type { FrameImporters } from '../frame/mountFrame';
import type { ComponentGraph, IndexEntry } from '../story/types';
import type { MountedWorkshop } from './mountWorkshop';

/** The part of vite's `import.meta.hot` the workshop listens on. */
export interface HotEvents {
  on(event: string, listener: (data: never) => void): void;
  off(event: string, listener: (data: never) => void): void;
}

/** What the shell entry hands an accepted importers module to. */
export interface FollowedEdits {
  /** `revision` is the timestamp of the update that fetched `next`; without one, `next` counts as the newest. */
  importers(next: FrameImporters | undefined, revision?: number): void;
  /** Stops hot updates before the workshop unmounts. */
  dispose(): void;
  /** Hands the workshop the graph `deps.js` first loaded with, unless a newer one was already pushed. */
  dependencies(initial: ComponentGraph): void;
}

/** A story file an edit reaches, and the timestamp of the vite update that carries the edit. */
interface StoryEdit {
  file: string;
  revision: number;
}

/** The part of vite's update payload read here. */
interface HotUpdate {
  updates: readonly { acceptedPath: string; timestamp: number }[];
}

const IMPORTERS = 'virtual:forge/importers.js';

/**
 * The edited story files waiting for the importers that can fetch them. An edit waits only once an update names the
 * importers module at its revision: an update a component accepted for itself has already refreshed the story. Vite
 * may still pass that same update on to the importers afterward (`hot.invalidate()`), so its files are kept until then.
 */
function pendingEdits() {
  const named = new Map<number, Set<string>>();
  /** Each importers revision announced, in the order the server sent them, which is the order it invalidated in. */
  const announced: number[] = [];
  let waiting: { file: string; at: number }[] = [];
  let inUse = -1;
  return {
    edited({ file, revision }: StoryEdit) {
      const files = named.get(revision) ?? new Set();
      named.set(revision, files.add(file));
    },
    updated({ updates }: HotUpdate) {
      for (const { acceptedPath, timestamp } of updates) {
        if (!acceptedPath.endsWith(IMPORTERS) || announced.at(-1) === timestamp) continue;
        const at = announced.push(timestamp) - 1;
        for (const file of named.get(timestamp) ?? []) waiting.push({ file, at });
        named.delete(timestamp);
      }
    },
    /** The files to reload from the importers at `revision`, or null when newer ones are in use. */
    arrived(revision: number | undefined): Set<string> | null {
      const known = revision === undefined ? -1 : announced.lastIndexOf(revision);
      const at = known === -1 ? announced.length - 1 : known;
      if (at < inUse) return null;
      inUse = at;
      const ready = new Set(waiting.filter((edit) => edit.at <= at).map((edit) => edit.file));
      waiting = waiting.filter((edit) => edit.at > at);
      return ready;
    },
  };
}

/**
 * Feeds the workshop what the vite plugin pushes after an edit. An edit to a story file, or to a module one imports,
 * reaches the page as an update of the importers module, whose fresh import() URLs carry the new timestamps; the files
 * it reaches arrive just before, so the reload waits for the importers that can fetch them. Any update at all, a
 * stylesheet's included, means a capture taken before it may show the story as it no longer is.
 */
export function followEdits(hot: HotEvents | undefined, workshop: MountedWorkshop): FollowedEdits {
  const edits = pendingEdits();
  let pushed = false;
  let disposed = false;
  const listeners = [
    ['forge:index', (next: readonly IndexEntry[]) => workshop.setIndex(next)],
    ['forge:deps', (next: ComponentGraph) => {
      pushed = true;
      workshop.setDependencies(next);
    }],
    ['forge:story', (edit: StoryEdit) => {
      edits.edited(edit);
      workshop.revise();
    }],
    ['vite:beforeUpdate', (update: HotUpdate) => {
      edits.updated(update);
      workshop.revise();
    }],
  ] as const;
  for (const [event, listener] of listeners) hot?.on(event, listener);
  return {
    importers(next, revision) {
      if (disposed || !next) return;
      const ready = edits.arrived(revision);
      if (!ready) return;
      workshop.setImporters(next);
      for (const file of ready) workshop.reloadStory(file);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const [event, listener] of listeners) hot?.off(event, listener);
    },
    dependencies(initial) {
      if (!disposed && !pushed) workshop.setDependencies(initial);
    },
  };
}
