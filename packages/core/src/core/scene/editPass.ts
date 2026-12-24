/**
 * Scene edit passes: functions that hear what a live edit did, once its own
 * mutations and the arrival handler have run, and answer with ops that join
 * the same undo entry.
 *
 * Passes run by ascending order, and each hears the edit's own changes plus
 * every write the passes before it made. A pass still runs once per edit, so
 * none re-triggers itself or another. Undo, redo, and history replays never
 * run passes: they restore an edit whose passes already ran.
 */
import { appendAll } from '@weasel-js/registry';
import type { Op } from 'core/ops/types';
import { unwind } from './boundOps';
import { DECLARED_FIELD_KINDS } from './declaredFieldSetters';
import { NODE_FLAG_KINDS } from './nodeFlags';
import type { ResizeAnchor } from '@weasel-js/routing';
import type { NodeId } from './types';

/** What one live edit did to the scene's nodes, by id. */
export interface SceneEditSummary {
  added: ReadonlySet<NodeId>;
  removed: ReadonlySet<NodeId>;
  posed: ReadonlySet<NodeId>;
  /** The side a resize held, for each posed node whose last pose write in the edit named one (`SetPoseOptions`). */
  poseAnchors: ReadonlyMap<NodeId, ResizeAnchor>;
  /** Nodes that changed parent. A reorder among siblings is not here. */
  reparented: ReadonlySet<NodeId>;
  /** Nodes moved among their siblings, keeping their parent. */
  reordered: ReadonlySet<NodeId>;
  dataChanged: ReadonlySet<NodeId>;
  /** Nodes with a field of their own other than pose and data changed: layer, `dependsOn`, layout, a flag such as
   *  `hidden`, or a declared field such as `clip`. */
  fieldsChanged: ReadonlySet<NodeId>;
  /** The document-value keys (`scene.doc`) set. */
  docChanged: ReadonlySet<string>;
}

/** How `Scene.setPose` writes. */
export interface SetPoseOptions {
  /** The side a resize holds, which the edit summary keeps for a quantize rule. Absent, the top-left. */
  anchor?: ResizeAnchor;
}

/** Where a pass runs among the others. */
export interface SceneEditPassOptions {
  /** Passes run by ascending order, ties in the order they were added.
   *  Default 0. */
  order?: number;
}

/** A scene edit pass: the ops `summary`'s edit also makes, or null for none. */
export type SceneEditPass = (summary: SceneEditSummary) => readonly Op[] | null;

/** The scene's edit-pass member. */
export interface SceneEditPasses {
  /** Add a pass that hears each live edit once its own mutations and the
   *  arrival handler have run, and answers with ops that join the same undo
   *  entry. A bare scene call runs as an edit of its own while any pass is
   *  added. A pass hears what the passes ordered before it wrote, never what
   *  it or a later one writes, and undo, redo, and history replays never run
   *  it. Returns the pass's remover. */
  addEditPass(pass: SceneEditPass, opts?: SceneEditPassOptions): () => void;
}

/** What the passes need from the scene they serve. */
export interface EditPassEnv {
  /** The adapter a pass's ops apply through. */
  adapter(): unknown;
  /** Whether an edit made now is untracked, and so not summarized. */
  untracked(): boolean;
  /** Apply a pass's ops as part of the edit: how many changed something, and
   *  those that wrote outside the scene where no batch will take them back. */
  apply(ops: readonly Op[], adapter: unknown): { applied: number; outer: Op[] };
}

export interface EditPasses {
  /** Add a pass after every one of its order or lower. Returns its remover. */
  add(pass: SceneEditPass, opts?: SceneEditPassOptions): () => void;
  /** Whether any pass is installed. */
  any(): boolean;
  /** Start summarizing an edit when a pass is installed and no enclosing edit
   *  is summarizing already; true when this caller now owns the summary. */
  open(): boolean;
  /** Note what a live kit op is about to write. */
  note(kind: string, payload: unknown): void;
  /** Run every pass in order, each over the summary as it stands at its
   *  turn, applying its ops into that summary; then close it. Answers how
   *  many ops applied and changed something: one reporting `false` or
   *  `'noop'` is not counted. */
  run(): number;
  /** Close the summary with nothing run. */
  abandon(): void;
  /** A copy of the open summary, for `restore` to put back when part of the
   *  edit is reverted; `null` while none is open. */
  mark(): EditPassMark | null;
  /** Put back what `mark` took, while the summary it was taken from is open. */
  restore(mark: EditPassMark | null): void;
  /** An op that runs the passes when it first applies, for the end of an
   *  op-driven edit whose summary the caller owns. */
  op(): Op;
}

/** A copy of an open summary, as {@link EditPasses.mark} takes it. */
export type EditPassMark = Readonly<Collecting>;

interface Collecting {
  /** Ids this edit added that did not exist before it: removing one again leaves no trace in the summary. */
  born: Set<NodeId>;
  added: Set<NodeId>;
  removed: Set<NodeId>;
  posed: Set<NodeId>;
  poseAnchors: Map<NodeId, ResizeAnchor>;
  reparented: Set<NodeId>;
  reordered: Set<NodeId>;
  dataChanged: Set<NodeId>;
  fieldsChanged: Set<NodeId>;
  docChanged: Set<string>;
}

const emptyCollecting = (): Collecting => ({
  born: new Set(), added: new Set(), removed: new Set(), posed: new Set(), poseAnchors: new Map(), reparented: new Set(), reordered: new Set(),
  dataChanged: new Set(), fieldsChanged: new Set(), docChanged: new Set(),
});

