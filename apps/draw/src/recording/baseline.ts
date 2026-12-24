import { encodeSnapshot, type View } from '@weasel-js/core';
import type { RecordingBaseline, RecordingHost } from '@weasel-js/replay';
import { flushSync } from 'react-dom';
import { DRAW_LOAD_OPTIONS, reviveSnapshot } from '../persistence';
import { pagedDrawing } from '../sceneLoading';
import type { ToolOptionsByOwner } from '../toolOptions';

/** The parts of the editor a recording's baseline covers. */
export interface RecordingTarget {
  scene: { toJSON(): unknown; loadState(json: never, opts?: typeof DRAW_LOAD_OPTIONS): void };
  view(): View;
  setView(view: View): void;
  /** The active tool's id, or null for none. */
  tool(): string | null;
  /** Make `id` the active tool, or none for `null`; false, changing nothing, for a tool this build lacks. */
  setTool(id: string | null): boolean;
  /** The selected ids, which the scene's own snapshot leaves out. */
  selection(): readonly string[];
  select(ids: readonly string[]): void;
  /** Leave the open mode, committing what it kept, as New and Open do before they replace the document. */
  leaveMode(): void;
  /** Every tool option owner's values now. */
  toolOptions(): ToolOptionsByOwner;
  /** Read and write `values` in place of the user's own until the returned release runs. */
  holdToolOptions(values: ToolOptionsByOwner): () => void;
}

const finite = (v: unknown): boolean => Number.isFinite(v);

/** `view` as a camera draw can show, or an error saying it is not one: a finite `x`, `y`, and `scale`. */
function requireView(view: unknown): View {
  const v = view as Partial<View> | null;
  if (typeof v === 'object' && v !== null && finite(v.x) && finite(v.y)
    && typeof v.scale === 'object' && v.scale !== null && finite(v.scale.x) && finite(v.scale.y)) return v as View;
  throw new Error("The recording's view is not one draw can show: it needs a finite x, y, and scale.");
}

/** What a replay leaves open when it ends: the drawing as it was before Play, or the replay's own. */
export type AfterPlay = 'restore' | 'keep';

/**
 * Put `baseline` on `target`: leave the open mode, load the scene, then commit what changes the options strip (the
 * held tool options, the tool) before the camera in a commit of its own, since the strip's height moves the view and
 * the recorded view was taken with the recorded strip showing. The selection goes last, over the loaded scene.
 * `hold` says whether the baseline's tool options are held; returns what drops them.
 */
function applyBaseline(target: RecordingTarget, baseline: RecordingBaseline<View>, hold: boolean): () => void {
  const view = requireView(baseline.view);
  // Committed now: leaving a mode moves the active tool, which the tool set below must come after.
  flushSync(() => target.leaveMode());
  target.scene.loadState(pagedDrawing(reviveSnapshot(baseline.scene)) as never, DRAW_LOAD_OPTIONS);
  let release = () => {};
  flushSync(() => {
    if (hold && baseline.toolOptions !== undefined) release = target.holdToolOptions(baseline.toolOptions);
    if (baseline.tool !== undefined && !target.setTool(baseline.tool)) {
      console.warn(`WeaselDraw: the recording began under the tool "${baseline.tool}", which this build lacks; it plays under the tool now active`);
    }
  });
  // Committed now: replay's first press hit-tests against the camera as soon as this returns.
  flushSync(() => target.setView(view));
  if (baseline.selection !== undefined) target.select(baseline.selection);
  return release;
}

/** The baseline half of a {@link RecordingHost}: the scene, the camera, the active tool, the selection, and the tool
 *  options. Its restore hands back what puts all of them back as they were before Play, unless `afterPlay` says
 *  `'keep'`, when it only drops the recording's tool options, so the user's own come back either way. */
export function baselineOf(
  target: RecordingTarget,
  afterPlay: () => AfterPlay = () => 'restore',
): Pick<RecordingHost<View>, 'snapshot' | 'restore'> {
  const snapshot = (): RecordingBaseline<View> => ({
    version: 2,
    // Encoded, so typed-array path data survives the recording's own JSON.
    scene: encodeSnapshot(target.scene.toJSON()),
    view: target.view(),
    tool: target.tool(),
    selection: [...target.selection()],
    toolOptions: target.toolOptions(),
  });
  return {
    snapshot,
    restore: (baseline) => {
      requireView(baseline.view);
      // Out of the open mode first, so what the mode kept is in the drawing put back, and the tool is the one it gave back.
      flushSync(() => target.leaveMode());
      const before = snapshot();
      const release = applyBaseline(target, baseline, true);
      if (afterPlay() === 'keep') return release;
      return () => {
        release();
        applyBaseline(target, before, false);
      };
    },
  };
}
