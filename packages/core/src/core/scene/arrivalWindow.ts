/**
 * The scene's arrival window: what a live edit did to containers, collected
 * while it runs and handed to a layout handler before it closes.
 *
 * The window is open while a live edit is collecting the nodes that joined a
 * container, the ones that left one, and every container whose children or
 * size it changed; whoever opened the window settles it before the edit
 * closes. Undo, redo and journal replays never open it: they restore an
 * arrangement that was already decided.
 */
import { appendAll, createEmitter } from '@weasel-js/registry';
import type { Op } from 'core/ops/types';
import { createArrangeOp, type ArrangedPose } from 'core/ops/arrange';
import { SceneArrivalRefused } from './arrivals';
import { samePoseValue } from './poseSnapshot';
import type { LayoutMove, Node, NodeId, SceneArrivalHandler } from './types';

/** What the window needs from the scene it serves. */
export interface ArrivalWindowEnv<TData, TLayer extends string, TPose> {
  nodes: Map<NodeId, Node<TData, TLayer, TPose>>;
  /** The pass over the scene's declared layouts, which settles arrivals once
   *  a container has declared one. An installed handler takes its place. */
  layoutPass: SceneArrivalHandler<TPose>;
  /** Whether a bare scene call would record an edit of its own right now:
   *  no batch is open and no history engine is driving. */
  recordsBareEdits(): boolean;
  /** Write one pose a settle decided, as a layout write. */
  writePose(id: string, pose: unknown): void;
  /** Whether a write to `id` would run into a lock right now. */
  refuses(id: NodeId): boolean;
  /** Run a call out to a listener with no session acting (`SessionHost.outside`). */
  outside?(fn: () => void): void;
}

export interface ArrivalWindow<TPose> {
  /** A container was given a layout: from here on the scene has arrivals to
   *  settle even with no handler installed. */
  layoutDeclared(): void;
  /** Install the handler that settles arrivals. Returns its remover. */
  setHandler(handler: SceneArrivalHandler<TPose>): () => void;
  /** Hear the poses each live edit's settle wrote, after the edit lands. */
  onReflow(listener: (moves: readonly LayoutMove<TPose>[]) => void): () => void;
  noteArrival(id: NodeId, parent: NodeId | null, from: NodeId | null): void;
  noteDeparture(id: NodeId, from: NodeId | null, to: NodeId | null): void;
  /** A container's child set or order changed, it changed size, or a child was posed. */
  noteChange(id: NodeId | null): void;
  /** Forget what the open edit has done to `ids` but bring nodes in: its own writes have arranged them for it. */
  noteArranged(ids: readonly NodeId[]): void;
  /** Whether a bare scene call has to run as a batch of its own, so the
   *  layout pass it triggers lands in its undo step. */
  bareLayoutEdit(): boolean;
  /** Whether a handler installed with `setHandler` takes the layout pass's place. */
  handlerInstalled(): boolean;
  /** Open the window when a handler wants one — or `always`, for an edit that
   *  may give the scene its first layout partway through — and no enclosing
   *  edit holds it already; true when this caller now owns it. */
  open(always?: boolean): boolean;
  /** Close the window and ask the handler what the arrivals get. Throws
   *  `SceneArrivalRefused` when it refuses, or would move a locked node, which reverts the edit. */
  settle(): ArrangedPose[];
  /** Report the poses a settle wrote, now that its edit has landed. Each
   *  owner hands over its own settle's, so an edit nested in another's
   *  notification never takes the outer one's report. */
  emitReflow(moves: readonly ArrangedPose[]): void;
  /** Close the window with nothing settled or reported: its owner's edit is
   *  over, however it ended. */
  abandon(): void;
  /** What the open window has collected so far, for `restore` to put back
   *  when part of the edit is reverted; `null` while it is closed. */
  mark(): ArrivalMark | null;
  /** Put back what `mark` took, while the window it was taken in is open. */
  restore(mark: ArrivalMark | null): void;
  /** Open a window of its own over the open one, for an untracked run inside another edit: answers what the
   *  enclosing window had collected, for `settleNested` and `unnest`; `null`, opening nothing, while none is open. */
  nest(): ArrivalMark | null;
  /** Close the nested window and ask the handler what its arrivals get, as `settle` does, for every container but
   *  those `outer` had already noted: those are answered in `carry`, for `unnest` to hand back to the enclosing
   *  edit's settle. */
  settleNested(outer: ArrivalMark): { poses: ArrangedPose[]; carry: ArrivalMark };
  /** Put the enclosing window `nest` answered back exactly as it was, with what `settleNested` carried added. */
  unnest(outer: ArrivalMark, carry?: ArrivalMark): void;
  /** Run an op-driven edit that may carry arrivals: a refusal reverts it and
   *  is swallowed, the way a drop onto a full container is — nothing lands.
   *  Returns whether the edit landed. */
  runEdit(ops: Op[], run: (ops: Op[]) => void): boolean;
}

