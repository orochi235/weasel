import { stateOf, type TargetState } from '../target';
import { rowTableOf } from '../targetTable';
import type { HoldRowsOptions, RowsHoldHandle } from '../types';
import type { AnimationContext, AnimationSeed } from './context';
import type { HoldLayer } from './holdStore';
import { coverOf, enterHold, leaveHold } from './holds';
import { each } from './table';

/** Holds rows of a table in a layer of the table's holds whose values and weights the caller
 *  writes: one row on the animator's table for all of them. */
export function startHoldRows(ctx: AnimationContext, o: HoldRowsOptions): RowsHoldHandle {
  const { table } = o;
  const rows = rowTableOf(table);
  const n = table.axes;
  const store = rows.holds();
  // Every row's target first, so a row not in the table or another animator's refuses the call before it interrupts.
  const targets = new Map<number, TargetState>();
  for (const row of o.rows ? Array.from(o.rows) : rows.rows()) {
    if (targets.has(row)) continue;
    const s = stateOf(table.target(row)) as TargetState;
    ctx.targets.check(s);
    targets.set(row, s);
  }
  const first = targets.values().next().value;
  const covers = first ? coverOf(o.axes, first.axes) : null;
  const id = ctx.nextId();
  const seed = {
    id, kind: 'hold', cancelKey: o.cancelKey, label: o.label, keepExisting: o.interrupt === false,
    idle: true, due: Infinity,
  } as AnimationSeed;
  if (o.cancelKey != null && o.interrupt !== false) ctx.interrupt(o.cancelKey, seed);

  let layer!: HoldLayer;
  /** The rows it holds, each with what lets it go. */
  const held = new Map<number, { s: TargetState; part: () => void }>();
  const weight = o.weight ?? 1;
  const letGo = (row: number, commit: boolean): void => {
    const h = held.get(row);
    if (!h) return;
    held.delete(row);
    h.s.parts.delete(h.part);
    try {
      leaveHold(ctx, h.s, layer, covers, commit);
    } finally {
      // A hold left on the row folds again without this one's share.
      if (store.count[row]! > 0) store.refold(row);
      // Read apart once, as the pass no longer shows it.
      rows.mark(row);
    }
  };
  const touch = (): void => {
    for (const row of held.keys()) store.refold(row);
    rows.refill(ctx.targets.token);
    ctx.wake();
  };
  const leave = (commit: boolean): void => {
    try {
      each([...held.keys()], (row) => letGo(row, commit));
    } finally {
      store.drop(layer);
      rows.refill(ctx.targets.token);
      ctx.wake();
    }
  };
  try {
    for (const [row, s] of targets) {
      enterHold(ctx, s, (st) => (layer ??= st.layer()), { covers, fixed: true });
      layer.values.set(table.committed.subarray(row * n, (row + 1) * n), row * n);
      layer.weights[row] = weight;
      const part = (): void => {
        try {
          letGo(row, true);
        } finally {
          // The last row gone, nothing is left to release.
          if (held.size === 0 && ctx.has(id)) try { leave(true); } finally { ctx.finish(id); }
        }
      };
      s.parts.add(part);
      held.set(row, { s, part });
    }
    layer ??= store.layer();
    touch();
  } catch (error) {
    // A row another animator moves: the rows taken before it are let go as they were found.
    if (layer) leave(false);
    throw error;
  }
  seed.onCancel = (commit = true) => leave(commit);
  seed.tick = () => {
    if (!ctx.tripwire()) return false;
    leave(true);
    return true;
  };
  const base = ctx.register(seed);
  return {
    ...base,
    get values() { return layer.values; },
    get weights() { return layer.weights; },
    touch,
    release(r) {
      if (!ctx.has(id)) return;
      try { leave(r?.commit !== false); } finally { ctx.finish(id); }
    },
  };
}
