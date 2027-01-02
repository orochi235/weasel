import { createTarget, stateOf, type RowTable, type Target, type TargetOwner, type TargetState } from './target';

/** A target table's rows: which indexes are in use, each row's target, and who moves them. */

/** Row `row` of a table of `n`-number rows as a target. `committed` answers the table's
 *  committed values now, and throws once the row is no longer this target's. */
function rowTarget(
  n: number, row: number, rows: RowTable, committed: () => Float64Array,
  commit: (row: number, value: ArrayLike<number>) => void,
): Target<number[]> {
  const target = createTarget<number[]>({
    get: () => {
      const from = committed();
      // Array.from over a typed array's view measured several times this loop.
      const value = new Array<number>(n);
      for (let k = 0; k < n; k++) value[k] = from[row * n + k]!;
      return value;
    },
    set: (value) => {
      committed();
      commit(row, value);
    },
  });
  const state = stateOf(target);
  state.row = { table: rows, index: row };
  state.write = (out, at) => {
    const from = committed();
    for (let k = 0; k < n; k++) out[at + k] = from[row * n + k]!;
  };
  return target;
}

/** Which of a table's row indexes are in use, and which a new row takes: a removed one first. */
export function createRowIndex() {
  /** One past the highest row ever used. */
  let high = 0;
  let size = 0;
  const free: number[] = [];
  /** Whether each row below `high` is in use: added and not removed since. */
  const taken: boolean[] = [];
  /** Rows being removed: still taken, closed to `check`, and left out of `rows`. */
  const closing = new Set<number>();
  return {
    get size() { return size; },
    take(): number {
      const row = free.pop() ?? high++;
      taken[row] = true;
      size += 1;
      return row;
    },
    give(row: number): void {
      closing.delete(row);
      taken[row] = false;
      free.push(row);
      size -= 1;
    },
    /** Marks `row` as being removed, until `give`. */
    close(row: number): void { closing.add(row); },
    closing: (row: number): boolean => closing.has(row),
    /** Throws for a row not in use, or one being removed; `what` names the call. */
    check(row: number, what: string): void {
      if (taken[row] !== true) throw new Error(`target table: ${what} row ${row}, which is not in use`);
      if (closing.has(row)) throw new Error(`target table: ${what} row ${row}, which is being removed`);
    },
    rows: (): number[] => taken.flatMap((t, r) => (t && !closing.has(r) ? [r] : [])),
  };
}

/** Each row's target, made the first time it is asked for, and the state behind it. */
export function createRowTargets(n: number, rows: RowTable, committed: () => Float64Array, commit: (row: number, value: ArrayLike<number>) => void) {
  const targets: (Target<number[]> | undefined)[] = [];
  const states: (TargetState<number[]> | undefined)[] = [];
  /** How many times each row has been removed: what tells a row's target from its last one's. */
  const removals: number[] = [];
  return {
    states,
    held: (row: number): Target<number[]> | undefined => targets[row],
    target(row: number): Target<number[]> {
      const held = targets[row];
      if (held) return held;
      const made = removals[row] ?? 0;
      removals[row] = made;
      const mine = (): void => {
        if (removals[row] !== made) throw new Error(`target table: row ${row} was removed, and this is its old target`);
      };
      const target = rowTarget(n, row, rows, () => { mine(); return committed(); }, commit);
      targets[row] = target;
      states[row] = stateOf(target);
      return target;
    },
    /** Forgets `row`'s target: it throws from here, and the row's next one is another. */
    drop(row: number): void {
      targets[row] = undefined;
      removals[row] = (removals[row] ?? 0) + 1;
      states[row] = undefined;
    },
  };
}

/** Each animator moving a table's rows, and how many animations it has on them. `states` answers
 *  the state behind each row's target. */
export function createMovers(states: () => readonly ({ readonly owner: TargetOwner | null } | undefined)[]) {
  const movers = new Map<TargetOwner, number>();
  /** The animator whose rows the pass under way fills. */
  let filling: TargetOwner | null = null;
  const owns = (row: number): boolean => states()[row]?.owner === filling;
  const alone = (owner: TargetOwner): boolean => movers.size === 0 || (movers.size === 1 && movers.has(owner));
  return {
    count(owner: TargetOwner, by: 1 | -1): void {
      const n = (movers.get(owner) ?? 0) + by;
      if (n > 0) movers.set(owner, n);
      else movers.delete(owner);
    },
    /** Whether every row anyone moves, `owner` does: no row need be asked whose it is. */
    alone,
    owns: (owner: TargetOwner, row: number) => states()[row]?.owner === owner,
    /** Runs `pass` with what answers whether `owner` moves a row. Nothing keeps `owner` after. */
    asking(owner: TargetOwner, pass: (owns: (row: number) => boolean) => void): void {
      if (alone(owner)) { pass(everyRow); return; }
      filling = owner;
      try {
        pass(owns);
      } finally {
        filling = null;
      }
    },
  };
}

const everyRow = (): boolean => true;

/** Drops each of `marks` on a row `owner` moves or nobody does; another animator's waits for its frame. */
export function settleMarks(marks: Set<number>, states: readonly ({ readonly owner: TargetOwner | null } | undefined)[], owner: TargetOwner): void {
  for (const row of marks) {
    const by = states[row]?.owner ?? null;
    if (by === null || by === owner) marks.delete(row);
  }
}
