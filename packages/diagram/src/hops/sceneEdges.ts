/**
 * A scene's connectors as line jumps read them: each one's route before any
 * hop, and the data write that stores its hops.
 */
import { AUTO_POSE_DESCRIPTOR, documentPose, type DerivedDep, type AnyScene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { Point as Vec2 } from '@weasel-js/geom';
import { drawnEdgeRouter, type EdgeRouteOptions } from '../edge';
import { diagramEdgeOf, type DiagramEdge } from '../edgeTrait';
import type { EdgeHop } from './types';
import { sameList } from '@weasel-js/registry';
import * as coreOps from '@weasel-js/core/ops';

export type { AnyScene };
export type SceneNode = ReturnType<AnyScene['renderOrderNodes']>[number];

/** A connector: its node and the ids of its two ends. */
export interface SceneEdge {
  node: SceneNode;
  trait: DiagramEdge;
  ends: readonly [string, string];
}

/** Every connector in `scene`, in render order. */
export function sceneEdges(scene: AnyScene): SceneEdge[] {
  const out: SceneEdge[] = [];
  for (const node of scene.renderOrderNodes()) {
    const trait = diagramEdgeOf(node);
    const ends = node.dependsOn;
    if (trait === null || !Array.isArray(ends) || ends.length !== 2) continue;
    out.push({ node, trait, ends: [ends[0]!, ends[1]!] });
  }
  return out;
}

/** A function from a connector to the points it is routed through, as its
 *  `derivePath` routes it before drawing any hop (by `opts` where that path
 *  is not one `edgeDerivePath` made); null where it draws nothing,
 *  and for a connector split across pages: its stubs are shorter than a hop's
 *  clearance from their ends, and the run between them is not drawn. */
export function edgePolylines<TPose>(scene: AnyScene, opts: EdgeRouteOptions<TPose> = {}): (edge: SceneEdge) => Vec2[] | null {
  const route = drawnEdgeRouter<unknown>({ poseDescriptor: AUTO_POSE_DESCRIPTOR, ...(opts as EdgeRouteOptions<unknown>) });
  const dep = (id: string): DerivedDep<unknown> | undefined => {
    const node = scene.get(id as never);
    return node === undefined ? undefined : ({ node, pose: documentPose(scene, node as never), path: null } as DerivedDep<unknown>);
  };
  return (edge) => {
    const routed = route(edge.node, [dep(edge.ends[0]), dep(edge.ends[1])]);
    const points = routed?.stubs === undefined ? routed?.points : undefined;
    return points === undefined || points.length < 2 ? null : [...points];
  };
}

/** Whether `hit` holds for anything `id`'s pose is read from: it, a node it
 *  sits in, or a node either derives its pose from, and so on up. */
function readsFrom(
  scene: AnyScene,
  id: string,
  hit: (id: string, node: SceneNode | undefined) => boolean,
  seen = new Set<string>(),
): boolean {
  for (let at: string | null | undefined = id; at != null; at = scene.get(at as never)?.parent) {
    if (seen.has(at)) return false;
    seen.add(at);
    const node = scene.get(at as never);
    if (hit(at, node)) return true;
    if (node?.derivePose === undefined) continue;
    const deps = node.dependsOn === 'children' ? (node.children ?? []) : (node.dependsOn ?? []);
    if (deps.some((dep) => readsFrom(scene, dep, hit, seen))) return true;
  }
  return false;
}

/** Whether `id` moves when `ids` do: it, or a node it sits in, is in `ids`, or
 *  derives its pose from a node that moves with them. */
export const movesWith = (scene: AnyScene, id: string, ids: { has(id: string): boolean }): boolean =>
  readsFrom(scene, id, (at) => ids.has(at));

/** Whether either end of `edge` is placed by some container's list of
 *  children, so a child leaving it or changing order may move that end. */
export const placedByChildren = (scene: AnyScene, edge: SceneEdge): boolean =>
  edge.ends.some((end) => readsFrom(scene, end, (_, node) => node?.derivePose !== undefined && node.dependsOn === 'children'));

/** Whether `edge` may be rerouted when `ids` change or move: it is among
 *  them, or either end moves with them. */
export function reroutedBy(scene: AnyScene, edge: SceneEdge, ids: { has(id: string): boolean }): boolean {
  return ids.has(edge.node.id) || edge.ends.some((end) => movesWith(scene, end, ids));
}

/** `data` with its edge trait holding `hops`, or none when the list is empty. */
export function withHopsData(data: unknown, trait: DiagramEdge, hops: readonly EdgeHop[]): Record<string, unknown> {
  const { hops: _h, ...rest } = trait;
  return { ...(data as Record<string, unknown>), diagram: hops.length === 0 ? rest : { ...rest, hops } };
}

const sameHop = (a: EdgeHop, b: EdgeHop): boolean =>
  a.at.x === b.at.x && a.at.y === b.at.y && a.r === b.r && sameList(a.over, b.over);

/** The data writes that store `hops` on their connectors, skipping any unchanged or locked. */
export function hopDataOps(scene: AnyScene, hops: ReadonlyMap<string, readonly EdgeHop[]>): Op[] {
  const ops: Op[] = [];
  for (const [id, list] of hops) {
    const node = scene.get(id as never);
    const trait = node === undefined ? null : diagramEdgeOf(node);
    if (node === undefined || trait === null || scene.isLocked(id as never)) continue;
    const had = trait.hops ?? [];
    if (had.length === list.length && had.every((h, i) => sameHop(h, list[i]!))) continue;
    ops.push(coreOps.setData({ id, from: node.data, to: withHopsData(node.data, trait, list), label: 'Line jumps' }));
  }
  return ops;
}
