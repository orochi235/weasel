/** Where each cluster sits along the main chain, and the sequence a cluster's title drags it along. */
import type { Vec2 } from '@weasel-js/core';
import { maxOf, minOf, rectContainsPoint, type Rect } from '@weasel-js/geom';
import { clusterLabelIdOf } from '../dataClusters';
import { slotsAlong, type ReorderItem, type ReorderSlots } from '../reorder';
import type { ReorderSource } from './editorReorder';
import { clusterContents, clusterDepth, clusterMembers, clusterParents } from './clusterEdit';
import { mainChain } from './mainChain';
import type { EffectDoc, EffectPipeline } from './types';

/** The chain indices a cluster's stages span, both ends included. */
export interface ClusterRun {
  first: number;
  last: number;
}

/**
 * For each cluster with a stage on `chain`, counting the stages of the clusters
 * inside it, the run of chain indices those stages fill; `null` where a
 * stage outside the cluster sits between two of them.
 */
export function clusterRuns(pipeline: EffectPipeline, chain: readonly string[]): Map<string, ClusterRun | null> {
  const at = new Map(chain.map((id, i) => [id, i]));
  const doc = { pipeline, places: {} };
  const runs = new Map<string, ClusterRun | null>();
  for (const g of pipeline.clusters ?? []) {
    const on = [...clusterContents(doc, g.id).stages].flatMap((s) => at.get(s) ?? []);
    if (on.length === 0) continue;
    const first = minOf(on);
    const last = maxOf(on);
    runs.set(g.id, last - first + 1 === on.length ? { first, last } : null);
  }
  return runs;
}

/** The band across a cluster's box from its top edge to the top of its highest
 *  member: its title row, or the top padding where it has no title. */
export function clusterGripOf(doc: EffectDoc, cluster: string, boxOf: ReorderSource['boxOf']): Rect | undefined {
  const box = boxOf(cluster);
  const members = clusterMembers(doc.pipeline, cluster);
  const tops = members.flatMap((m) => boxOf(m)?.y ?? []);
  if (box === undefined || tops.length === 0) return undefined;
  const height = minOf(tops) - box.y;
  return height > 0 ? { x: box.x, y: box.y, width: box.width, height } : undefined;
}

/** The stages a unit of a sequence stands for: a stage itself, or every stage inside a cluster. */
export function unitStages(doc: EffectDoc, unit: string): Set<string> {
  return doc.pipeline.clusters?.some((g) => g.id === unit) ? clusterContents(doc, unit).stages : new Set([unit]);
}

const parentsOf = (doc: EffectDoc): Map<string, string> => clusterParents(doc.pipeline);

/** The innermost cluster whose grip holds `at`, of those `among` admits. */
export function clusterAt(doc: EffectDoc, boxOf: ReorderSource['boxOf'], at: Vec2, among: (cluster: string) => boolean = () => true): string | undefined {
  const parent = parentsOf(doc);
  const depth = (id: string): number => clusterDepth(parent, id);
  const held = (doc.pipeline.clusters ?? []).filter((g) => {
    const grip = among(g.id) ? clusterGripOf(doc, g.id, boxOf) : undefined;
    return grip !== undefined && rectContainsPoint(grip, at.x, at.y);
  });
  return held.sort((a, b) => depth(b.id) - depth(a.id))[0]?.id;
}

/**
 * The sequence a press at `at` drags a cluster along: the cluster {@link clusterAt}
 * picks of those whole on the main chain, among the direct members of its
 * parent, or the top level, that have stages on the drawn order. A cluster carries everything inside it and its
 * label; a stage is never picked up. `null` off every such grip.
 */
export function clusterSlotsAt(source: ReorderSource, at: Vec2): ReorderSlots | null {
  const { doc, order, boxOf } = source;
  if (order === undefined) return null;
  const runs = clusterRuns(doc.pipeline, mainChain(doc.pipeline));
  const held = clusterAt(doc, boxOf, at, (g) => runs.get(g) != null);
  return held === undefined ? null : clusterSlotsFor(source, held);
}

/** The current sequence containing the cluster whose title was pressed. */
export function clusterSlotsFor(source: ReorderSource, held: string): ReorderSlots | null {
  const { doc, order, boxOf } = source;
  const clusters = doc.pipeline.clusters ?? [];
  if (order === undefined || !clusters.some((g) => g.id === held)) return null;
  const parent = parentsOf(doc);
  const up = parent.get(held);
  const siblings = up !== undefined
    ? clusterMembers(doc.pipeline, up)
    : [...clusters, ...doc.pipeline.stages].flatMap((u) => (parent.has(u.id) ? [] : [u.id]));
  const drawnAt = new Map(order.items.map((i, k) => [i.id, k]));
  const placed = siblings.flatMap((id) => {
    const drawn = [...unitStages(doc, id)].flatMap((s) => drawnAt.get(s) ?? []);
    const bounds = boxOf(id);
    return drawn.length === 0 || bounds === undefined ? [] : [{ id, bounds, first: minOf(drawn) }];
  }).sort((a, b) => a.first - b.first);
  const isCluster = new Set(clusters.map((g) => g.id));
  const items: ReorderItem[] = placed.map(({ id, bounds }) => {
    if (!isCluster.has(id)) return { id, bounds, grip: null };
    const inside = clusterContents(doc, id);
    const carries = [...inside.clusters, ...inside.stages, ...[...inside.clusters].map(clusterLabelIdOf)];
    return { id, bounds, grip: clusterGripOf(doc, id, boxOf) ?? null, carries };
  });
  return items.length < 2 || !items.some((i) => i.id === held && i.grip != null) ? null
    : { ...slotsAlong(order.axis, items), picked: held, ...(up === undefined ? {} : { sequence: up }) };
}
