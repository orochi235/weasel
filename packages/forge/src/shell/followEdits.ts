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
  importers(next: FrameImporters | undefined): void;
  /** Stops hot updates before the workshop unmounts. */
  dispose(): void;
  /** Hands the workshop the graph `deps.js` first loaded with, unless a newer one was already pushed. */
  dependencies(initial: ComponentGraph): void;
}

/**
 * Feeds the workshop what the vite plugin pushes after an edit. An edit to a story file, or to a module one imports,
 * reaches the page as an update of the importers module, whose fresh import() URLs carry the new timestamps; the files
 * it reaches arrive just before, so the reload waits for the importers that can fetch them. Any update at all, a
 * stylesheet's included, means a capture taken before it may show the story as it no longer is.
 */
export function followEdits(hot: HotEvents | undefined, workshop: MountedWorkshop): FollowedEdits {
  const stale = new Set<string>();
  let pushed = false;
  let disposed = false;
  const listeners = [
    ['forge:index', (next: readonly IndexEntry[]) => workshop.setIndex(next)],
    ['forge:deps', (next: ComponentGraph) => {
      pushed = true;
      workshop.setDependencies(next);
    }],
    ['forge:story', ({ file }: { file: string }) => {
      stale.add(file);
      workshop.revise();
    }],
    ['vite:beforeUpdate', () => workshop.revise()],
  ] as const;
  for (const [event, listener] of listeners) hot?.on(event, listener);
  return {
    importers(next) {
      if (disposed || !next) return;
      workshop.setImporters(next);
      for (const file of stale) workshop.reloadStory(file);
      stale.clear();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const [event, listener] of listeners) hot?.off(event, listener);
      stale.clear();
    },
    dependencies(initial) {
      if (!disposed && !pushed) workshop.setDependencies(initial);
    },
  };
}
