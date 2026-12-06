import { encodeSnapshot, type View } from '@weasel-js/core';
import type { RecordingHost } from '@weasel-js/replay';
import { DRAW_LOAD_OPTIONS, reviveSnapshot } from '../persistence';
import { pagedDrawing } from '../sceneLoading';

/** The parts of the editor a recording's baseline covers. */
export interface RecordingTarget {
  scene: { toJSON(): unknown; loadState(json: never, opts?: typeof DRAW_LOAD_OPTIONS): void };
  view(): View;
  setView(view: View): void;
}

/** The baseline half of a {@link RecordingHost}: the scene and the camera. */
export function baselineOf(target: RecordingTarget): Pick<RecordingHost<View>, 'snapshot' | 'restore'> {
  return {
    snapshot: () => ({
      version: 2,
      // Encoded, so typed-array path data survives the recording's own JSON.
      scene: encodeSnapshot(target.scene.toJSON()),
      view: target.view(),
    }),
    restore: (snapshot) => {
      target.scene.loadState(pagedDrawing(reviveSnapshot(snapshot.scene)) as never, DRAW_LOAD_OPTIONS);
      target.setView(snapshot.view);
    },
  };
}
