import { createHoldStore, type HoldStore } from './engine/holdStore';
import { createStamps, createTableMoves, type PassStamps, type TableMoves } from './tableMoves';
import type { LaneColumns } from './engine/lanes';
import { readTargetInto, type RowTable, type Target, type TargetOwner, type TargetState } from './target';
import { createMovers, createRowIndex, createRowTargets, settleMarks } from './tableRows';

/** The arrays a table can keep its rows' values on screen in. */
export type ShownArray = Float64Array | Float32Array;

/** What every {@link TargetTableOptions} takes, whichever array keeps `shown`. */
export interface TargetTableBase {
  /** How many numbers a row holds. */
  axes: number;
  /** Rows to make room for at first, a whole number. The table grows past it. Default 64. */
  capacity?: number;
  /** Called after `row` is committed: by `set`, by an animation starting on it, and by one
   *  canceled on it. */
  set?(row: number): void;
  /** Called once a frame, after the animator has filled `shown` for the rows it is moving. */
  show?(): void;
}

/** What {@link createTargetTable} takes: `shown`, the kind of array to keep `shown` in, may be
 *  left out only for the default `Float64Array`. Pass `Float32Array` for a painter that uploads
 *  it: the table then fills that each frame, and no copy is made. */
export type TargetTableOptions<S extends ShownArray = Float64Array> = TargetTableBase & (
  [S] extends [Float64Array]
    ? { shown?: new (length: number) => Float64Array }
    : { shown: new (length: number) => S }
);

/**
 * Many like values an animator can move, kept as rows of numbers in flat arrays: for thousands
 * of particles, dots, or vertex colors, where a `Target` apiece costs a read apiece. Each row
 * is a target (`target(row)`), so it tweens, springs, coasts, and holds like any other, and
 * every row's value on screen is in `shown` after each frame, with no call per row.
 */
export interface TargetTable<S extends ShownArray = Float64Array> {
  readonly axes: number;
  /** How many rows are in use. */
  readonly size: number;
  /** Every row's committed value, row `r` at `r * axes`. A new array once the table grows, so
   *  read it from the table each time. Write a row through `set`. */
  readonly committed: Float64Array;
  /** Every row's value on screen, laid out as `committed`: current after each frame of the
   *  animator moving the rows, and whenever it is read between frames. A new array once the
   *  table grows. A `Float32Array` where the table was made with `shown: Float32Array`. */
  readonly shown: S;
  /** Adds a row at `value` and answers its index, which a removed row's index is reused for.
   *  Throws, taking no row, for a value that is not `axes` numbers. */
  add(value: ArrayLike<number>): number;
  /** Stops whatever is moving `row` and frees it. Its target is dead from here: a row added
   *  later may take the index, and gets a target of its own. Throws for a row not in use.
   *
   *  The row closes before it stops: while what the stop runs (`set`, an `end` or `cancel`
   *  listener) is running, an animation started on its target throws, as do `target(row)` and
   *  `set(row)`, and a nested `remove(row)` does nothing, its removal being under way. The index
   *  is freed once, after the stop, even where the stop throws, and no `add` made during it takes it. */
  remove(row: number): void;
  /** Commits `value` to `row`. A row that is moving keeps what its animations have left on top.
   *  Throws for a row not in use. */
  set(row: number, value: ArrayLike<number>): void;
  /** Row `row` as a target, the same one on every call. Throws for a row not in use. */
  target(row: number): Target<number[]>;
}

/** Writes `value` as row `row` of `into`, whose rows are `n` numbers. */
function put(into: ShownArray, n: number, row: number, value: ArrayLike<number>): void {
  if (value.length !== n) throw new Error(`target table: a row is ${n} numbers, and this value is ${value.length}`);
  into.set(value, row * n);
}

function mirrorRow(shown: ShownArray, committed: Float64Array, n: number, row: number): void {
  const at = row * n;
  for (let k = 0; k < n; k++) shown[at + k] = committed[at + k]!;
}

function stopTableRows(states: readonly (TargetState<number[]> | undefined)[], owner: TargetOwner): void {
  for (const s of states.filter((s) => s?.owner === owner)) {
    if (s?.owner !== owner) continue;
    try { owner.stop(s as never); } catch (error) {
      console.error('useAnimator: stopping a target table row threw', error);
    }
  }
}

