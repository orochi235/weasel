import { setBeside } from './offsets';
import { clearOffset } from './offsetMath';
import type { HoldStore } from './holdStore';
import { checkOpenTarget, readTarget, type RowTable, type TargetOwner, type TargetState } from '../target';

/** The targets one animator is moving. */
export interface TargetBook {
  /** What this animator puts in `TargetState.owner` on the targets it moves. */
  readonly token: TargetOwner;
  /** Whether another animator is moving `s`, on the main thread or the compositor. */
  elsewhere(s: TargetState): boolean;
  /** Throws where another animator is moving `s`, or where it is a removed table row. */
  check(s: TargetState): void;
  /** Counts one more animation on `s`. Throws where another animator is moving it. */
  attach(s: TargetState): void;
  /** Counts one fewer. */
  detach(s: TargetState): void;
  /** Called once the frame's voices are read: what `adjust` held is in that reading now. */
  settle(): void;
  /** Clears the last readings of departed slots as the codec sweeps them. */
  releaseDeparted(): void;
  /** Counts `by` more holds folded in `store`, which each frame asks while it has any. */
  holding(store: HoldStore, by: 1 | -1): void;
  /** Hands each moving target, and each that came to rest since the last call, to its `show`. */
  show(): void;
  /** Shows `s` now, where an animation just started on it or was redirected. */
  showNow(s: TargetState): void;
  /** Whether a target came to rest since the last `show`. */
  readonly resting: boolean;
}

const committedOf = (s: TargetState): unknown => s.get();

/** Tracks the targets whose offsets changed since the codec's last reading. */
function targetAdjustments(owner: Omit<TargetOwner, 'adjusted'>) {
  const adjusted = new Set<TargetState>();
  const token: TargetOwner = { ...owner, adjusted: (s) => { adjusted.add(s); } };
  const release = (s: TargetState, swept: boolean): void => {
    if (s.slot?.refs === 0) {
      s.slot = null;
      if (swept) clearOffset(s.axes, s.adjust);
    }
    for (const b of s.behind) {
      if (b.slot?.refs !== 0) continue;
      b.slot = null;
      b.adjust = null;
    }
  };
  return {
    token,
    remove: (s: TargetState) => adjusted.delete(s),
    settle() {
      for (const s of adjusted) {
        if (!s.stale || s.owner !== token) continue;
        release(s, false);
        clearOffset(s.axes, s.adjust);
        for (const b of s.behind) b.adjust = null;
        s.stale = false;
      }
      adjusted.clear();
    },
    releaseDeparted() {
      for (const s of adjusted) release(s, true);
    },
  };
}

function publishTargets(
  publishes: Map<() => void, TargetState[]>, stop: (s: TargetState, what: string, error: unknown) => void,
): void {
  const due = [...publishes];
  publishes.clear();
  for (const [, targets] of due) {
    try { targets[0]!.publish!(); } catch (error) {
      for (const s of targets) stop(s, 'publish', error);
    }
  }
}

function targetPresentation(owner: Omit<TargetOwner, 'adjusted'>, rested: Set<TargetState>) {
  /** Each `publish` due, and the targets shown since that use it. */
  const publishes = new Map<() => void, TargetState[]>();
  /** Stops what moves `s`, whose `show` or `publish` threw. Thrown out of a frame, either would
   *  stop the frame loop, and every animation with it. */
  const stop = (s: TargetState, what: string, error: unknown): void => {
    console.error(`useAnimator: a target's ${what} threw; stopping what moves it`, error);
    try { owner.stop(s); } catch (again) { console.error('useAnimator: stopping what moves it threw', again); }
    rested.delete(s);
  };
  /** Reads `s` by `read` and shows it; a getter that throws stops what moves `s` as a `show` does. */
  const shown = (s: TargetState, read: (s: TargetState) => unknown): void => {
    let value: unknown;
    try {
      value = read(s);
    } catch (error) {
      stop(s, 'value', error);
      return;
    }
    try {
      s.show!(value);
    } catch (error) {
      stop(s, 'show', error);
      return;
    }
    if (!s.publishKey) return;
    const by = publishes.get(s.publishKey);
    if (by) by.push(s);
    else publishes.set(s.publishKey, [s]);
  };
  return { shown, publish: () => publishTargets(publishes, stop) };
}

export function createTargetBook(owner: Omit<TargetOwner, 'adjusted'>): TargetBook {
  const adjustments = targetAdjustments(owner);
  const { token } = adjustments;
  /** The moving targets with a `show`: the ones a frame has to call. */
  const showing = new Set<TargetState>();
  const rested = new Set<TargetState>();
  const presentation = targetPresentation(owner, rested);
  let pending: Set<TargetState> | null = null;
  /** Each table with a row moving, and how many of its rows are. */
  const tables = new Map<RowTable, number>();
  /** Each store holds are folded in, and how many. */
  const stores = new Map<HoldStore, number>();
  const elsewhere = (s: TargetState): boolean => {
    const by = s.owner ?? s.handoff?.owner;
    return by != null && by !== token;
  };
  const check = (s: TargetState): void => {
    checkOpenTarget(s);
    if (elsewhere(s)) throw new Error('animator: this target is being moved by another animator');
  };
  return {
    token,
    elsewhere,
    check,
    attach(s) {
      check(s);
      s.owner = token;
      s.live += 1;
      if (s.show) showing.add(s);
      rested.delete(s);
      if (s.row) {
        tables.set(s.row.table, (tables.get(s.row.table) ?? 0) + 1);
        s.row.table.moving(token, 1);
        s.row.table.mark(s.row.index);
      }
    },
    detach(s) {
      s.live -= 1;
      if (s.row) {
        tables.set(s.row.table, tables.get(s.row.table)! - 1);
        s.row.table.moving(token, -1);
        s.row.table.mark(s.row.index);
      }
      if (s.live > 0) return;
      s.owner = null;
      s.slot = null;
      if (s.beside) setBeside(s, null);
      for (const b of s.behind) b.move?.leave();
      s.behind.length = 0;
      s.dimmed = false;
      clearOffset(s.axes, s.adjust);
      s.stale = false;
      adjustments.remove(s);
      pending?.delete(s);
      if (s.show && showing.delete(s)) rested.add(s);
    },
    settle() {
      adjustments.settle();
      for (const store of stores.keys()) store.frame(token);
      for (const t of tables.keys()) t.settle(token);
    },
    releaseDeparted: adjustments.releaseDeparted,
    holding(store, by) {
      const count = (stores.get(store) ?? 0) + by;
      if (count > 0) stores.set(store, count);
      else stores.delete(store);
    },
    show() {
      if (pending) return;
      pending = new Set(showing);
      try {
        for (const s of pending) presentation.shown(s, readTarget);
        for (const s of [...rested]) {
          if (rested.delete(s) && !s.closed && !elsewhere(s)) presentation.shown(s, committedOf);
        }
        for (const t of [...tables.keys()]) {
          try { t.fill(token); } catch (error) {
            console.error('useAnimator: a target table show threw; stopping its rows', error);
            t.stopRows(token);
          }
          // Read after the fill: a table's `show` may start a row moving.
          if (tables.get(t) === 0) tables.delete(t);
        }
      } finally {
        pending = null;
        presentation.publish();
      }
    },
    showNow(s) {
      if (!s.show) return;
      pending?.delete(s);
      // One come to rest since the last frame shows its committed value, as that frame would have.
      presentation.shown(s, rested.delete(s) ? committedOf : readTarget);
      if (!pending) presentation.publish();
    },
    get resting() { return rested.size > 0; },
  };
}
