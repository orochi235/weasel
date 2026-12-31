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
import type { Op } from '@weasel-js/history';
import { createArrangeOp, type ArrangedPose } from 'core/ops/arrange';
import { SceneArrivalRefused } from './arrivals';
import { samePoseValue } from '../poseWrites/poseSnapshot';
import type { LayoutMove, Node, SceneArrivalHandler } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** What the window needs from the scene it serves. */
export interface ArrivalWindowEnv<TData, TLayer extends string, TPose> {
  nodes: Pick<ReadonlyMap<NodeId, Node<TData, TLayer, TPose>>, 'get' | 'has'>;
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
  locksLifted(): boolean;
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
  /** Run `fn`, whose writes put back a settled arrangement, with no container it changes noted. */
  withoutChanges<T>(fn: () => T): T;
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
  /** Open an untracked window over the current one and snapshot its enclosing windows. */
  nest(): ArrivalMark | null;
  /** Close the untracked window, restoring its snapshot if the edit failed. */
  unnest(outer: ArrivalMark, landed: boolean): void;
  /** Run an op-driven edit that may carry arrivals: a refusal reverts it and
   *  is swallowed, the way a drop onto a full container is — nothing lands.
   *  Returns whether the edit landed. */
  runEdit(ops: Op[], run: (ops: Op[]) => void): boolean;
}

interface ArrivalNotes {
  readonly arrivals: Map<NodeId, NodeId[]>;
  readonly departures: Map<NodeId, NodeId[]>;
  readonly changed: Set<NodeId>;
  readonly before: Map<NodeId, unknown>;
  readonly unlocked: Set<NodeId>;
}

export type ArrivalMark = readonly ArrivalNotes[];

const copyLists = (map: ReadonlyMap<NodeId, NodeId[]>): Map<NodeId, NodeId[]> =>
  new Map([...map].map(([key, ids]) => [key, [...ids]]));

const emptyNotes = (): ArrivalNotes => ({
  arrivals: new Map(), departures: new Map(), changed: new Set(), before: new Map(), unlocked: new Set(),
});

const copyNotes = (notes: ArrivalNotes): ArrivalNotes => ({
  arrivals: copyLists(notes.arrivals), departures: copyLists(notes.departures),
  changed: new Set(notes.changed), before: new Map(notes.before), unlocked: new Set(notes.unlocked),
});

/** Drop what `notes` holds of `ids`, but for what arrived in them. */
function forget(notes: ArrivalNotes, ids: readonly NodeId[]): void {
  for (const id of ids) {
    notes.departures.delete(id);
    notes.changed.delete(id);
    notes.before.delete(id);
    notes.unlocked.delete(id);
  }
}

/** Of the ids noted per container, those the landed edit bears out: still
 *  under it when `joined`, gone from it otherwise. A container that is itself
 *  gone is left out. */
function heldMoves(
  nodes: Pick<ReadonlyMap<NodeId, { parent: NodeId | null }>, 'get' | 'has'>,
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
  } catch (err) {
    if (!(err instanceof SceneArrivalRefused)) throw err;
    return false;
  } finally {
    arrivals.abandon();
  }
  arrivals.emitReflow(settled);
  return true;
}

function unlockedBy(
  nodes: Pick<ReadonlyMap<NodeId, { parent: NodeId | null }>, 'get' | 'has'>, unlocked: ReadonlySet<NodeId>, id: NodeId,
): boolean {
  if (unlocked.size === 0) return false;
  for (let at: NodeId | null = id; at !== null; at = nodes.get(at)?.parent ?? null) {
    if (unlocked.has(at)) return true;
  }
  return false;
}