/** Where a pass writes its rows. A Float32 `shown` gets them through `work`, in double precision,
 *  each row copied out once it is done, so a row several moves add to is rounded once, as the
 *  target reads it; `touched` lists the rows to copy. */
interface PassOut {
  shown: ShownArray;
  work: Float64Array | null;
  touched: number[];
  stamp: PassStamps;
}

/** Where the passes over a table of `length` numbers, `n` a row, write into `shown`. */
function createPassOut(shown: ShownArray, length: number, n: number): PassOut {
  return {
    shown, work: shown.BYTES_PER_ELEMENT < 8 ? new Float64Array(length) : null, touched: [], stamp: createStamps(length / n),
  };
}

/** `into` grown for a table grown to `length` numbers. */
function widenPassOut(into: PassOut, length: number, n: number): void {
  into.stamp = createStamps(length / n, into.stamp);
  if (into.work) into.work = new Float64Array(length);
}

/** `from` copied into a new array of its kind, `length` long. */
function widened<A extends ShownArray>(from: A, length: number, Make: new (length: number) => A): A {
  const wider = new Make(length);
  wider.set(from);
  return wider;
}

/** The value on screen into `shown` of every row one animator moves or holds: its committed
 *  value, what its holds add to it, what its voices in `columns` do, and what its moves in
 *  `moved` show past its holds. `owns` answers which held rows, and which rows with something
 *  beside their holds, are that animator's; the rows in its columns are its by being there. */
function pass(
  into: PassOut, committed: Float64Array, n: number, holds: HoldStore | null,
  moves: TableMoves, columns: LaneColumns | null, moved: LaneColumns | null, at: number,
  owns: (row: number) => boolean,
): void {
  const { stamp, touched } = into;
  const out = into.work ?? into.shown;
  const h = holds && holds.size > 0 ? holds : null;
  const delta = h ? h.delta : null;
  if (h) {
    const { held, size } = h;
    for (let j = 0; j < size; j++) {
      const row = held[j]!;
      if (!owns(row)) continue;
      stamp[row] = at;
      for (let k = 0; k < n; k++) out[row * n + k] = committed[row * n + k]! + delta![row * n + k]!;
    }
  }
  if (columns) {
    const { cols, tags, count } = columns;
    for (let j = 0; j < count; j++) {
      const row = tags[j]!;
      const base = row * n;
      stamp[row] = at;
      if (delta) for (let k = 0; k < n; k++) out[base + k] = committed[base + k]! + cols[j * n + k]! + delta[base + k]!;
      else for (let k = 0; k < n; k++) out[base + k] = committed[base + k]! + cols[j * n + k]!;
    }
  }
  moves.add(out, committed, delta, h ? h.cover : null, moved, stamp, at, owns);
  if (!into.work) return;
  // Every row this pass wrote is stamped with it: the held, the voiced, and the moved.
  if (h) for (let j = 0; j < h.size; j++) if (owns(h.held[j]!)) touched.push(h.held[j]!);
  if (columns) for (let j = 0; j < columns.count; j++) touched.push(columns.tags[j]!);
  moves.rowsOf(moved, touched, owns);
  for (const row of touched) {
    for (let k = 0; k < n; k++) into.shown[row * n + k] = into.work[row * n + k]!;
  }
  touched.length = 0;
}

const tables = new WeakMap<TargetTable<ShownArray>, RowTable>();

/** The animator's side of a table `createTargetTable` made. */
export function rowTableOf(table: TargetTable<ShownArray>): RowTable {
  const rows = tables.get(table);
  if (!rows) throw new Error('animator: `table` was not made by createTargetTable');
  return rows;
}

function rowsAtFirst(capacity = 64): number {
  if (!Number.isInteger(capacity)) throw new Error(`createTargetTable: \`capacity\` is a whole number of rows, not ${capacity}`);
  return Math.max(capacity, 1);
}

