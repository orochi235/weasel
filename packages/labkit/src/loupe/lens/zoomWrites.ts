import { applyLensOps, setLensOps, settingsOf } from './lensScene';
import type { LensScene } from './lensTypes';

/** The zoom's writes to a lens's factor, grouped into undo steps by the edit that makes them. */
export interface ZoomWrites {
  /** Whether an edit has written and not yet ended. */
  readonly open: boolean;
  write<C>(scene: LensScene<C>, lensId: string, factor: number): void;
  /** The edit is over, its writes one undo step. */
  settle(): void;
  /** The edit is over and its factor put back: its step goes too, unless something else was recorded during it. */
  cancel(): void;
}

/** Counts edits for every zoom at once, so one mounted again cannot fold its first edit into the last one's step. */
let edits = 0;

export function createZoomWrites(): ZoomWrites {
  // `version` is the history's as the last write left it, and `alone` whether nothing else has been recorded since the
  // first: then the step on top is this edit's, and holds all of it.
  let edit: {
    scene: LensScene<unknown>;
    lensId: string;
    from: number;
    key: string;
    version: number;
    alone: boolean;
  } | null = null;
  return {
    get open() {
      return edit !== null;
    },
    write(scene, lensId, factor) {
      const now = settingsOf(scene, lensId);
      if (now === null || now.factor === factor) return;
      const { history } = scene;
      edit ??= {
        scene: scene as LensScene<unknown>,
        lensId,
        from: now.factor,
        key: `lens-zoom:${lensId}:${++edits}`,
        version: history.getVersion(),
        alone: true,
      };
      edit.alone &&= edit.version === history.getVersion();
      scene.batch('zoom lens', () => applyLensOps(scene, setLensOps(scene, lensId, { factor })), {
        coalesceKey: edit.key,
      });
      edit.version = history.getVersion();
    },
    settle() {
      edit = null;
    },
    cancel() {
      const was = edit;
      edit = null;
      if (was === null) return;
      const { scene, lensId, from } = was;
      if (was.alone && was.version === scene.history.getVersion()) {
        scene.history.undo();
        scene.history.dropRedo();
      } else {
        const current = settingsOf(scene, lensId);
        if (current !== null && current.factor !== from) {
          applyLensOps(scene, setLensOps(scene, lensId, { factor: from }));
        }
      }
    },
  };
}