/** A copy of what an open window has collected. */
export interface ArrivalMark {
  readonly arrivals: Map<NodeId, NodeId[]>;
  readonly departures: Map<NodeId, NodeId[]>;
  readonly changed: Set<NodeId>;
  /** Each changed container's pose when the edit first changed it; `null` before any changed. */
  readonly before: ReadonlyMap<NodeId, unknown> | null;
}

const copyLists = (map: ReadonlyMap<NodeId, NodeId[]>): Map<NodeId, NodeId[]> =>
  new Map([...map].map(([key, ids]) => [key, [...ids]]));

/** Of the ids noted per container, those the landed edit bears out: still
 *  under it when `joined`, gone from it otherwise. A container that is itself
 *  gone is left out. */
function heldMoves(
  nodes: ReadonlyMap<NodeId, { parent: NodeId | null }>,
  noted: ReadonlyMap<NodeId, NodeId[]>,
  joined: boolean,
): Map<NodeId, NodeId[]> {
  const out = new Map<NodeId, NodeId[]>();
  for (const [parent, ids] of noted) {
    const held = ids.filter((id) => (nodes.get(id)?.parent === parent) === joined);
    if (held.length > 0 && nodes.has(parent)) out.set(parent, held);
  }
  return out;
}

/** `op` writing through `own` whatever adapter it is applied with, its inverse too. */
function writingThrough(op: Op, own: unknown): Op {
  return {
    get name() { return op.name; },
    get args() { return op.args; },
    label: op.label,
    get coalesceKey() { return op.coalesceKey; },
    elideNoop: op.elideNoop,
    sessionOnly: op.sessionOnly,
    apply: () => op.apply(own),
    invert: () => writingThrough(op.invert(), own),
  };
}

/** Add `id` to `key`'s list in `map`, once. */
function noteIn(map: Map<NodeId, NodeId[]>, key: NodeId, id: NodeId): void {
  const list = map.get(key);
  if (list === undefined) map.set(key, [id]);
  else if (!list.includes(id)) list.push(id);
}

/** Take `id` out of `key`'s list in `map`; whether it was there. */
function takeOut(map: Map<NodeId, NodeId[]>, key: NodeId, id: NodeId): boolean {
  const list = map.get(key);
  const at = list?.indexOf(id) ?? -1;
  if (at >= 0) list!.splice(at, 1);
  return at >= 0;
}

/** `ArrivalWindow.runEdit` over `arrivals`: `ops` plus the op that settles
 *  their arrivals, when this call owns the window, written through `own`.
 *  Opened even on a scene with no layout yet: an edit's op list is fixed
 *  before it runs, and any op in it may give the scene its first. The arrange
 *  op that settles nothing elides itself. */
function runArrivalEdit(
  arrivals: Pick<ArrivalWindow<unknown>, 'open' | 'settle' | 'emitReflow' | 'abandon'>,
  own: unknown,
  ops: Op[],
  run: (ops: Op[]) => void,
): boolean {
  // An edit inside another's window leaves a refusal to the one that owns
  // it, which reverts the whole edit and answers for it.
  if (!arrivals.open(true)) return run(ops), true;
  const settled: ArrangedPose[] = [];
  const arrange = createArrangeOp({}, () => {
    const out = arrivals.settle();
    appendAll(settled, out);
    return out;
  });
  try {
    run([...ops, writingThrough(arrange, own)]);
    arrivals.emitReflow(settled);
    return true;
  } catch (err) {
    if (!(err instanceof SceneArrivalRefused)) throw err;
    return false;
  } finally {
    arrivals.abandon();
  }
}

