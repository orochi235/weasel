/** A scene's history steps as the devtools hook keeps them: one plain record per step, in a rolling ring. */
import { touchedIdsOf, type History, type HistoryStep } from '@weasel-js/history';
import type { TraceRing } from '@weasel-js/routing';
import type { DevtoolsHistoryOp, DevtoolsHistoryRecord, DevtoolsHistorySlice } from './protocol';
import type { DevtoolsRoot } from './root';
import { serialize } from './serialize';

/** How much of one step a record keeps: a jump can walk the whole stack, a batch can hold any number of ops, and
 *  one op (a group's removal) can address any number of nodes. */
export const HISTORY_RECORD_LIMITS = { entries: 50, ops: 50, targets: 50 };

const SUMMARY = { depth: 4, items: 20, chars: 200 };

type StepEntry = HistoryStep['entries'][number];

/** The steps that apply ops, whose records list what they applied; the rest move the stacks and list the entries' own. */
const APPLYING: ReadonlySet<HistoryStep['kind']> = new Set(['push', 'coalesce', 'undo', 'redo', 'goto']);

function opOf(op: StepEntry['ops'][number]): DevtoolsHistoryOp {
  const targets = [...touchedIdsOf([op])];
  return {
    kind: op.name ?? '?',
    targets: targets.slice(0, HISTORY_RECORD_LIMITS.targets),
    targetCount: targets.length,
    summary: serialize(op.args, SUMMARY),
  };
}

function recordOf(step: HistoryStep, history: Pick<History, 'undoDepth' | 'redoDepth'>): DevtoolsHistoryRecord {
  const index = history.undoDepth();
  const opsOf = APPLYING.has(step.kind) ? (e: StepEntry) => e.applied : (e: StepEntry) => e.ops;
  const { applied } = step;
  return {
    ts: Date.now(),
    step: step.kind,
    entries: step.entries.slice(0, HISTORY_RECORD_LIMITS.entries).map((e) => ({
      id: String(e.id),
      label: e.label,
      opCount: opsOf(e).length,
      ops: opsOf(e).slice(0, HISTORY_RECORD_LIMITS.ops).map(opOf),
    })),
    entryCount: step.entries.length,
    ...(applied ? { applied: { opCount: applied.length, ops: applied.slice(0, HISTORY_RECORD_LIMITS.ops).map(opOf) } } : {}),
    opCount: applied ? applied.length : step.entries.reduce((n, e) => n + opsOf(e).length, 0),
    position: { index, total: index + history.redoDepth() },
  };
}

/** Push a record of each step `history` takes into `ring`, while the ring is recording. Returns the stop. */
export function recordHistory(history: History, ring: TraceRing<DevtoolsHistoryRecord>): () => void {
  return history.observe((step) => {
    if (ring.recording()) ring.push(recordOf(step, history));
  });
}

export function historySlice(root: DevtoolsRoot, cursor: number, historyEntries: boolean | undefined): DevtoolsHistorySlice {
  const ring = root.source.history;
  const scene = root.source.scene();
  if (!ring || !scene) throw new Error('no history to read');
  // Read first: it moves `ring` onto the scene's own steps if the scene was swapped unannounced.
  const sceneCount = root.source.historyScene?.();
  const slice = ring.since(cursor);
  const index = scene.history.undoDepth();
  const redo = scene.history.redoDepth();
  const out: DevtoolsHistorySlice = {
    entries: slice.entries,
    cursor: slice.cursor,
    position: { index, total: index + redo, canUndo: index > 0, canRedo: redo > 0 },
  };
  if (sceneCount !== undefined) out.scene = sceneCount;
  if (historyEntries) out.historyEntries = scene.historyEntries().map((e) => ({ id: e.id, label: e.label }));
  return out;
}
