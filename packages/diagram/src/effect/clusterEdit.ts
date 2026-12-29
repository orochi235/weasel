/** Edits to a pipeline's clusters: what each holds, its label, and its box under `nodeGraph`. */
import type { Vec2 } from '@weasel-js/core/math';
import { freshId, getOwn } from '@weasel-js/registry';
import type { DiagramLabel } from '../labelTrait';
import type { EffectDoc, EffectCluster, EffectPipeline } from './types';
import type { Rect } from '@weasel-js/geom';
import { claimClusters } from '../clusterTree';
import { sceneIdsOf } from './sceneIds';
import { uniqueClusters } from './draw';

const clustersOf = (doc: EffectDoc): readonly EffectCluster[] => doc.pipeline.clusters ?? [];

/** `doc` with `clusters`, and only the boxes of clusters still in it. */
function withClusters(doc: EffectDoc, clusters: readonly EffectCluster[], boxes = doc.clusterBoxes): EffectDoc {
  const ids = new Set(clusters.map((g) => g.id));
  const kept = Object.entries(boxes ?? {}).filter(([id]) => ids.has(id));
  const { clusterBoxes: _was, ...rest } = doc;
  return { ...rest, pipeline: { ...doc.pipeline, clusters }, ...(kept.length > 0 ? { clusterBoxes: Object.fromEntries(kept) } : {}) };
}

/**
 * `clusters` without the `gone` members, and without any cluster they leave
 * empty, unless `keep` says to keep it. A cluster empty to begin with stays.
 */
export function pruneClusters(
  clusters: readonly EffectCluster[], gone: ReadonlySet<string>, keep: (id: string) => boolean = () => false,
): EffectCluster[] {
  const out = new Set(gone);
  let left = [...clusters];
  for (;;) {
    const emptied = left.filter((g) => g.members.length > 0 && g.members.every((m) => out.has(m)) && !keep(g.id));
    if (emptied.length === 0) return left.map((g) => ({ ...g, members: g.members.filter((m) => !out.has(m)) }));
    for (const g of emptied) out.add(g.id);
    left = left.filter((g) => !emptied.includes(g));
  }
}

/** Whether cluster `id` has a box of its own, which keeps it when an edit empties it. */
const boxed = (doc: EffectDoc, id: string): boolean => doc.clusterBoxes !== undefined && getOwn(doc.clusterBoxes, id) !== undefined;


const stageIdsOf = (pipeline: EffectPipeline) => new Set(pipeline.stages.map((stage) => stage.id));

function claimsOf(pipeline: EffectPipeline, clusters = uniqueClusters(pipeline)) {
  const stages = stageIdsOf(pipeline);
  return claimClusters(clusters, (id) => stages.has(id));
}

/** The clusters as they are drawn: repeats dropped, and each naming only the members it holds. */
export function settledClusters(pipeline: EffectPipeline) {
  const clusters = uniqueClusters(pipeline);
  const { direct, parentOf } = claimsOf(pipeline, clusters);
  return { clusters: clusters.map((g) => ({ ...g, members: direct.get(g.id) ?? [] })), parentOf };
}

/** Each cluster member's id, mapped to the cluster it is drawn in. */
export function clusterParents(pipeline: EffectPipeline): Map<string, string> {
  return claimsOf(pipeline).parentOf;
}

/** The stages and clusters drawn directly inside cluster `id`, in the order it names them. */
export function clusterMembers(pipeline: EffectPipeline, id: string): readonly string[] {
  return claimsOf(pipeline).direct.get(id) ?? [];
}

/** How many clusters hold `id`, directly or through others, each counted once so a loop of clusters ends. */
export function clusterDepth(parents: ReadonlyMap<string, string>, id: string): number {
  const seen = new Set<string>();
  for (let at = parents.get(id); at !== undefined && !seen.has(at); at = parents.get(at)) seen.add(at);
  return seen.size;
}

/** `ids` without repeats, and without any inside another of them, which carries it. */
const outermost = (parents: ReadonlyMap<string, string>, ids: readonly string[]): string[] =>
  [...new Set(ids)].filter((id, _i, all) => !all.some((o) => o !== id && within(parents, id, o)));

/** `cluster` if no stage, cluster, or wire has it, else `cluster-2`, `cluster-3`, … */
export function nextClusterId(p: EffectPipeline): string {
  return freshId('cluster', sceneIdsOf(p), { bare: true, from: 2 });
}