/** Make a {@link TargetTable} whose rows each hold `axes` numbers, `shown` a `Float64Array`. */
export function createTargetTable(opts: TargetTableOptions): TargetTable<Float64Array>;
/** Make a {@link TargetTable} whose rows each hold `axes` numbers, `shown` the array `opts.shown` makes. */
export function createTargetTable<S extends ShownArray>(opts: TargetTableBase & { shown: new (length: number) => S }): TargetTable<S>;
export function createTargetTable<S extends ShownArray>(
  opts: TargetTableBase & { shown?: new (length: number) => S },
): TargetTable<S> {
  const n = opts.axes;
  // With no `shown`, the overloads have made `S` the default's.
  const Shown = opts.shown ?? (Float64Array as unknown as new (length: number) => S);
  if (!Number.isInteger(n) || n < 1) throw new Error('createTargetTable: `axes` is a whole number of at least 1');
  let committed = new Float64Array(rowsAtFirst(opts.capacity) * n);
  let shown = new Shown(committed.length);
  const index = createRowIndex();
  /** Rows whose value on screen the pass over the table's columns does not give: read apart. */
  const marks = new Set<number>();
  /** The holds on its rows, once any has been held. */
  let holds: HoldStore | null = null;
  const moves = createTableMoves(n);
  const into = createPassOut(shown, committed.length, n);
  let passes = 0;
  const movers = createMovers(() => rowTargets.states);

  const flush = (): void => {
    for (const row of marks) {
      const s = rowTargets.states[row];
      if (s) readTargetInto(s, shown, row * n);
    }
  };

  const commit = (row: number, value: ArrayLike<number>): void => {
    put(committed, n, row, value);
    const s = rowTargets.states[row];
    if (s && s.live > 0) marks.add(row);
    else mirrorRow(shown, committed, n, row);
    opts.set?.(row);
  };

  const fillRows = (owner: TargetOwner): void => {
    into.shown = shown;
    movers.asking(owner, (owns) => pass(into, committed, n, holds, moves, owner.columns(rows), owner.columns(moves.group), ++passes, owns));
    flush();
  };

  const rows: RowTable = {
    mark: (row) => { marks.add(row); },
    settle(owner) {
      // What a mark stood for is on screen once it is read, and `owner`'s pass gives it from
      // here; a row another animator moves keeps its mark until that one's frame settles.
      flush();
      if (movers.alone(owner)) marks.clear();
      else settleMarks(marks, rowTargets.states, owner);
    },
    fill(owner) {
      fillRows(owner);
      opts.show?.();
    },
    stopRows: (owner) => stopTableRows(rowTargets.states, owner),
    move: moves.move,
    beside: moves.beside,
    refill(owner) {
      fillRows(owner);
    },
    moving: movers.count,
    rows: index.rows,
    holds: () => (holds ??= createHoldStore(n, committed.length / n, (row, out, at) => {
      for (let k = 0; k < n; k++) out[at + k] = committed[row * n + k]!;
    }, undefined, undefined, (owner) => movers.alone(owner) ? undefined : (row) => rowTargets.states[row]?.owner === owner)),
  };
  const rowTargets = createRowTargets(n, rows, () => committed, commit);

  const table: TargetTable<S> = {
    axes: n,
    get size() { return index.size; },
    get committed() { return committed; },
    get shown() {
      flush();
      return shown;
    },
    add(value) {
      if (value.length !== n) throw new Error(`target table: a row is ${n} numbers, and this value is ${value.length}`);
      const row = index.take();
      if ((row + 1) * n > committed.length) {
        const length = Math.max(committed.length * 2, (row + 1) * n);
        committed = widened(committed, length, Float64Array);
        shown = widened(shown, length, Shown);
        holds?.grow(length / n);
        widenPassOut(into, length, n);
      }
      put(committed, n, row, value);
      mirrorRow(shown, committed, n, row);
      return row;
    },
    remove(row) {
      if (index.closing(row)) return;
      index.check(row, 'remove of');
      index.close(row);
      const s = rowTargets.states[row];
      if (s) s.closed = true;
      try {
        rowTargets.held(row)?.stop();
      } finally {
        rowTargets.drop(row);
        marks.delete(row);
        index.give(row);
      }
    },
    set(row, value) {
      index.check(row, 'set of');
      commit(row, value);
    },
    target(row) {
      index.check(row, 'target for');
      return rowTargets.target(row);
    },
  };
  tables.set(table, rows);
  return table;
}
