/**
 * Line jumps for a data-backed diagram: the specs `diagramScene` builds, with
 * each edge carrying the hops it makes over the edges drawn before it. The hops
 * derive from the specs, so they live there and are never reported back.
 */
import { RIGID_POSE_COMPOSITION, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { Point as Vec2 } from '@weasel-js/geom';
import { drawnEdgeRouter } from '../edge';
import { diagramEdgeOf } from '../edgeTrait';
import type { DiagramSpec } from '../dataTypes';
import { edgeHops } from './crossings';
import { withHopsData } from './sceneEdges';
import { specDeps, specRenderOrder, specWorldPoses } from '../specWorld';

/** How {@link createSpecHops} reads its specs: the composition their poses are stored under, which must be the one
 *  `diagramScene` was given. Default {@link RIGID_POSE_COMPOSITION}, as there. */
export interface SpecHopsOptions {
  composition?: PoseComposition<RectPose>;
}

/** A function from specs to the same specs with every edge's hops of radius
 *  `r`, each edge hopping those the scene draws before it.
 *  The specs keep their order. An edge split across pages,
 *  or hidden itself or by a spec it sits in, takes no part. */
export function createSpecHops(r: number, options: SpecHopsOptions = {}): (specs: readonly DiagramSpec[]) => DiagramSpec[] {
  const { composition = RIGID_POSE_COMPOSITION } = options;
  const route = drawnEdgeRouter<RectPose>();
  return (specs) => {
    const dep = specDeps(specs, specWorldPoses(specs, composition));
    const byId = new Map(specs.map((spec) => [spec.id as string, spec]));
    const hidden = (spec: DiagramSpec): boolean => {
      for (let at: DiagramSpec | undefined = spec, n = 0; at !== undefined && n <= specs.length; at = byId.get(at.parent as string), n++) {
        if (at.hidden === true) return true;
      }
      return false;
    };
    const polylines = new Map<string, Vec2[]>();
    const order: string[] = [];
    for (const spec of specRenderOrder(specs)) {
      const ends = spec.dependsOn;
      if (diagramEdgeOf(spec) === null || !Array.isArray(ends) || ends.length !== 2 || hidden(spec)) continue;
      const routed = route(spec, [dep(ends[0]), dep(ends[1])]);
      const points = routed?.stubs === undefined ? routed?.points : undefined;
      if (points === undefined || points.length < 2) continue;
      polylines.set(spec.id as string, [...points]);
      order.push(spec.id as string);
    }
    const hops = edgeHops(polylines, order, r);
    return specs.map((spec) => {
      const trait = diagramEdgeOf(spec);
      const list = hops.get(spec.id as string) ?? [];
      if (trait === null || (list.length === 0 && trait.hops === undefined)) return spec;
      return { ...spec, data: withHopsData(spec.data, trait, list) as DiagramSpec['data'] };
    });
  };
}
