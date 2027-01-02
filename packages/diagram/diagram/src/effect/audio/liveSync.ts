/** How a live runner edits its graph to follow a plan, and names the stages an edit failed. */
import type { AudioGraph, GraphNodeDef, GraphPatch } from '@weasel-js/audio';
import { getOwn, setOwn } from '@weasel-js/registry';
import { diffPlans } from './patches';
import { edgeKey, type LivePlan, type PlanNode } from './plan';
import { drainStarts, messageOf, withStartSink, type HookSink, type StartSink } from './startSink';

const idsOf = (p: GraphPatch): string[] =>
  'id' in p ? [p.id] : [p.from, ...('node' in p.to ? [p.to.node] : [])];

/** The nodes `patches` add, remove or replace: an edge's ends are left as they were. */
const nodesOf = (patches: readonly GraphPatch[]): string[] =>
  patches.flatMap((p) => (p.kind === 'add' || p.kind === 'remove' || p.kind === 'replace' ? [p.id] : []));

/** The stage a failed structural patch names: the one whose id the error message quotes. */
const failingStage = (patches: readonly GraphPatch[], message: string): string | undefined =>
  patches.flatMap(idsOf).find((id) => message.includes(`"${id}"`));

type SetPatch = Extract<GraphPatch, { kind: 'set' }>;

/** Applies the param writes one at a time, so each failing stage is named and every other write lands once:
 *  a graph's `apply` runs the rest of a batch past a failed write, so a retry would send them twice.
 *  Returns the writes that failed. */
function applySets(graph: AudioGraph, sets: readonly SetPatch[], failures: Record<string, string>): SetPatch[] {
  const failed = sets.filter((p) => {
    try {
      graph.apply([p]);
      return false;
    } catch (one) {
      setOwn(failures, p.id, messageOf(one));
      return true;
    }
  });
  if (failed.length > 0) console.warn(`@weasel-js/diagram: audio graph edit failed: ${getOwn(failures, failed[0]!.id)}`);
  return failed;
}

/** `next` with each failed write's level put back to what `from` holds, so the next diff sends it again. */
function unset(from: LivePlan, next: LivePlan, failed: readonly SetPatch[]): LivePlan {
  if (failed.length === 0) return next;
  const nodes = { ...next.nodes };
  for (const p of failed) {
    const node = getOwn(nodes, p.id)!;
    const levels: Record<string, number> = { ...node.levels };
    const was = getOwn(from.nodes, p.id)?.levels;
    const held = was === undefined ? undefined : getOwn(was, p.param);
    if (held === undefined) delete levels[p.param];
    else setOwn(levels, p.param, held);
    setOwn(nodes, p.id, { ...node, levels });
  }
  return { ...next, nodes };
}

/** `from` with the levels `next` gives each node `sets` writes to. */
function withLevels(from: LivePlan, next: LivePlan, sets: readonly SetPatch[]): LivePlan {
  if (sets.length === 0) return from;
  const nodes = { ...from.nodes };
  for (const { id } of sets) setOwn(nodes, id, { ...getOwn(from.nodes, id)!, levels: getOwn(next.nodes, id)!.levels });
  return { ...from, nodes };
}

/** `plan` without the nodes in `drop`, the edges touching them, and the edges `cut` names by `edgeKey`; with `unfed`,
 *  also without each node all of whose incoming edges went, as planning leaves out a stage nothing feeds. */
function prune(plan: LivePlan, drop: ReadonlySet<string>, cut: ReadonlySet<string>, unfed = false): LivePlan {
  const fed = new Set(plan.edges.flatMap((e) => ('node' in e.to ? [e.to.node] : [])));
  const gone = new Set(drop);
  let edges = plan.edges.filter((e) => !cut.has(edgeKey(e)));
  for (let size = -1; size !== gone.size;) {
    size = gone.size;
    edges = edges.filter((e) => !gone.has(e.from) && !('node' in e.to && gone.has(e.to.node)));
    const still = new Set(edges.flatMap((e) => ('node' in e.to ? [e.to.node] : [])));
    if (unfed) for (const id of fed) if (!still.has(id)) gone.add(id);
  }
  return {
    nodes: Object.fromEntries(Object.entries(plan.nodes).filter(([id]) => !gone.has(id))),
    edges,
    errors: plan.errors,
  };
}

const HELD = 'the stage\'s factory returned a node already in the graph or given to another stage';

/**
 * `planned` less what cannot go in the graph: a node whose `build` throws, an edge into a port its node lacks, by
 * the defs built here or, for a node kept, by `ports`, and what only those fed. Each is put in `errors` under its
 * stage, and the defs built for the nodes left are returned for the patches to use, with what `build` returned for
 * each; a def built for a node left out is disposed. A build that returns a def the graph was handed before, or
 * one this batch already gave another stage, is an error too, and the node stays as `from` has it.
 */
