import { encodeSnapshot, type View } from '@weasel-js/core';
import type { RecordingHost } from '@weasel-js/replay';
import { flushSync } from 'react-dom';
import { DRAW_LOAD_OPTIONS, reviveSnapshot } from '../persistence';
import { pagedDrawing } from '../sceneLoading';

/** The parts of the editor a recording's baseline covers. */
export interface RecordingTarget {
  scene: { toJSON(): unknown; loadState(json: never, opts?: typeof DRAW_LOAD_OPTIONS): void };
  view(): View;
  setView(view: View): void;
}

const finite = (v: unknown): boolean => Number.isFinite(v);

/** `view` as a camera draw can show, or an error saying it is not one: a finite `x`, `y`, and `scale`. */
function requireView(view: unknown): View {
  const v = view as Partial<View> | null;
  if (typeof v === 'object' && v !== null && finite(v.x) && finite(v.y)
    && typeof v.scale === 'object' && v.scale !== null && finite(v.scale.x) && finite(v.scale.y)) return v as View;
  throw new Error("The recording's view is not one draw can show: it needs a finite x, y, and scale.");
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
      const view = requireView(snapshot.view);
      target.scene.loadState(pagedDrawing(reviveSnapshot(snapshot.scene)) as never, DRAW_LOAD_OPTIONS);
      // Committed now: replay's first press hit-tests against the camera as soon as this returns.
      flushSync(() => target.setView(view));
    },
  };
}
