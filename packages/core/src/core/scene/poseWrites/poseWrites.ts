/**
 * What a scene reports about the poses it writes: each change's net pose per
 * node, the nodes it removed as they were last shown, and where each came
 * from, handed to `onPoseWrite` once the change reaches the scene's
 * subscribers.
 */
import type { Path } from '@weasel-js/geom';
import { createEmitter, deepEqual, getOwn } from '@weasel-js/registry';
import { createRemovalLog, type RemovalLog, type RemovalView } from './poseRemovals';
import type { RegisteredOp } from '../types';
import type { LayoutMove } from '../layout/layoutTypes';
import type { NodeId } from '@weasel-js/routing';
import type { PoseComposition, ScrollOffset } from '../posing/composeFrame';

/**
 * Where a reported pose write came from.
 *
 * - `'call'` — a scene method called directly, alone or inside `scene.batch`:
 *   a button's `scene.setPose`, a `scene.add`.
 * - `'ops'` — ops applied as one edit through `applyBatch` or `history.apply`,
 *   which is how actions commit: a drag's release, a resize, a nudge, an align.
 * - `'undo'` / `'redo'` — a history step, a jump through the history included.
 * - `'layout'` — a container's layout arranging what a live edit changed; also
 *   reported to `onReflow`.
 * - `'untracked'` — a write inside `scene.untracked`, such as a pose target
 *   committing an animation's destination.
 */
export type PoseWriteOrigin = 'call' | 'ops' | 'undo' | 'redo' | 'layout' | 'untracked';

/** One node's pose as a scene change left it, in the node's stored frame. */
export interface PoseWrite<TPose> {
  id: NodeId;
  /** The pose before the change; `undefined` for a node the change added. */
  from: TPose | undefined;
  to: TPose;
  origin: PoseWriteOrigin;
  /** The edit's label (`'setPose'`, a batch's, an action's `'Move'`) for
   *  `'call'` and `'ops'`; `undefined` otherwise. */
  label?: string;
}

/** A removed node as it was last shown, with the descendants it took along. */
export interface RemovedNode<TPose, TNode = unknown> {
  id: NodeId;
  /** The node as it stood before the change removed it. */
  node: TNode;
  /** Where it was shown, override included, in the frame this report places it under. */
  pose: TPose;
  /** The override path, in the unturned box of the reported pose. */
  path?: Path;
  /** How far its content was scrolled as it went, when it was: the scroll store forgets it once it is gone. */
  scroll?: ScrollOffset;
  /** The data an override showed it with, where one did; `node` holds the stored data. */
  data?: unknown;
  /** Whether an override showed it hidden, where one said other than `node` does. */
  hidden?: boolean;
  /** The opacity an override showed it at, where one did. */
  alpha?: number;
  children: readonly RemovedNode<TPose, TNode>[];
}

/** A node still in the scene, as it is shown. */
export type ShownNode<TPose, TNode = unknown> = Omit<RemovedNode<TPose, TNode>, 'id' | 'children'>;

/** One node a scene change removed, a removal's root: its descendants ride
 *  beneath it rather than being reported apart. */
export interface PoseRemoval<TPose, TNode = unknown> extends RemovedNode<TPose, TNode> {
  /** The nearest parent that can carry this departure in the listening view, or null for a world pose. */
  parent: NodeId | null;
  origin: PoseWriteOrigin;
  label?: string;
}

/** What a scene reports about the poses its edits write. */
export interface ScenePoseReports<TPose, TNode = unknown> {
  /** Called with the poses each live edit's layout pass wrote, after the
   *  edit lands — its entry in history and its edit closed, so a write the
   *  listener makes is an edit of its own — and before the scene's
   *  subscribers hear of it. Never for an undo or redo, which restore poses
   *  rather than arrange them. What a reflow animation glides from. An
   *  `untracked` run inside a `batch` is reported once the batch lands. */
  onReflow(listener: (moves: readonly LayoutMove<TPose>[]) => void): () => void;
  /** Called once per change, before the scene's subscribers hear of it, with
   *  every node whose pose the change wrote or that it added, and every node
   *  it removed — an undone add among them. A node written back to the pose
   *  it had, or both added and removed by the change, is left out of both.
   *  Not called for `loadState` or the scene's initial nodes. */
  onPoseWrite(
    listener: (writes: readonly PoseWrite<TPose>[], removed: readonly PoseRemoval<TPose, TNode>[]) => void,
  ): () => void;
}

/** What the log reads of the scene it reports for. */
export interface PoseWriteEnv<TPose, TNode> {
  readonly composition: PoseComposition<TPose>;
  view(): RemovalView<TPose, TNode>;
  stored(id: NodeId): { pose: TPose; parent: NodeId | null } | undefined;
  /** Whether the edit running now is inside `scene.untracked`. */
  untracked(): boolean;
  /** The scene's change notice. The log reports on it, subscribed before
   *  anyone else so a change's writes arrive ahead of its re-reads. */
  changes: { subscribe(listener: () => void): () => void };
}

