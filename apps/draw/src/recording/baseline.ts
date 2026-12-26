import type { View } from '@weasel-js/core';
import type { RecordedGuide, RecordedMode, RecordedTransformMemory, RecordingBaseline, RecordingHost } from '@weasel-js/replay';
import { DRAW_LOAD_OPTIONS, reviveSnapshot } from '../persistence';
import { pagedDrawing } from '../sceneLoading';
import { documentReplacements } from '../svgOpenOrder';
import type { ToolOptionsByOwner } from '../toolOptions';
import { applyState, putBackState, recordState, REPLAY_PARTS, withOwnParts, type ReplayState } from './replayState';

/** The parts of the editor a recording's baseline covers, and what a replay sets aside while it runs. */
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
  /** Every tool option owner's values now. */
  toolOptions(): ToolOptionsByOwner;
  /** Read and write `values` in place of the user's own until the returned release runs. */
  holdToolOptions(values: ToolOptionsByOwner): () => void;
  /** The open editing mode and the node it is on; `normal` outside every other. */
  mode(): RecordedMode;
  /** Leave the open mode, committing what it kept, as New and Open do before they replace the document. */
  leaveMode(): void;
  /** Enter `mode` from normal; false, staying in normal, for a mode this build lacks, one entered only from within
   *  the editor, or one whose node the scene lacks. */
  enterMode(mode: RecordedMode): boolean;
  /** Whether the open mode holds edits its discard would take back, or a journal is open. A load refuses a journal,
   *  and leaving the mode for one would end its history session, so Discard could no longer take those edits back. */
  modeHoldsEdits(): boolean;
  /** The undo stack, paired with the scene as it is now, its session-only steps (a guide's) kept. */
  pairHistory(): unknown;
  /** Put back a stack {@link pairHistory} took, onto the scene it was taken beside, and say so where it cannot be:
   *  any other scene, such as a recording's migrated on load, keeps an empty one. `of` says whose stack it is. */
  restoreHistory(paired: unknown, of: HistorySource): void;
  /** Hold the drawing's autosave, writing any save pending first. Returns the release, which schedules a save. */
  holdSave(): () => void;
  /** The tool leaving the open mode makes active again, null for none; undefined where leaving leaves the tool as it
   *  is, in normal mode among others. */
  returnTool(): string | null | undefined;
  /** The entered group picks and inserts are scoped to, or null for none. */
  enteredGroup(): string | null;
  /** Leave every entered group, then enter `id` where the scene has it as a group. */
  enterGroup(id: string | null): void;
  /** What Transform Again would repeat, as core's `readTransformMemory` reads it, or null for nothing. */
  transformMemory(): RecordedTransformMemory | null;
  /** Make `memory` what Transform Again repeats, or forget it for null. */
  setTransformMemory(memory: RecordedTransformMemory | null): void;
  /** The anchors selected in the path the path-edit mode is on, as flat indices. */
  anchors(): readonly number[];
  selectAnchors(indices: readonly number[]): void;
  /** The symmetry group drawing goes into, or null while symmetry is off. */
  symmetry(): string | null;
  /** Draw into the symmetry group `id`, or turn symmetry off for null or a group the scene lacks. */
  holdSymmetry(id: string | null): void;
  /** The preferences that change what a gesture or a key does, by path. */
  prefs(): Readonly<Record<string, unknown>>;
  /** Read `values` in place of the user's preferences, and keep every preference write in memory, until the returned
   *  release runs. */
  holdPrefs(values: Readonly<Record<string, unknown>>): () => void;
  /** The guide lines snapping reads, which live outside the scene. */
  guides(): readonly RecordedGuide[];
  setGuides(guides: readonly RecordedGuide[]): void;
}

/** Whose undo stack a load puts back: a recording's, or the editor's from before Play. */
export type HistorySource = 'recording' | 'before Play';

/** `scene()` as a replay loads it, where a load that goes through replaces the document, and a pending Import's
 *  claim on it lapses. The count moves after the load, so one that refuses leaves the claim standing. */
export function countingReplacements(scene: () => RecordingTarget['scene']): RecordingTarget['scene'] {
  return {
    toJSON: () => scene().toJSON(),
    loadState: (json, opts) => {
      scene().loadState(json, opts);
      documentReplacements(scene()).advance();
    },
  };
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

/** The parts of `baseline` a replay applies, its scene decoded as `scene` and its view checked. */
function recordedState(baseline: RecordingBaseline<View>, scene: unknown, view: View): ReplayState {
  const out: Record<string, unknown> = {};
  for (const p of REPLAY_PARTS) {
    const value = (baseline as unknown as Record<string, unknown>)[p.key];
    if (p.inFile && value !== undefined) out[p.key] = value;
  }
  return { ...out, scene, view } as ReplayState;
}

/** The parts of `before` that leaving the mode moves: what a load that refused enters again. */
const modeParts = ({ returnTool, mode, anchors, tool }: ReplayState): ReplayState => ({
  ...(returnTool === undefined ? {} : { returnTool }), ...(mode === undefined ? {} : { mode }),
  ...(anchors === undefined ? {} : { anchors }), ...(tool === undefined ? {} : { tool }),
}) as ReplayState;

/** The baseline half of a {@link RecordingHost}, over every part of the editor {@link REPLAY_PARTS} names: the scene,
 *  the camera, the mode and the tool it returns to, the active tool, the selection, the entered group, what Transform Again repeats, the path's
 *  selected anchors, the symmetry group, the guides, and, held over the user's own while a replay runs, the tool
 *  options and the preferences that change what input does. The drawing's autosave is held meanwhile. A part a
 *  recording lacks that stands for the host's own is the user's as it was before Play. Its restore hands back what
 *  puts every part back as it was before Play, the undo stack included, unless `afterPlay` says `'keep'`; either way
 *  it releases what it held and lets the autosave go. A baseline that fails to load is put back at once. */
export function baselineOf(
  target: RecordingTarget,
  afterPlay: () => AfterPlay = () => 'restore',
): Pick<RecordingHost<View>, 'snapshot' | 'restore'> {
  return {
    snapshot: () => recordState(target),
    restore: (baseline) => {
      const view = requireView(baseline.view);
      if (target.modeHoldsEdits()) throw new Error('Finish or leave the open mode before playing a recording.');
      // Decoded before anything is set aside, so a baseline that cannot be read changes nothing.
      const scene = pagedDrawing(reviveSnapshot(baseline.scene));
      // The scene as it is, not through a file's migrations, so the undo stack paired with it lands on it again.
      const before = putBackState(target);
      const keep = afterPlay() === 'keep';
      const releaseSave = target.holdSave();
      let release = () => {};
      const putBack = (): void => {
        try {
          release();
          applyState(target, before, { hold: false });
        } finally {
          releaseSave();
        }
      };
      const progress = { loaded: false };
      try {
        const { state, own } = withOwnParts(recordedState(baseline, scene, view), before);
        release = applyState(target, state, { hold: true, own, progress });
      } catch (err) {
        // A load that never went through left the document as it was: reloading it would count as a replacement
        // and rebuild its undo stack, so only what leaving the mode moved is put back.
        try {
          if (progress.loaded) putBack();
          else applyState(target, modeParts(before), { hold: false });
        } finally {
          if (!progress.loaded) releaseSave();
        }
        throw err;
      }
      if (!keep) return putBack;
      return () => {
        try {
          release();
        } finally {
          releaseSave();
        }
      };
    },
  };
}
