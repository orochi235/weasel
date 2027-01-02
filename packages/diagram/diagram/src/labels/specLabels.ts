/**
 * Label placement for a data-backed diagram: the specs `diagramScene` builds,
 * with each edge label moved off whatever covers it. Placement derives from
 * the specs, so it lives in them and is never reported back to the host.
 */
import { RIGID_POSE_COMPOSITION, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { Point as Vec2 } from '@weasel-js/geom';
import { diagramContainerOf } from '../containers/trait';
import { drawnEdgeRouter } from '../edge';
import { diagramEdgeOf } from '../edgeTrait';
import type { DiagramSpec } from '../dataTypes';
import { diagramClusterOf } from '../clusterBox';
import { diagramLabelOf, type DiagramLabel } from '../labelTrait';
import { diagramNodeOf } from '../trait';
import { specDeps, specWorldPoses } from '../specWorld';
import { placeLabels, type LabelPlacements, type PlaceLabel, type PlaceLabelsInput, type PlaceLabelsOptions, type PlaceRoute } from './place';

const routeOf = drawnEdgeRouter<RectPose>();

/** What placement reads off `specs`: every label moving. */
function inputOf(specs: readonly DiagramSpec[], composition: PoseComposition<RectPose>): PlaceLabelsInput {
  const world = specWorldPoses(specs, composition);
  const dep = specDeps(specs, world);
  const shapes: PlaceLabelsInput['shapes'][number][] = [];
  const routes: PlaceRoute[] = [];
  const labels: PlaceLabel[] = [];
  for (const spec of specs) {
    const id = spec.id as string;
    const ends = Array.isArray(spec.dependsOn) ? spec.dependsOn : [];
    if (diagramEdgeOf(spec) !== null) {
      const route = routeOf(spec, ends.map(dep));

      if (route?.stubs !== undefined) routes.push({ id, points: route.stubs[0], more: [route.stubs[1]] });
      else if (route !== null && route.points.length >= 2) routes.push({ id, points: route.points as Vec2[] });
      continue;
    }
    const placement = diagramLabelOf(spec);
    if (placement !== null) {
      const { width, height, rotation } = world.get(id) ?? spec.pose;
      if (ends[0] !== undefined) labels.push({ id, edge: ends[0] as string, placement,
        size: { width, height, ...(rotation !== undefined ? { rotation } : {}) },
      });
      continue;
    }
    const node = { id, kind: spec.kind, data: spec.data };
    if (spec.derivePose !== undefined || diagramContainerOf(node) !== null || diagramClusterOf(node) !== null || diagramNodeOf(node) === null) continue;
    shapes.push({ id, box: world.get(id) ?? spec.pose });
  }
  return { shapes, routes, labels };
}

const keyOf = (input: PlaceLabelsInput): string => JSON.stringify([
  input.shapes.map((s) => [s.id, s.box.x, s.box.y, s.box.width, s.box.height]),
  input.routes.map((r) => [r.id, [r.points, ...(r.more ?? [])].map((run) => run.flatMap((p) => [p.x, p.y]))]),
  // Every field of the trait but a moving label's `placed`, which placement writes and never reads. A fixed
  // label (`dodge: false`) stands at its `placed`, so there it is part of what placement reads.
  input.labels.map(({ id, edge, placement, size }) => {
    const { placed: _p, ...preferred } = placement;
    return [id, edge, placement.dodge === false ? placement : preferred, size.width, size.height, size.rotation ?? 0];
  }),
]);

/** How {@link createSpecLabelPlacer} places: placement's own options, and the composition the specs' poses are stored
 *  under, which must be the one `diagramScene` was given. Default {@link RIGID_POSE_COMPOSITION}, as there. */
export interface SpecLabelPlacerOptions extends PlaceLabelsOptions {
  composition?: PoseComposition<RectPose>;
}

/**
 * A function from specs to the same specs with each edge label placed off
 * whatever covers it. Every label is placed afresh, in id order, whenever
 * the shapes, routes, or labels change, and the last answer is reused while
 * they do not. Run it after any router, so labels dodge the routes drawn.
 */
export function createSpecLabelPlacer(options: SpecLabelPlacerOptions = {}): (specs: readonly DiagramSpec[]) => DiagramSpec[] {
  const { composition = RIGID_POSE_COMPOSITION, ...opts } = options;
  let last: { key: string; placed: LabelPlacements } | null = null;
  return (specs) => {
    const input = inputOf(specs, composition);
    if (input.labels.length === 0) return [...specs];
    const key = keyOf(input);
    if (last?.key !== key) last = { key, placed: placeLabels(input, opts) };
    const placed = last.placed;
    return specs.map((spec) => {
      const spot = placed.get(spec.id as string);
      const label = diagramLabelOf(spec);
      if (spot === undefined || label === null) return spec;
      const { placed: _p, ...preferred } = label;
      const next: DiagramLabel = spot === null ? preferred : { ...preferred, placed: spot };
      return { ...spec, data: { ...spec.data, diagram: { ...(spec.data.diagram as object), label: next } } };
    });
  };
}