export interface PoseWriteLog<TPose, TNode = unknown> {
  subscribe: ScenePoseReports<TPose, TNode>['onPoseWrite'];
  /** Run `fn` as an edit labeled `label`; an enclosing edit's label stands. */
  labeled<T>(label: string, via: 'call' | 'ops', fn: () => T): T;
  /** `labeled` without the closure: label the edit opening now, unless an
   *  enclosing one is labeled, and answer whether it took. One that took is
   *  closed by `unlabel`. */
  label(label: string, via: 'call' | 'ops'): boolean;
  unlabel(): void;
  /** Run `fn` as a history step replaying recorded ops. */
  replaying<T>(direction: 'undo' | 'redo', fn: () => T): T;
  /** Run `fn` as a layout pass writing arranged poses. */
  layout<T>(fn: () => T): T;
  /** Run `fn` with nothing it writes reported. */
  quiet<T>(fn: () => T): T;
  savepoint(): () => void;
  afterEdit(fn: () => void): void;
  /** `register` with the kit's pose-bearing ops reporting what they write. */
  reporting(register: (kind: string, handler: RegisteredOp<unknown>) => void):
    (kind: string, handler: RegisteredOp<unknown>) => void;
}

const NOTHING = (): void => {};

interface Posed<TPose> { id: NodeId; pose: TPose }
interface Parented { id: NodeId; parent: NodeId | null }

function poseListeners<TPose, TNode>(viewOf: () => RemovalView<TPose, TNode>) {
  type Reports = [writes: readonly PoseWrite<TPose>[], removed: readonly PoseRemoval<TPose, TNode>[]];
  type View = RemovalView<TPose, TNode>;
  const listeners = new Map<View, { count: number; emitter: ReturnType<typeof createEmitter<Reports>> }>();
  return {
    views: () => listeners.keys(),
    active: () => listeners.size > 0,
    subscribe(listener: (...report: Reports) => void) {
      const view = viewOf();
      let group = listeners.get(view);
      if (!group) {
        group = { count: 0, emitter: createEmitter<Reports>() };
        listeners.set(view, group);
      }
      const off = group.emitter.subscribe((...report) => listener(...report));
      group.count++;
      let on = true;
      return () => {
        if (!on) return;
        on = false;
        off();
        if (--group.count === 0) listeners.delete(view);
      };
    },
    emit(writes: Reports[0], removed: ReadonlyMap<View, Reports[1]>) {
      for (const [view, group] of [...listeners]) {
        const departures = removed.get(view) ?? [];
        if (writes.length || departures.length) group.emitter.emit(writes, departures);
      }
    },
  };
}

function captureDeparture<TPose, TNode>(
  storedAt: PoseWriteEnv<TPose, TNode>['stored'],
  removals: RemovalLog<TPose, TNode>,
  pending: Map<NodeId, PoseWrite<TPose>>,
  origin: Pick<PoseWrite<TPose>, 'origin' | 'label'>,
  nodes: readonly Posed<TPose>[],
  detached: readonly Parented[] | undefined,
): () => void {
  const live = new Map<NodeId, Posed<TPose> & Parented>();
  for (const { id } of nodes) {
    const stored = storedAt(id);
    if (stored) live.set(id, { id, pose: stored.pose, parent: stored.parent });
  }
  const departures = [...live.values()];
  const isRoot = ({ parent }: Parented): boolean => parent === null || !live.has(parent);
  const roots = new Map<NodeId, Parented>();
  for (const { id } of detached ?? []) {
    const node = live.get(id);
    if (node && isRoot(node)) roots.set(id, node);
  }
  for (const node of departures) if (isRoot(node) && !roots.has(node.id)) roots.set(node.id, node);
  return removals.seeOff([...roots.values()], departures, origin, pending);
}

function around<T>(fn: () => T, enter: () => void, leave: () => void): T {
  enter();
  try {
    return fn();
  } finally {
    leave();
  }
}

function poseOpWrappers<TPose>(
  collecting: () => boolean,
  reportSet: (run: (p: unknown) => void, payload: unknown) => void,
  noteAdded: (nodes: readonly Posed<TPose>[]) => void,
  seeOff: (nodes: readonly Posed<TPose>[], detached?: readonly Parented[]) => () => void,
): Record<string, (h: RegisteredOp<unknown>) => RegisteredOp<unknown>> {
  type AddPayload = Posed<TPose> & Parented;
  type RemovePayload = { nodes: readonly (Posed<TPose> & Parented)[]; detached: readonly Parented[] };
  return {
    'kit:setPose': (h) => ({
      ...h,
      apply: (p) => reportSet(h.apply, p),
      revert: (p) => reportSet(h.revert, p),
    }),
    'kit:add': (h) => ({
      ...h,
      apply: (p) => { h.apply(p); if (collecting()) noteAdded([p as AddPayload]); },
      revert: (p) => { const done = seeOff([p as AddPayload]); h.revert(p); done(); },
    }),
    'kit:remove': (h) => ({
      ...h,
      apply: (p) => {
        const r = p as RemovePayload;
        const done = seeOff(r.nodes, r.detached);
        h.apply(p);
        done();
      },
      revert: (p) => { h.revert(p); noteAdded((p as RemovePayload).nodes); },
    }),
  };
}