const NOTHING_BEFORE: ReadonlyMap<NodeId, unknown> = new Map<NodeId, unknown>();
/** A window that has collected nothing yet. */
const EMPTY_MARK: ArrivalMark = { arrivals: new Map(), departures: new Map(), changed: new Set(), before: null };

export function createArrivalWindow<TData, TLayer extends string, TPose>(
  env: ArrivalWindowEnv<TData, TLayer, TPose>,
): ArrivalWindow<TPose> {
  const { nodes } = env;
  let installed: { handler: SceneArrivalHandler<TPose> } | null = null;
  let hasLayouts = false;
  let arrivals: Map<NodeId, NodeId[]> | null = null;
  let departures = new Map<NodeId, NodeId[]>();
  let changed = new Set<NodeId>();
  // Each changed container's stored pose when the edit first changed it, made when the edit first changes one.
  let before: Map<NodeId, TPose> | null = null;
  const reflowListeners = createEmitter<[moves: readonly LayoutMove<TPose>[]]>();
  // The arrangement is the scene's own write, so it never leans on what the edit's adapter offers.
  const ownWrites = { setPose: env.writePose, setLayoutPose: env.writePose };

  const activeHandler = (): SceneArrivalHandler<TPose> | null => installed?.handler ?? (hasLayouts ? env.layoutPass : null);

  function open(always = false): boolean {
    if (arrivals !== null || (!always && activeHandler() === null)) return false;
    arrivals = new Map();
    departures = new Map();
    changed = new Set();
    before = null;
    return true;
  }

  function emitReflow(moves: readonly ArrangedPose[]): void {
    if (moves.length > 0) {
      const heard = (): void => reflowListeners.emit(moves as readonly LayoutMove<TPose>[]);
      if (env.outside) env.outside(heard);
      else heard();
    }
  }

  function settle(): ArrangedPose[] {
    const pending = arrivals;
    arrivals = null;
    const handler = activeHandler();
    if (pending === null || handler === null) return [];
    // Only what is still there once the edit's other mutations have landed.
    const landed = heldMoves(nodes, pending, true);
    // Only what is gone from the container once the edit has landed: a child
    // that left and came back did not depart.
    const left = heldMoves(nodes, departures, false);
    const touched = new Set([...changed].filter((id) => nodes.has(id)));
    const was = before ?? NOTHING_BEFORE;
    departures = new Map();
    changed = new Set();
    before = null;
    if (landed.size === 0 && touched.size === 0) return [];
    const poses = handler(landed, touched, left, was as ReadonlyMap<NodeId, TPose>);
    if (poses === null) throw new SceneArrivalRefused(landed, touched);
    const out: ArrangedPose[] = [];
    for (const [id, to] of poses) {
      const node = nodes.get(id);
      if (!node) continue;
      if (env.refuses(id)) {
        if (samePoseValue(node.pose, to)) continue;
        throw new SceneArrivalRefused(landed, touched, id);
      }
      out.push({ id, from: node.pose, to });
    }
    return out;
  }

  function abandon(): void {
    arrivals = null;
    departures = new Map();
    changed = new Set();
    before = null;
  }

  /** Make the window hold what `mark` copied, open or not. */
  function put(mark: ArrivalMark): void {
    arrivals = copyLists(mark.arrivals);
    departures = copyLists(mark.departures);
    changed = new Set(mark.changed);
    before = mark.before === null ? null : new Map(mark.before as ReadonlyMap<NodeId, TPose>);
  }

  /** Take every note about a container `outer` holds notes of out of the open window, and answer them. */
  function carveOut(outer: ArrivalMark): ArrivalMark {
    const held = (id: NodeId): boolean => outer.changed.has(id) || outer.arrivals.has(id) || outer.departures.has(id);
    const carry = { arrivals: new Map<NodeId, NodeId[]>(), departures: new Map<NodeId, NodeId[]>(), changed: new Set<NodeId>(), before: new Map<NodeId, unknown>() };
    for (const [from, into] of [[arrivals!, carry.arrivals], [departures, carry.departures]] as const) {
      for (const [id, ids] of [...from]) {
        if (!held(id)) continue;
        into.set(id, ids);
        from.delete(id);
      }
    }
    for (const id of [...changed]) {
      if (!held(id)) continue;
      carry.changed.add(id);
      changed.delete(id);
      if (before?.has(id)) carry.before.set(id, before.get(id));
    }
    return carry;
  }

  /** Note in the open window what `carry` holds, as though made there. */
  function mergeIn(carry: ArrivalMark): void {
    for (const [parent, ids] of carry.arrivals) for (const id of ids) if (!takeOut(departures, parent, id)) noteIn(arrivals!, parent, id);
    for (const [from, ids] of carry.departures) for (const id of ids) if (!takeOut(arrivals!, from, id)) noteIn(departures, from, id);
    for (const id of carry.changed) {
      changed.add(id);
      before ??= new Map();
      if (!before.has(id) && carry.before?.has(id)) before.set(id, carry.before.get(id) as TPose);
    }
  }

  /** Note `id` as changed, keeping the stored pose it had when the edit first changed it. */
  function change(id: NodeId): void {
    changed.add(id);
    before ??= new Map();
    const node = before.has(id) ? undefined : nodes.get(id);
    if (node !== undefined) before.set(id, node.pose);
  }

  const self: ArrivalWindow<TPose> = {
    layoutDeclared: () => { hasLayouts = true; },
    setHandler(handler) {
      // Each installation is its own record, so a stale remover finds a newer one of the same function.
      const own = { handler };
      installed = own;
      return () => {
        if (installed === own) installed = null;
      };
    },
    onReflow: reflowListeners.subscribe,
    noteArrival(id, parent, from) {
      if (arrivals === null || parent === null || parent === from) return;
      change(parent);
      // One that left earlier in this edit was there when it opened: it did not arrive.
      if (!takeOut(departures, parent, id)) noteIn(arrivals, parent, id);
    },
    noteDeparture(id, from, to) {
      if (arrivals === null || from === null || from === to) return;
      change(from);
      // One that joined earlier in this edit was never there to leave, and
      // joins again at the end of the list if it comes back.
      if (!takeOut(arrivals, from, id)) noteIn(departures, from, id);
    },
    noteChange(id) {
      if (arrivals !== null && id !== null) change(id);
    },
    noteArranged(ids) {
      if (arrivals === null) return;
      for (const id of ids) {
        departures.delete(id);
        changed.delete(id);
        before?.delete(id);
      }
    },
    handlerInstalled: () => installed !== null,
    bareLayoutEdit: () => activeHandler() !== null && arrivals === null && env.recordsBareEdits(),
    open,
    settle,
    emitReflow,
    abandon,
    mark: () => (arrivals === null ? null : {
      arrivals: copyLists(arrivals), departures: copyLists(departures), changed: new Set(changed),
      before: before === null ? null : new Map(before),
    }),
    restore(mark) {
      if (mark === null || arrivals === null) return;
      arrivals = copyLists(mark.arrivals);
      departures = copyLists(mark.departures);
      changed = new Set(mark.changed);
      before = mark.before === null ? null : new Map(mark.before as ReadonlyMap<NodeId, TPose>);
    },
    nest() {
      const outer = self.mark();
      if (outer !== null) put(EMPTY_MARK);
      return outer;
    },
    settleNested(outer) {
      const carry = arrivals === null ? EMPTY_MARK : carveOut(outer);
      return { poses: settle(), carry };
    },
    unnest(outer, carry) {
      put(outer);
      if (carry !== undefined) mergeIn(carry);
    },
    runEdit: (ops, run) => runArrivalEdit(self, ownWrites, ops, run),
  };
  return self;
}
