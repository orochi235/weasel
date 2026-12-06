import { encodeSnapshot, type View } from '@weasel-js/core';
import type { RecordingBaseline, RecordingHost } from '@weasel-js/replay';
import { flushSync } from 'react-dom';
import { DRAW_LOAD_OPTIONS, reviveSnapshot } from '../persistence';
import { pagedDrawing } from '../sceneLoading';

/** The parts of the editor a recording's baseline covers. */
export interface RecordingTarget {
  scene: { toJSON(): unknown; loadState(json: never, opts?: typeof DRAW_LOAD_OPTIONS): void };
  view(): View;
  setView(view: View): void;
  /** The active tool's id, or null for none. */
  tool(): string | null;
  /** Make `id` the active tool; false, changing nothing, for a tool this build lacks. */
  setTool(id: string): boolean;
}

const finite = (v: unknown): boolean => Number.isFinite(v);

/** `view` as a camera draw can show, or an error saying it is not one: a finite `x`, `y`, and `scale`. */
function requireView(view: unknown): View {
  const v = view as Partial<View> | null;
  if (typeof v === 'object' && v !== null && finite(v.x) && finite(v.y)
    && typeof v.scale === 'object' && v.scale !== null && finite(v.scale.x) && finite(v.scale.y)) return v as View;
  throw new Error("The recording's view is not one draw can show: it needs a finite x, y, and scale.");
}

const toolOf = (target: RecordingTarget): { tool?: string } => {
  const tool = target.tool();
  return tool === null ? {} : { tool };
};

/** What a replay leaves open when it ends: the drawing as it was before Play, or the replay's own. */
export type AfterPlay = 'restore' | 'keep';

/** The baseline half of a {@link RecordingHost}: the scene, the camera, and the active tool. Its restore hands
 *  back what puts the drawing, the camera, and the tool back as they were, unless `afterPlay` says `'keep'`. */
export function baselineOf(
  target: RecordingTarget,
  afterPlay: () => AfterPlay = () => 'restore',
): Pick<RecordingHost<View>, 'snapshot' | 'restore'> {
  const snapshot = (): RecordingBaseline<View> => ({
    version: 2,
    // Encoded, so typed-array path data survives the recording's own JSON.
    scene: encodeSnapshot(target.scene.toJSON()),
    view: target.view(),
    ...toolOf(target),
  });
  const apply = (baseline: RecordingBaseline<View>): void => {
    const view = requireView(baseline.view);
    target.scene.loadState(pagedDrawing(reviveSnapshot(baseline.scene)) as never, DRAW_LOAD_OPTIONS);
    // Committed now: replay's first press hit-tests against the camera as soon as this returns.
    flushSync(() => {
      target.setView(view);
      if (baseline.tool !== undefined && !target.setTool(baseline.tool)) {
        console.warn(`WeaselDraw: the recording began under the tool "${baseline.tool}", which this build lacks; it plays under the tool now active`);
      }
    });
  };
  return {
    snapshot,
    restore: (baseline) => {
      requireView(baseline.view);
      const before = snapshot();
      apply(baseline);
      return afterPlay() === 'keep' ? undefined : () => apply(before);
    },
  };
}