/** What a pass hears: `c` as of now, apart from the bookkeeping it is kept by. */
const summaryOf = (c: Collecting): SceneEditSummary => ({
  added: new Set(c.added),
  removed: new Set(c.removed),
  posed: new Set(c.posed),
  poseAnchors: new Map(c.poseAnchors),
  reparented: new Set(c.reparented),
  reordered: new Set(c.reordered),
  dataChanged: new Set(c.dataChanged),
  fieldsChanged: new Set(c.fieldsChanged),
  docChanged: new Set(c.docChanged),
});

const copyOf = (c: Collecting): Collecting => ({
  born: new Set(c.born),
  added: new Set(c.added),
  removed: new Set(c.removed),
  posed: new Set(c.posed),
  poseAnchors: new Map(c.poseAnchors),
  reparented: new Set(c.reparented),
  reordered: new Set(c.reordered),
  dataChanged: new Set(c.dataChanged),
  fieldsChanged: new Set(c.fieldsChanged),
  docChanged: new Set(c.docChanged),
});

/** Refill `into` with `from`'s ids, so every holder of `into` sees the restored summary. */
function refill(into: Collecting, from: Readonly<Collecting>): void {
  const pairs: [Set<unknown>, ReadonlySet<unknown>][] = [
    [into.born, from.born], [into.added, from.added], [into.removed, from.removed], [into.posed, from.posed],
    [into.reparented, from.reparented], [into.reordered, from.reordered], [into.dataChanged, from.dataChanged],
    [into.fieldsChanged, from.fieldsChanged], [into.docChanged, from.docChanged],
  ];
  for (const [set, src] of pairs) {
    set.clear();
    for (const v of src) set.add(v);
  }
}

const NOOP: Op = { name: 'editPass', args: {}, elideNoop: true, apply: () => 'noop', invert: () => NOOP };

/** Ops that set one field of the node named by `id`, other than its pose and data. */
const FIELD_KINDS: ReadonlySet<string> = new Set([
  'kit:setLayer', 'kit:setDependsOn', 'kit:setLayout', ...DECLARED_FIELD_KINDS, ...NODE_FLAG_KINDS,
]);

/** Note one kit op's ids into `into`. */
function noteInto(into: Collecting, kind: string, payload: unknown): void {
  const p = payload as {
    id?: NodeId; key?: string; nodes?: readonly { id: NodeId }[]; fromParent?: NodeId | null; toParent?: NodeId | null; anchor?: ResizeAnchor;
  };
  switch (kind) {
    case 'kit:add': noteAdded(into, p.id!); break;
    case 'kit:remove': for (const n of p.nodes ?? []) noteRemoved(into, n.id); break;
    case 'kit:setPose':
      into.posed.add(p.id!);
      if (p.anchor === undefined) into.poseAnchors.delete(p.id!);
      else into.poseAnchors.set(p.id!, p.anchor);
      break;
    case 'kit:setData': into.dataChanged.add(p.id!); break;
    case 'kit:setDoc': into.docChanged.add(p.key!); break;
    case 'kit:move': (p.fromParent === p.toParent ? into.reordered : into.reparented).add(p.id!); break;
    default: if (FIELD_KINDS.has(kind)) into.fieldsChanged.add(p.id!); break;
  }
}

function noteAdded(into: Collecting, id: NodeId): void {
  if (!into.removed.delete(id)) into.born.add(id);
  into.added.add(id);
}

/** A removed node leaves every list but `removed`, which it joins only if it existed before the edit. */
function noteRemoved(into: Collecting, id: NodeId): void {
  into.added.delete(id);
  into.posed.delete(id);
  into.poseAnchors.delete(id);
  into.reparented.delete(id);
  into.reordered.delete(id);
  into.dataChanged.delete(id);
  into.fieldsChanged.delete(id);
  if (!into.born.delete(id)) into.removed.add(id);
}

export function createEditPasses(env: EditPassEnv): EditPasses {
  /** Sorted by order; equal orders keep the order they were added in. */
  const passes: { pass: SceneEditPass; order: number }[] = [];
  let collecting: Collecting | null = null;

  function run(): number {
    const summary = collecting;
    if (summary === null) return 0;
    let applied = 0;
    const outer: Op[] = [];
    try {
      for (const { pass } of [...passes]) {
        const ops = pass(summaryOf(summary));
        if (ops === null) continue;
        // An op that reports it changed nothing leaves the edit-pass op elidable.
        const done = env.apply(ops, env.adapter());
        applied += done.applied;
        appendAll(outer, done.outer);
      }
    } catch (err) {
      unwind(outer);
      throw err;
    } finally {
      collecting = null;
    }
    return applied;
  }

  return {
    add(pass, opts) {
      const entry = { pass, order: opts?.order ?? 0 };
      const at = passes.findIndex((p) => p.order > entry.order);
      passes.splice(at < 0 ? passes.length : at, 0, entry);
      return () => {
        const i = passes.indexOf(entry);
        if (i >= 0) passes.splice(i, 1);
      };
    },
    any: () => passes.length > 0,
    open() {
      if (collecting !== null || passes.length === 0) return false;
      collecting = emptyCollecting();
      return true;
    },
    note(kind, payload) {
      if (collecting !== null && !env.untracked()) noteInto(collecting, kind, payload);
    },
    run,
    abandon() {
      collecting = null;
    },
    mark: () => (collecting === null ? null : copyOf(collecting)),
    restore(mark) {
      if (mark !== null && collecting !== null) refill(collecting, mark);
    },
    op() {
      return {
        name: 'editPass',
        args: {},
        label: 'Edit pass',
        elideNoop: true,
        apply: () => (run() > 0 ? undefined : 'noop'),
        invert: () => NOOP,
      };
    },
  };
}
