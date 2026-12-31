import { encodeSnapshot } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { RecordedGuide, RecordedMode, RecordedTransformMemory, RecordingBaseline } from '@weasel-js/replay';
import { flushSync } from 'react-dom';
import { DRAW_LOAD_OPTIONS } from '../persistence';
import type { ToolOptionsByOwner } from '../toolOptions';
import type { HistorySource, RecordingTarget } from './baseline';

/** The live editor state a replay depends on: what a recording's baseline carries, the scene already decoded, and
 *  what the put-back restores. */
export interface ReplayState {
  scene: unknown;
  view: View;
  /** The undo stack paired with `scene`, session-only steps such as a guide's included. */
  history?: unknown;
  /** The preferences that change what a gesture or a key does, by path. */
  prefs?: Readonly<Record<string, unknown>>;
  guides?: readonly RecordedGuide[];
  enteredGroup?: string | null;
  /** What Transform Again repeats, null for nothing. */
  transformAgain?: RecordedTransformMemory | null;
  symmetry?: string | null;
  /** The tool leaving `mode` makes active. */
  returnTool?: string | null;
  mode?: RecordedMode;
  anchors?: readonly number[];
  toolOptions?: ToolOptionsByOwner;
  tool?: string | null;
  selection?: readonly string[];
}

type Key = keyof ReplayState;

/** How a part is applied over the others: in load order, each stage committed before the next. */
type Stage = 'load' | 'over the scene' | 'before the mode' | 'mode' | 'in the mode' | 'view' | 'last';
const STAGES: readonly Stage[] = ['load', 'over the scene', 'before the mode', 'mode', 'in the mode', 'view', 'last'];

/** What applying a state knows besides the state: which parts are the user's own, filled in where the recording has
 *  none, and so put back without a warning when they cannot be; and whether the state is a recording's or the
 *  editor's from before Play. */
interface ApplyCtx {
  own: ReadonlySet<Key>;
  of: HistorySource;
}

/**
 * One part of the replay state.
 *
 * - `held`: the recording's value stands in for the user's own until the replay ends, as tool options and
 *   preferences do, so the put-back releases it rather than capturing and restoring it.
 * - `kept`: an absent value in a recording means the host's own, which leaving the mode for the load would lose, so
 *   the value captured before Play is applied in its place.
 * - `inFile`: whether a recording carries it.
 */
interface Part<K extends Key> {
  key: K;
  stage: Stage;
  held?: boolean;
  kept?: boolean;
  inFile?: boolean;
  capture(target: RecordingTarget): ReplayState[K] | undefined;
  /** Put `value` in place. A held part returns what releases it. */
  apply(target: RecordingTarget, value: NonNullable<ReplayState[K]> | (ReplayState[K] & null), ctx: ApplyCtx): void | (() => void);
}

const part = <K extends Key>(p: Part<K>): Part<K> => p;

/**
 * Every part of the editor a replay depends on, in one table: a snapshot records each part the file carries, the
 * put-back captures each part that is not held, and a load applies them all in stage order. A part cannot be recorded
 * without also being put back or released.
 */
