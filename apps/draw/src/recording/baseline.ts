import { encodeSnapshot, type View } from '@weasel-js/core';
import type { RecordedMode, RecordingBaseline, RecordingHost } from '@weasel-js/replay';
import { flushSync } from 'react-dom';
import { DRAW_LOAD_OPTIONS, reviveSnapshot } from '../persistence';
import { pagedDrawing } from '../sceneLoading';

/** The parts of the editor a recording's baseline covers, and what a replay sets aside while it runs. */
export interface RecordingTarget {
  scene: { toJSON(): unknown; loadState(json: never, opts?: typeof DRAW_LOAD_OPTIONS): void };
  view(): View;
  setView(view: View): void;
  /** The active tool's id, or null for none. */
  tool(): string | null;
  /** Make `id` the active tool; false, changing nothing, for a tool this build lacks. */
  setTool(id: string): boolean;
  /** The open editing mode and the node it is on; `normal` outside every other. */
  mode(): RecordedMode;
  /** Leave the open mode, keeping its work. */
  leaveMode(): void;
  /** Enter `mode` from normal; false, staying in normal, for a mode this build lacks, one entered only from within
   *  the editor, or one whose node the scene lacks. */
  enterMode(mode: RecordedMode): boolean;
  /** Whether a mode's journal is open, which a scene load refuses. */
  journalOpen(): boolean;
  /** The undo stack, paired with the scene as it is now. */
  pairHistory(): unknown;
  /** Put back a stack {@link pairHistory} took, onto the scene it was taken beside; any other scene keeps its own. */
  restoreHistory(paired: unknown): void;
  /** Hold the drawing's autosave, writing any save pending first. Returns the release, which schedules a save. */
  holdSave(): () => void;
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

/** What a replay loads, the scene already decoded: a recording's baseline, or the editor as it was before Play. */
interface Loadable {
  scene: unknown;
  view: View;
  mode?: RecordedMode;
  tool?: string;
  /** The undo stack paired with `scene`, put back once it has loaded. */
  history?: unknown;
}

/** Load `state` into `target`: the open mode left, then the scene, its undo stack, its mode, camera, and tool. */
function apply(target: RecordingTarget, state: Loadable): void {
  const { mode } = state;
  // A mode's journal would refuse the load; a baseline naming no mode plays in the one open, as files before modes did.
  if (mode !== undefined) target.leaveMode();
  target.scene.loadState(state.scene as never, DRAW_LOAD_OPTIONS);
  if (state.history !== undefined) target.restoreHistory(state.history);
  // Committed now: replay's first press hit-tests against the camera as soon as this returns.
  flushSync(() => {
    // Before the tool: entering a mode activates its default tool.
    if (mode !== undefined && mode.id !== 'normal' && !target.enterMode(mode)) {
      console.warn(`WeaselDraw: the recording began in the mode "${mode.id}", which cannot be entered here; it plays in normal mode`);
    }
    target.setView(state.view);
    if (state.tool !== undefined && !target.setTool(state.tool)) {
      console.warn(`WeaselDraw: the recording began under the tool "${state.tool}", which this build lacks; it plays under the tool now active`);
    }
  });
}

/** The baseline half of a {@link RecordingHost}: the scene, the camera, the mode, and the active tool. While a
 *  replay runs, the drawing's autosave is held. Its restore hands back what puts the drawing, its undo stack, the
 *  camera, the mode, and the tool back as they were, unless `afterPlay` says `'keep'`; either way it lets the
 *  autosave go. A baseline that fails to load is put back at once. */
export function baselineOf(
  target: RecordingTarget,
  afterPlay: () => AfterPlay = () => 'restore',
): Pick<RecordingHost<View>, 'snapshot' | 'restore'> {
  const snapshot = (): RecordingBaseline<View> => ({
    version: 2,
    // Encoded, so typed-array path data survives the recording's own JSON.
    scene: encodeSnapshot(target.scene.toJSON()),
    view: target.view(),
    mode: target.mode(),
    ...toolOf(target),
  });
  return {
    snapshot,
    restore: (baseline) => {
      const view = requireView(baseline.view);
      if (target.journalOpen()) throw new Error('Finish or leave the open mode before playing a recording.');
      // The scene as it is, not through a file's migrations, so the undo stack paired with it lands on it again.
      const before: Loadable = {
        scene: target.scene.toJSON(), view: target.view(), mode: target.mode(), ...toolOf(target), history: target.pairHistory(),
      };
      const keep = afterPlay() === 'keep';
      const release = target.holdSave();
      const putBack = (): void => {
        try {
          apply(target, before);
        } finally {
          release();
        }
      };
      try {
        const { mode, tool } = baseline;
        apply(target, {
          scene: pagedDrawing(reviveSnapshot(baseline.scene)), view, ...(mode ? { mode } : {}), ...(tool === undefined ? {} : { tool }),
        });
      } catch (err) {
        putBack();
        throw err;
      }
      return keep ? release : putBack;
    },
  };
}