function buildablePlan(
  from: LivePlan, planned: LivePlan, build: (node: PlanNode) => GraphNodeDef,
  book: GraphBook, errors: Record<string, string>,
): { next: LivePlan; defs: Map<string, GraphNodeDef>; raws: Map<string, GraphNodeDef> } {
  const { ports } = book;
  const defs = new Map<string, GraphNodeDef>();
  const raws = new Map<string, GraphNodeDef>();
  const claimed = new Set<GraphNodeDef>();
  const failed = new Set<string>();
  const kept = new Map<string, PlanNode>();
  diffPlans(from, planned, (id, n) => {
    try {
      const raw = build(n);
      const was = getOwn(from.nodes, id);
      // A def another stage holds is never wrapped or disposed here: that stage owns it.
      if (book.owned.has(raw) || claimed.has(raw)) {
        setOwn(errors, id, HELD);
        if (was?.type === n.type) kept.set(id, was);
        else failed.add(id);
      } else {
        claimed.add(raw);
        raws.set(id, raw);
        defs.set(id, withStartSink(id, raw, book.starts, book.hooks));
      }
    } catch (err) {
      failed.add(id);
      setOwn(errors, id, messageOf(err));
    }
    return defs.get(id)!;
  });
  const cut = new Set<string>();
  for (const e of planned.edges) {
    if (!('node' in e.to) || failed.has(e.to.node) || failed.has(e.from)) continue;
    const def = defs.get(e.to.node);
    const has = def !== undefined ? Object.hasOwn(def.inputs, e.to.port) : ports.get(e.to.node)?.has(e.to.port);
    if (has !== false) continue;
    cut.add(edgeKey(e));
    setOwn(errors, e.to.node, `no input port "${e.to.port}"`);
  }
  // A kept node is pruned as any other once nothing feeds it.
  const whole = kept.size === 0 ? planned : { ...planned, nodes: { ...planned.nodes, ...Object.fromEntries(kept) } };
  const next = failed.size > 0 || cut.size > 0 ? prune(whole, failed, cut, true) : whole;
  const dropped = [...defs.keys()].filter((id) => !Object.hasOwn(next.nodes, id));
  releaseDefs(dropped.map((id) => defs.get(id)!));
  for (const id of dropped) {
    defs.delete(id);
    raws.delete(id);
  }
  return { next, defs, raws };
}

/** What became of a structural batch the graph's check passed, patch by patch. */
interface Applied {
  /** Each stage a source's start threw for, by message: the patch that started it landed. */
  broken: Map<string, string>;
  /** Adds the graph lacks after they threw: they did not land. */
  missing: Set<string>;
  /** Replaces whose new def could not be wired in: the graph holds no node of theirs that the plan can count on. */
  unswapped: Set<string>;
  /** Connections, by `edgeKey`, the graph dropped when they could not be wired. */
  unwired: Set<string>;
}

/**
 * Applies the structural patches, and whether they landed: a batch the graph's check refuses changes nothing, and its
 * error names the stage whose id it quotes. One that passes is applied a patch at a time, each settled by its own
 * outcome, every failure's error put in `errors` under its stage. Two throws still count as landed: a source's start,
 * which `starts` names, and a stop or dispose hook of a def on its way out, which `hooks` names.
 */
function applyStructure(
  graph: AudioGraph, structural: readonly GraphPatch[], errors: Record<string, string>, starts: StartSink, hooks: HookSink,
): { landed: false } | ({ landed: true } & Applied) {
  const applied: Applied = { broken: new Map(), missing: new Set(), unswapped: new Set(), unwired: new Set() };
  if (structural.length === 0) return { landed: true, ...applied };
  try {
    graph.check(structural);
  } catch (err) {
    const message = messageOf(err);
    const id = failingStage(structural, message);
    if (id !== undefined) setOwn(errors, id, message);
    console.warn(`@weasel-js/diagram: audio graph edit failed: ${message}`);
    return { landed: false };
  }
  starts.clear();
  // A node that did not land takes its edges with it.
  const gone = (p: GraphPatch) => idsOf(p).some((id) => applied.missing.has(id) || applied.unswapped.has(id));
  for (const p of structural) {
    if ((p.kind === 'connect' || p.kind === 'disconnect') && gone(p)) continue;
    hooks.clear();
    try {
      graph.apply([p]);
    } catch (err) {
      const message = messageOf(err);
      console.warn(`@weasel-js/diagram: audio graph edit failed: ${message}`);
      if (hooks.size > 0 || ((p.kind === 'add' || p.kind === 'replace') && starts.has(p.id))) continue;
      if (p.kind === 'add' && !graph.has(p.id)) applied.missing.add(p.id);
      else if (p.kind === 'replace') applied.unswapped.add(p.id);
      else if (p.kind === 'connect') applied.unwired.add(edgeKey(p));
      else continue;
      setOwn(errors, p.kind === 'connect' && 'node' in p.to ? p.to.node : idsOf(p)[0]!, message);
    }
  }
  drainStarts(starts, applied.broken, new Set());
  return { landed: true, ...applied };
}