export const REPLAY_PARTS: readonly Part<Key>[] = [
  part({
    key: 'scene', stage: 'load', inFile: true,
    capture: (t) => t.scene.toJSON(),
    apply: (t, scene) => t.scene.loadState(scene as never, DRAW_LOAD_OPTIONS),
  }),
  // Before the history: a restored guide op closes over the guide store, and undoing it reads what the store holds.
  part({
    key: 'guides', stage: 'load', kept: true, inFile: true,
    capture: (t) => t.guides(),
    apply: (t, guides) => t.setGuides(guides),
  }),
  // A recorded Undo reaches edits made before Record, guide steps included.
  part({
    key: 'history', stage: 'load', inFile: true,
    capture: (t) => t.pairHistory(),
    apply: (t, history, { of }) => t.restoreHistory(history, of),
  }),
  // Held before the mode is entered, since `modes.undo` is read on entry, and before the symmetry group is held,
  // since the session writes the axis preference onto it.
  part({
    key: 'prefs', stage: 'over the scene', held: true, inFile: true,
    capture: (t) => t.prefs(),
    apply: (t, prefs) => t.holdPrefs(prefs),
  }),
  part({
    key: 'enteredGroup', stage: 'over the scene', kept: true, inFile: true,
    capture: (t) => t.enteredGroup(),
    apply: (t, id) => t.enterGroup(id),
  }),
  // Kept apart from the scene, so a load leaves it as it was: a recorded repeat repeats what it did when recorded.
  part({
    key: 'transformAgain', stage: 'over the scene', kept: true, inFile: true,
    capture: (t) => t.transformMemory(),
    apply: (t, memory) => t.setTransformMemory(memory),
  }),
  // After the load: the session turns itself off when its group leaves the scene.
  part({
    key: 'symmetry', stage: 'over the scene', kept: true, inFile: true,
    capture: (t) => t.symmetry(),
    apply: (t, id) => t.holdSymmetry(id),
  }),
  // Active as the mode is entered, so the mode remembers it as the tool its leaving goes back to.
  part({
    key: 'returnTool', stage: 'before the mode', kept: true, inFile: true,
    capture: (t) => t.returnTool(),
    apply: (t, id) => { t.setTool(id); },
  }),
  part({
    key: 'mode', stage: 'mode', kept: true, inFile: true,
    capture: (t) => t.mode(),
    apply: (t, mode, { own }) => {
      if (mode.id === 'normal') return;
      if (!t.enterMode(mode) && !own.has('mode')) {
        console.warn(`WeaselDraw: the recording began in the mode "${mode.id}", which cannot be entered here; it plays in normal mode`);
      }
    },
  }),
  // After the mode: the path-edit host clears its anchors when another path opens.
  part({
    key: 'anchors', stage: 'in the mode', kept: true, inFile: true,
    capture: (t) => t.anchors(),
    apply: (t, anchors) => t.selectAnchors(anchors),
  }),
  // The tool options and the tool change the options strip, whose height moves the view: committed before it.
  part({
    key: 'toolOptions', stage: 'in the mode', held: true, inFile: true,
    capture: (t) => t.toolOptions(),
    apply: (t, options) => t.holdToolOptions(options),
  }),
  // After the mode: entering one activates its default tool.
  part({
    key: 'tool', stage: 'in the mode', kept: true, inFile: true,
    capture: (t) => t.tool(),
    apply: (t, id, { own }) => {
      if (!t.setTool(id) && !own.has('tool')) {
        console.warn(`WeaselDraw: the recording began under the tool "${id}", which this build lacks; it plays under the tool now active`);
      }
    },
  }),
  // Committed on its own: replay's first press hit-tests against the camera as soon as the load returns.
  part({
    key: 'view', stage: 'view', inFile: true,
    capture: (t) => t.view(),
    apply: (t, view) => t.setView(view),
  }),
  // Over the loaded scene. Absent from a recording, it is whatever of the current selection survives the load.
  part({
    key: 'selection', stage: 'last', inFile: true,
    capture: (t) => [...t.selection()],
    apply: (t, ids) => t.select(ids),
  }),
];

/** The parts a recording's baseline carries, read now. */
export function recordState(target: RecordingTarget): RecordingBaseline<View> {
  const out: Record<string, unknown> = { version: 2 };
  for (const p of REPLAY_PARTS) {
    if (!p.inFile) continue;
    const value = p.capture(target);
    if (value !== undefined) out[p.key] = value;
  }
  // Encoded, so typed-array path data survives the recording's own JSON.
  out.scene = encodeSnapshot(out.scene);
  return out as unknown as RecordingBaseline<View>;
}

/** The parts the put-back restores, read now: every part that is not held. */
export function putBackState(target: RecordingTarget): ReplayState {
  const out: Record<string, unknown> = {};
  for (const p of REPLAY_PARTS) {
    if (p.held) continue;
    const value = p.capture(target);
    if (value !== undefined) out[p.key] = value;
  }
  return out as unknown as ReplayState;
}

/** `recorded` with each part it lacks that stands for the host's own taken from `before`, and which those are. */
export function withOwnParts(recorded: ReplayState, before: ReplayState): { state: ReplayState; own: ReadonlySet<Key> } {
  const state: Record<string, unknown> = { ...recorded };
  const own = new Set<Key>();
  for (const p of REPLAY_PARTS) {
    if (!p.kept || recorded[p.key] !== undefined || before[p.key] === undefined) continue;
    state[p.key] = before[p.key];
    own.add(p.key);
  }
  return { state: state as unknown as ReplayState, own };
}

/**
 * Load `state` into `target`: leave the open mode, then apply each part `state` has, stage by stage, each stage
 * committed before the next. `hold` says whether held parts are applied; returns what releases them. `progress.loaded`
 * turns true once the scene has loaded. A throw releases what was held.
 */
export function applyState(
  target: RecordingTarget, state: ReplayState, opts: { hold: boolean; own?: ReadonlySet<Key>; progress?: { loaded: boolean } },
): () => void {
  const ctx: ApplyCtx = { own: opts.own ?? new Set(), of: opts.hold ? 'recording' : 'before Play' };
  const releases: (() => void)[] = [];
  const release = () => { for (const r of releases.splice(0).reverse()) r(); };
  // Committed now: leaving a mode moves the active tool, which the tool set below must come after; and a mode's
  // journal would refuse the load.
  flushSync(() => target.leaveMode());
  try {
    for (const stage of STAGES) {
      const run = () => {
        for (const p of REPLAY_PARTS) {
          if (p.stage !== stage || (p.held && !opts.hold)) continue;
          const value = state[p.key];
          if (value === undefined) continue;
          const back = p.apply(target, value as never, ctx);
          if (typeof back === 'function') releases.push(back);
          if (p.key === 'scene' && opts.progress) opts.progress.loaded = true;
        }
      };
      if (stage === 'load' || stage === 'last') run();
      else flushSync(run);
    }
  } catch (err) {
    release();
    throw err;
  }
  return release;
}