function reportQueue<TPose, TNode>(
  pending: Map<NodeId, PoseWrite<TPose>>,
  removals: RemovalLog<TPose, TNode>,
  emit: ReturnType<typeof poseListeners<TPose, TNode>>['emit'],
) {
  const reports: (() => void)[] = [];

  function closeReport(): (() => void) | undefined {
    if (pending.size === 0 && !removals.held()) return undefined;
    const removed = removals.drain();
    const writes = [...pending.values()].filter((w) => !deepEqual(w.from, w.to));
    pending.clear();
    return () => emit(writes, removed);
  }

  function flush(): void {
    const report = closeReport();
    if (reports.length === 0) {
      report?.();
      return;
    }
    if (report) reports.push(report);
    while (reports.length) reports.shift()!();
  }
  return {
    close() {
      const report = closeReport();
      if (report) reports.push(report);
    },
    flush,
  };
}

export function createPoseWriteLog<TPose, TNode = unknown>(env: PoseWriteEnv<TPose, TNode>): PoseWriteLog<TPose, TNode> {
  const listeners = poseListeners(() => env.view());
  const pending = new Map<NodeId, PoseWrite<TPose>>();
  const removals = createRemovalLog(env.composition, listeners.views);
  const clear = (): void => {
    pending.clear();
    removals.clear();
  };
  // Two fields rather than one object: every bare scene call opens an edit.
  let editLabel: string | null = null;
  let editVia: 'call' | 'ops' = 'call';
  let replayDirection: 'undo' | 'redo' | undefined;
  let layouts = 0;
  let quiets = 0;

  const collecting = (): boolean => listeners.active() && quiets === 0;

  function stamp(): Pick<PoseWrite<TPose>, 'origin' | 'label'> {
    if (replayDirection) return { origin: replayDirection };
    if (layouts > 0) return { origin: 'layout' };
    if (env.untracked()) return { origin: 'untracked' };
    return editLabel !== null ? { origin: editVia, label: editLabel } : { origin: 'call' };
  }

  function noteSet(id: NodeId, from: TPose, to: TPose): void {
    if (!collecting()) return;
    const held = pending.get(id);
    if (held) held.to = to;
    else pending.set(id, { id, from, to, ...stamp() });
  }

  function noteAdded(nodes: readonly Posed<TPose>[]): void {
    if (!collecting()) return;
    for (const n of nodes) {
      // Removed and back within one change: it moved, if anything.
      pending.set(n.id, { id: n.id, from: removals.takeBack(n.id), to: n.pose, ...stamp() });
    }
  }

  const seeOff = (nodes: readonly Posed<TPose>[], detached?: readonly Parented[]): (() => void) =>
    collecting() ? captureDeparture(env.stored, removals, pending, stamp(), nodes, detached) : NOTHING;

  function reportSet(run: (p: unknown) => void, payload: unknown): void {
    if (!collecting()) return run(payload);
    const { id } = payload as { id: NodeId };
    const before = env.stored(id);
    if (before === undefined) return run(payload);
    const from = before.pose;
    run(payload);
    const after = env.stored(id);
    if (after) noteSet(id, from, after.pose);
  }

  const wrap = poseOpWrappers<TPose>(collecting, reportSet, noteAdded, seeOff);

  const reports = reportQueue(pending, removals, listeners.emit);
  env.changes.subscribe(reports.flush);

  return {
    subscribe: listeners.subscribe,
    afterEdit(fn) {
      reports.close();
      const label = editLabel;
      const via = editVia;
      editLabel = null;
      try {
        fn();
      } finally {
        editLabel = label;
        editVia = via;
      }
    },
    savepoint() {
      if (!pending.size && !removals.held()) return clear;
      const previous = pending.size ? [...pending.values()].map((write) => ({ ...write })) : undefined;
      const restoreRemovals = removals.savepoint();
      return () => {
        pending.clear();
        if (previous) for (const write of previous) pending.set(write.id, write);
        restoreRemovals();
      };
    },
    labeled(label, via, fn) {
      if (editLabel !== null) return fn();
      editLabel = label;
      editVia = via;
      try {
        return fn();
      } finally {
        editLabel = null;
      }
    },
    label(label, via) {
      if (editLabel !== null) return false;
      editLabel = label;
      editVia = via;
      return true;
    },
    unlabel() {
      editLabel = null;
    },
    replaying(direction, fn) {
      const previous = replayDirection;
      return around(fn, () => { replayDirection = direction; }, () => { replayDirection = previous; });
    },
    layout: (fn) => around(fn, () => { layouts++; }, () => { layouts--; }),
    quiet: (fn) => around(fn, () => { quiets++; }, () => { quiets--; }),
    reporting: (register) => (kind, handler) => register(kind, getOwn(wrap, kind)?.(handler) ?? handler),
  };
}