/**
 * Puts `ids`, stages or clusters, in a new cluster whose id is
 * {@link nextClusterId}'s. It nests inside the cluster all of them share, where
 * the first of them was; otherwise it goes at the top level, taking them out
 * of the clusters they were in. One of `ids` inside another goes with it.
 * An id naming no stage or cluster is left out; `doc` itself when none is left.
 */
export function clusterStages(doc: EffectDoc, given: readonly string[], label?: string): EffectDoc {
  const { clusters, parentOf } = settledClusters(doc.pipeline);
  const known = new Set([...doc.pipeline.stages.map((s) => s.id), ...clusters.map((g) => g.id)]);
  const ids = outermost(parentOf, given.filter((m) => known.has(m)));
  const id = nextClusterId(doc.pipeline);
  if (ids.length === 0) return doc;
  const parents = new Set(ids.map((m) => parentOf.get(m)));
  const shared = parents.size === 1 ? [...parents][0] : undefined;
  const taken = new Set(ids);
  const made: EffectCluster = { id, ...(label ? { label } : {}), members: [...ids] };
  const rest = shared === undefined ? pruneClusters(clusters, taken, (g) => boxed(doc, g)) : clusters.map((g) => {
    if (g.id !== shared) return g;
    const at = g.members.findIndex((m) => taken.has(m));
    const members = g.members.filter((m) => !taken.has(m));
    members.splice(at, 0, id);
    return { ...g, members };
  });
  return withClusters(doc, [...rest, made]);
}

/** Dissolves cluster `id`: its members go to its parent cluster, in its place, or to the top level. */
export function dissolveCluster(doc: EffectDoc, id: string): EffectDoc {
  const { clusters } = settledClusters(doc.pipeline);
  const gone = clusters.find((g) => g.id === id);
  if (gone === undefined) return doc;
  const kept = clusters.filter((g) => g.id !== id).map((g) => (g.members.includes(id)
    ? { ...g, members: g.members.flatMap((m) => (m === id ? gone.members : [m])) }
    : g));
  return withClusters(doc, kept);
}

/** Drops clusters `ids` and their boxes, and any cluster that leaves empty. Their members stay where they are drawn. */
export function removeClusters(doc: EffectDoc, ids: readonly string[]): EffectDoc {
  if (ids.length === 0) return doc;
  const gone = new Set(ids);
  return withClusters(doc, pruneClusters(settledClusters(doc.pipeline).clusters, gone).filter((g) => !gone.has(g.id)));
}

/** Sets cluster `id`'s label; an empty one removes it. */
export function renameCluster(doc: EffectDoc, id: string, label: string): EffectDoc {
  return withClusters(doc, clustersOf(doc).map((g) => {
    if (g.id !== id) return g;
    const { label: _was, ...rest } = g;
    return label === '' ? rest : { ...rest, label };
  }));
}

/** Whether `inner` is `outer` or inside it, as the clusters are drawn. */
function within(parent: ReadonlyMap<string, string>, inner: string, outer: string): boolean {
  for (let at: string | undefined = inner; at !== undefined; at = parent.get(at)) if (at === outer) return true;
  return false;
}

/**
 * Moves `ids`, stages or clusters, into cluster `cluster`, or to the top level for
 * `null`, out of the clusters they were in. A cluster left empty goes too unless
 * it has a box. `doc` itself when `cluster` is unknown or inside one of `ids`.
 * One of `ids` inside another goes with it.
 */
export function moveToCluster(doc: EffectDoc, given: readonly string[], cluster: string | null): EffectDoc {
  const { clusters, parentOf } = settledClusters(doc.pipeline);
  const groups = new Set(clusters.map((g) => g.id));
  const stages = stageIdsOf(doc.pipeline);
  if (cluster !== null && (!groups.has(cluster) || given.some((id) => within(parentOf, cluster, id)))) return doc;
  const ids = outermost(parentOf, given.filter((id) => stages.has(id) || groups.has(id)))
    .filter((id) => (parentOf.get(id) ?? null) !== cluster);
  if (ids.length === 0) return doc;
  const moving = new Set(ids);
  const left = pruneClusters(clusters, moving, (id) => id === cluster || boxed(doc, id));
  const placed = cluster === null ? left : left.map((g) => (g.id === cluster ? { ...g, members: [...g.members, ...ids] } : g));
  return withClusters(doc, placed);
}

/** Sets cluster `id`'s box under `nodeGraph`; `null` has it fit its members again. */
export function setClusterBox(doc: EffectDoc, id: string, box: Rect | null): EffectDoc {
  const { [id]: _was, ...rest } = doc.clusterBoxes ?? {};
  return withClusters(doc, clustersOf(doc), box === null ? rest : { ...rest, [id]: { x: box.x, y: box.y, width: box.width, height: box.height } });
}