/** Disposes each of `defs`, every one tried past a hook that throws, which is warned of. */
function releaseDefs(defs: Iterable<GraphNodeDef>): void {
  for (const def of defs) {
    try {
      def.dispose?.();
    } catch (err) {
      console.warn(`@weasel-js/diagram: disposing an audio node failed: ${messageOf(err)}`);
    }
  }
}

/** What a sync edits besides the graph: the input ports of each node in it, and the stages a landed edit left broken. */
export interface GraphBook {
  graph: AudioGraph;
  ports: Map<string, ReadonlySet<string>>;
  /** Stages a landed structural edit left broken, by message, until a later one naming them lands. */
  broken: Map<string, string>;
  /** Stages in `broken` because their source failed to start, until the next play or reset. */
  startFailed: Set<string>;
  /** What each source threw on its last start, filled by the defs a sync builds. */
  starts: StartSink;
  /** The stages whose def's stop or dispose hook threw, filled by the defs a sync builds. */
  hooks: HookSink;
  /** Every def a stage's factory returned for a batch that landed: one returned again is refused, never disposed. */
  owned: WeakSet<GraphNodeDef>;
}

/** Takes each node a failed replace left out of the graph, so the next sync adds it afresh, warning of a hook that throws. */
function removeUnswapped(graph: AudioGraph, ids: Iterable<string>): void {
  for (const id of ids) {
    try {
      graph.apply([{ kind: 'remove', id }]);
    } catch (err) {
      console.warn(`@weasel-js/diagram: disposing an audio node failed: ${messageOf(err)}`);
    }
  }
}

/**
 * Brings `book.graph` from `from` to `planned`. Structure goes first, a patch at a time; a throw from the sets means
 * structure landed. Returns the plan the graph now holds, the errors by stage, and the nodes it removed.
 */
export function syncGraph(
  book: GraphBook, from: LivePlan, planned: LivePlan, build: (node: PlanNode) => GraphNodeDef,
): { plan: LivePlan; errors: Record<string, string>; removed: string[] } {
  const { graph, ports, broken } = book;
  const merged: Record<string, string> = { ...planned.errors };
  const built = buildablePlan(from, planned, build, book, merged);
  const { defs, raws } = built;
  const patches = diffPlans(from, built.next, (id) => defs.get(id)!);
  const structural = patches.filter((p) => p.kind !== 'set');
  const applied = applyStructure(graph, structural, merged, book.starts, book.hooks);
  const { landed } = applied;
  if (!landed) releaseDefs(defs.values());
  let next = built.next;
  if (applied.landed) {
    // A node that did not land leaves the plan, so the next sync adds it again; so does an edge, to connect it again.
    removeUnswapped(graph, applied.unswapped);
    const dropped = [...applied.missing, ...applied.unswapped];
    releaseDefs(dropped.map((id) => defs.get(id)!));
    for (const id of dropped) {
      defs.delete(id);
      raws.delete(id);
    }
    if (dropped.length > 0 || applied.unwired.size > 0) next = prune(next, new Set(dropped), applied.unwired);
    for (const id of nodesOf(structural)) broken.delete(id);
    for (const id of broken.keys()) if (!Object.hasOwn(next.nodes, id)) broken.delete(id);
    for (const id of book.startFailed) if (!broken.has(id)) book.startFailed.delete(id);
    // A source that failed to start here is started again by the next play, as one that failed on play is.
    for (const [id, message] of applied.broken) {
      broken.set(id, message);
      book.startFailed.add(id);
    }
  }
  for (const [id, message] of broken) if (!Object.hasOwn(merged, id)) setOwn(merged, id, message);
  // A refused batch changed nothing, so the writes to nodes it would not have added, removed or replaced still go.
  const rebuilt = new Set(landed ? [] : nodesOf(structural));
  const sets = patches.filter((p): p is SetPatch => p.kind === 'set' && !rebuilt.has(p.id));
  const plan = unset(from, landed ? next : withLevels(from, next, sets), applySets(graph, sets, merged));
  if (landed) {
    for (const id of ports.keys()) if (!Object.hasOwn(next.nodes, id)) ports.delete(id);
    for (const [id, def] of defs) ports.set(id, new Set(Object.keys(def.inputs)));
    for (const raw of raws.values()) book.owned.add(raw);
  }
  const removed = applied.landed
    ? [...structural.flatMap((p) => (p.kind === 'remove' ? [p.id] : [])), ...applied.unswapped]
    : [];
  return { plan, errors: merged, removed };
}

/** Starts the graph, and returns what its start threw, boxed so a thrown `undefined` is told from success. A start
 *  that throws has started every other source, so the graph plays; each stage whose source threw goes in `broken`
 *  and `startFailed`. */
export function startGraph(book: GraphBook): { error: unknown } | undefined {
  book.starts.clear();
  try {
    book.graph.start();
    return undefined;
  } catch (error) {
    drainStarts(book.starts, book.broken, book.startFailed);
    return { error };
  }
}