function settleNotes<TPose>(
  pending: ArrivalNotes,
  nodes: Pick<ReadonlyMap<NodeId, { parent: NodeId | null; pose: TPose }>, 'get' | 'has'>,
  handler: SceneArrivalHandler<TPose>,
  refuses: (id: NodeId) => boolean,
): ArrangedPose[] {
  const landed = heldMoves(nodes, pending.arrivals, true);
  const left = heldMoves(nodes, pending.departures, false);
  const touched = new Set([...pending.changed].filter((id) => nodes.has(id)));
  if (landed.size === 0 && touched.size === 0) return [];
  for (const id of pending.before.keys()) if (!touched.has(id)) pending.before.delete(id);
  const poses = handler(landed, touched, left, pending.before as ReadonlyMap<NodeId, TPose>);
  if (poses === null) throw new SceneArrivalRefused(landed, touched);
  const out: ArrangedPose[] = [];
  for (const [id, to] of poses) {
    const node = nodes.get(id);
    if (!node || samePoseValue(node.pose, to)) continue;
    if (refuses(id) && !unlockedBy(nodes, pending.unlocked, id)) throw new SceneArrivalRefused(landed, touched, id);
    out.push({ id, from: node.pose, to });
  }
  return out;
}

export function createArrivalWindow<TData, TLayer extends string, TPose>(
  env: ArrivalWindowEnv<TData, TLayer, TPose>,
): ArrivalWindow<TPose> {
  const { nodes } = env;
  let installed: { handler: SceneArrivalHandler<TPose> } | null = null;
  let hasLayouts = false;
  let suppressChanges = false;
  let current: ArrivalNotes | null = null;
  let enclosing: ArrivalNotes[] = [];
  const reflowListeners = createEmitter<[moves: readonly LayoutMove<TPose>[]]>();
  // The arrangement is the scene's own write, so it never leans on what the edit's adapter offers.
  const ownWrites = { setPose: env.writePose, setLayoutPose: env.writePose };

  const activeHandler = (): SceneArrivalHandler<TPose> | null => installed?.handler ?? (hasLayouts ? env.layoutPass : null);

  function open(always = false): boolean {
    if (current !== null || (!always && activeHandler() === null)) return false;
    current = emptyNotes();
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
    const pending = current;
    current = null;
    const handler = activeHandler();
    return pending === null || handler === null ? [] : settleNotes(pending, nodes, handler, env.refuses);
  }

  function mark(): ArrivalMark | null {
    return current === null ? null : [...enclosing, current].map(copyNotes);
  }

  function restore(snapshot: ArrivalMark): void {
    enclosing = snapshot.map(copyNotes);
    current = enclosing.pop()!;
  }

  /** Keep a container with the first edit that noted it. */
  function change(id: NodeId): ArrivalNotes {
    const owner = enclosing.find((notes) => notes.changed.has(id) || notes.arrivals.has(id)) ?? current!;
    owner.changed.add(id);
    if (env.locksLifted()) owner.unlocked.add(id);
    if (!owner.before.has(id)) {
      const node = nodes.get(id);
      if (node !== undefined) owner.before.set(id, node.pose);
    }
    return owner;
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
      if (current === null || parent === null || parent === from) return;
      const owner = change(parent);
      if (!takeOut(owner.departures, parent, id)) noteIn(owner.arrivals, parent, id);
    },
    noteDeparture(id, from, to) {
      if (current === null || from === null || from === to) return;
      const owner = change(from);
      if (!takeOut(owner.arrivals, from, id)) noteIn(owner.departures, from, id);
    },
    noteChange(id) {
      if (!suppressChanges && current !== null && id !== null) change(id);
    },
    withoutChanges(fn) {
      const previous = suppressChanges;
      suppressChanges = true;
      try {
        return fn();
      } finally {
        suppressChanges = previous;
      }
    },
    noteArranged(ids) {
      if (current !== null) forget(current, ids);
    },
    handlerInstalled: () => installed !== null,
    bareLayoutEdit: () => !suppressChanges && activeHandler() !== null && current === null && env.recordsBareEdits(),
    open,
    settle,
    emitReflow,
    abandon() { current = null; },
    mark,
    restore(snapshot) {
      if (snapshot !== null && current !== null) restore(snapshot);
    },
    nest() {
      if (current === null) return null;
      const outer = mark();
      enclosing.push(current);
      current = emptyNotes();
      return outer;
    },
    unnest(outer, landed) {
      if (landed) current = enclosing.pop()!;
      else restore(outer);
    },
    runEdit: (ops, run) => runArrivalEdit(self, ownWrites, ops, run),
  };
  return self;
}
