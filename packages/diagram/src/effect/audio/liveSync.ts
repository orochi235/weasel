/** How a live runner edits its graph to follow a plan, and names the stages an edit failed. */
import type { AudioGraph, GraphNodeDef, GraphPatch } from '@weasel-js/audio';
import { getOwn, setOwn } from '@weasel-js/registry';
import { diffPlans } from './patches';
import { edgeKey, type LivePlan, type PlanEdge, type PlanNode } from './plan';

export const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

const idsOf = (p: GraphPatch): string[] =>
  'id' in p ? [p.id] : [p.from, ...('node' in p.to ? [p.to.node] : [])];

/** The stage a failed structural patch names: the one whose id the error message quotes. */
const failingStage = (patches: readonly GraphPatch[], message: string): string | undefined =>
  patches.flatMap(idsOf).find((id) => message.includes(`"${id}"`));

export const sameErrors = (a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>): boolean => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && a[k] === b[k]);
};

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

/** `plan` without the nodes in `drop`, the edges touching them, and the edges `cut` names by `edgeKey`. */
function prune(plan: LivePlan, drop: ReadonlySet<string>, cut: ReadonlySet<string>): LivePlan {
  const touches = (e: PlanEdge) => drop.has(e.from) || ('node' in e.to && drop.has(e.to.node));
  return {
    nodes: Object.fromEntries(Object.entries(plan.nodes).filter(([id]) => !drop.has(id))),
    edges: plan.edges.filter((e) => !touches(e) && !cut.has(edgeKey(e))),
    errors: plan.errors,
  };
}

/**
 * `planned` less what cannot go in the graph: a node whose `build` throws, and an edge into a port
 * its node lacks, by the defs built here or, for a node kept, by `ports`. Each is put in `errors`
 * under its stage, and the defs built are returned for the patches to use.
 */
function buildablePlan(
  from: LivePlan, planned: LivePlan, build: (node: PlanNode) => GraphNodeDef,
  ports: ReadonlyMap<string, ReadonlySet<string>>, errors: Record<string, string>,
): { next: LivePlan; defs: Map<string, GraphNodeDef> } {
  const defs = new Map<string, GraphNodeDef>();
  const failed = new Set<string>();
  diffPlans(from, planned, (id, n) => {
    try {
      defs.set(id, build(n));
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
  return { next: failed.size > 0 || cut.size > 0 ? prune(planned, failed, cut) : planned, defs };
}

/**
 * Applies the structural patches, and whether they landed: a batch the graph refuses changes nothing,
 * and one that passes its check lands though a source in it fails to start. `broken` is the stage
 * named by a batch that landed and threw, with its message.
 */
function applyStructure(
  graph: AudioGraph, structural: readonly GraphPatch[], errors: Record<string, string>,
): { landed: boolean; broken?: [string, string] } {
  if (structural.length === 0) return { landed: true };
  const fail = (err: unknown) => {
    const message = messageOf(err);
    const id = failingStage(structural, message);
    if (id !== undefined) setOwn(errors, id, message);
    console.warn(`@weasel-js/diagram: audio graph edit failed: ${message}`);
    return id === undefined ? undefined : [id, message] as [string, string];
  };
  try {
    graph.check(structural);
  } catch (err) {
    fail(err);
    return { landed: false };
  }
  try {
    graph.apply(structural);
  } catch (err) {
    const broken = fail(err);
    return broken === undefined ? { landed: true } : { landed: true, broken };
  }
  return { landed: true };
}

/** What a sync edits besides the graph: the input ports of each node in it, and the stages a landed edit left broken. */
export interface GraphBook {
  graph: AudioGraph;
  ports: Map<string, ReadonlySet<string>>;
  /** Stages a landed structural edit left broken, by message, until a later one naming them lands. */
  broken: Map<string, string>;
  /** Stages in `broken` because their source failed to start, until the next play or reset. */
  startFailed: Set<string>;
}

/**
 * Brings `book.graph` from `from` to `planned`. Structure goes first in its own apply; a throw from the sets means
 * structure landed. Returns the plan the graph now holds, the errors by stage, and the nodes it removed.
 */
export function syncGraph(
  book: GraphBook, from: LivePlan, planned: LivePlan, build: (node: PlanNode) => GraphNodeDef,
): { plan: LivePlan; errors: Record<string, string>; removed: string[] } {
  const { graph, ports, broken } = book;
  const merged: Record<string, string> = { ...planned.errors };
  const { next, defs } = buildablePlan(from, planned, build, ports, merged);
  const patches = diffPlans(from, next, (id) => defs.get(id)!);
  const structural = patches.filter((p) => p.kind !== 'set');
  const applied = applyStructure(graph, structural, merged);
  const { landed } = applied;
  if (!landed) for (const def of defs.values()) def.dispose?.();
  if (landed) {
    for (const id of structural.flatMap(idsOf)) broken.delete(id);
    for (const id of broken.keys()) if (!Object.hasOwn(next.nodes, id)) broken.delete(id);
    if (applied.broken) broken.set(...applied.broken);
  }
  for (const [id, message] of broken) if (!Object.hasOwn(merged, id)) setOwn(merged, id, message);
  // A refused batch changed nothing, so the writes to nodes it would not have added, removed or replaced still go.
  const rebuilt = new Set(landed ? [] : structural.flatMap((p) => (p.kind === 'add' || p.kind === 'remove' || p.kind === 'replace' ? [p.id] : [])));
  const sets = patches.filter((p): p is SetPatch => p.kind === 'set' && !rebuilt.has(p.id));
  const plan = unset(from, landed ? next : withLevels(from, next, sets), applySets(graph, sets, merged));
  if (landed) {
    for (const id of ports.keys()) if (!Object.hasOwn(next.nodes, id)) ports.delete(id);
    for (const [id, def] of defs) ports.set(id, new Set(Object.keys(def.inputs)));
  }
  const removed = landed ? structural.flatMap((p) => (p.kind === 'remove' ? [p.id] : [])) : [];
  return { plan, errors: merged, removed };
}

/** Starts `graph`, and returns what its start threw. A start that throws has started every other source, so the
 *  graph plays; the stage of `ids` its message names goes in `broken` and `failed`. */
export function startGraph(graph: AudioGraph, ids: readonly string[], broken: Map<string, string>, failed: Set<string>): unknown {
  try {
    graph.start();
    return undefined;
  } catch (err) {
    const message = messageOf(err);
    const id = ids.find((n) => message.includes(`"${n}"`));
    if (id !== undefined) {
      broken.set(id, message);
      failed.add(id);
    }
    return err;
  }
}