/** Cluster `id` and every stage and cluster drawn inside it. */
export function clusterContents(doc: EffectDoc, id: string): { stages: Set<string>; clusters: Set<string> } {
  const { direct } = claimsOf(doc.pipeline);
  const out = { stages: new Set<string>(), clusters: new Set<string>() };
  const visit = (g: string) => {
    if (out.clusters.has(g)) return;
    out.clusters.add(g);
    for (const m of direct.get(g)!) {
      if (direct.has(m)) visit(m);
      else out.stages.add(m);
    }
  };
  if (direct.has(id)) visit(id);
  return out;
}

/** `doc` with every cluster of `clusterContents(doc, id)` that holds no stage at any depth and has no box given the one
 *  `boxOf` says it was drawn at: nothing inside it says where it is, so `moveCluster` would have nothing to move. */
export function pinEmptyClusters(doc: EffectDoc, id: string, boxOf: (id: string) => Rect | undefined): EffectDoc {
  let next = doc;
  for (const g of clusterContents(doc, id).clusters) {
    if (boxed(doc, g) || clusterContents(doc, g).stages.size > 0) continue;
    const box = boxOf(g);
    if (box !== undefined) next = setClusterBox(next, g, box);
  }
  return next;
}

/** `label` with the world points it holds moved by `by`: the one it sits at, and the one a reset puts back. */
function movedLabel(label: DiagramLabel, by: (p: Vec2) => Vec2): DiagramLabel {
  return {
    ...label,
    ...(typeof label.at === 'object' ? { at: { ...label.at, near: by(label.at.near) } } : {}),
    ...(label.draggedFrom !== undefined ? { draggedFrom: movedLabel(label.draggedFrom, by) } : {}),
  };
}

/** Moves the boxes and pinned stages a cluster carries. */
export function moveClusterGeometry(doc: EffectDoc, id: string, offset: Vec2): EffectDoc {
  const { stages, clusters } = clusterContents(doc, id);
  const places = Object.fromEntries(Object.entries(doc.places).map(([s, p]) => [s, stages.has(s) ? shifted(p, offset) : p]));
  const boxes = doc.clusterBoxes === undefined ? undefined
    : Object.fromEntries(Object.entries(doc.clusterBoxes).map(([g, b]) => [g, clusters.has(g) ? { ...b, ...shifted(b, offset) } : b]));
  return { ...doc, places, ...(boxes !== undefined ? { clusterBoxes: boxes } : {}) };
}

const shifted = (p: Vec2, by: Vec2): Vec2 => ({ x: p.x + by.x, y: p.y + by.y });

/** Translates each wire's authored world-space route and label points by its shared endpoint motion. */
export function moveWireGeometry(doc: EffectDoc, offsetOf: (from: string, to: string) => Vec2 | undefined): EffectDoc {
  if (doc.routes === undefined && doc.labels === undefined) return doc;
  const offsets = new Map<string, Vec2>();
  for (const { id, from, to } of doc.pipeline.wires) {
    if (id === undefined) continue;
    const offset = offsetOf(from.stage, to.stage);
    if (offset !== undefined && (offset.x !== 0 || offset.y !== 0)) offsets.set(id, offset);
  }
  if (offsets.size === 0) return doc;
  const routes = doc.routes === undefined ? undefined
    : Object.fromEntries(Object.entries(doc.routes).map(([id, route]) => {
      const offset = offsets.get(id);
      return [id, offset === undefined ? route : route.map((point) => shifted(point, offset))];
    }));
  const labels = doc.labels === undefined ? undefined
    : Object.fromEntries(Object.entries(doc.labels).map(([id, label]) => {
      const offset = offsets.get(id);
      return [id, offset === undefined ? label : movedLabel(label, (point) => shifted(point, offset))];
    }));
  return { ...doc, ...(routes !== undefined ? { routes } : {}), ...(labels !== undefined ? { labels } : {}) };
}

/**
 * Moves a cluster's pinned stages and boxes, along with the routes and world-space label points of its inner wires.
 * A stage with no place or an empty cluster with no box stays where layout puts it.
 */
export function moveCluster(doc: EffectDoc, id: string, offset: Vec2): EffectDoc {
  const { stages } = clusterContents(doc, id);
  return moveWireGeometry(moveClusterGeometry(doc, id, offset), (from, to) =>
    stages.has(from) && stages.has(to) ? offset : undefined);
}
