import { changedDiagramIds } from '../editSummary';
/**
 * Label placement on a live scene: a scene edit pass that moves the labels
 * an edit covered to the nearest clear station, in that edit's own history
 * entry. It runs after routing, so labels dodge the routes the edit made.
 */
import {
  AUTO_POSE_DESCRIPTOR,
  documentDepOf,
  documentPose,
  type NodeId,
  type Op,
  type PoseDescriptor,
  type Scene,
  type SceneEditSummary,
  type AnyScene,
} from '@weasel-js/core';
import { PATH_C, PATH_M, type Path, type Vec2 } from '@weasel-js/core/math';
import type { MeasureRowText } from '../body';
import { diagramContainerOf } from '../containers/trait';
import { diagramEdgeOf, samePoints } from '../edgeTrait';
import { diagramClusterOf } from '../clusterBox';
import { diagramLabelOf, type DiagramLabel, type LabelSpot } from '../labelTrait';
import type { Bounds } from '../outline';
import { afterHistoryStep } from '../historySteps';
import { DIAGRAM_PASS_ORDER } from '../passOrder';
import { simplifyStops } from '../polyline';
import { diagramNodeOf, type DiagramNodeReader } from '../trait';
import { labelFitOps } from './fit';
import { placeLabels, type PlaceLabel, type PlaceLabelsOptions, type PlaceRoute } from './place';
import { labelCenter } from './station';
import { pathPoint, rectsEqual, rectsIntersect, growRect } from '@weasel-js/geom';
import * as coreOps from '@weasel-js/core/ops';

/** Options for {@link installLabelPlacement} and `useLabelPlacement`. */
export interface LabelPlacementOptions<TPose> extends PlaceLabelsOptions {
  poseDescriptor?: PoseDescriptor<TPose>;
  /** How a node's diagram trait is read. Default its own `data.diagram`. */
  read?: DiagramNodeReader;
  /** Sizes a label to the text an edit gives it. Default a per-character estimate. */
  measure?: MeasureRowText;
}

/** Placement installed on a scene. */
export interface LabelPlacement {
  /** Remove the edit pass. */
  dispose(): void;
}

type Size = { width: number; height: number };
type SceneNode = ReturnType<AnyScene['renderOrderNodes']>[number];

/** A connector's route as placement reads it. */
interface ReadRoute extends PlaceRoute {
  path: Path;
  ends: readonly string[];
  /** Its runs without line jumps, which are drawn after labels are placed. */
  bare: readonly (readonly Vec2[])[];
}

/** The scene as placement reads it. */
interface Reading {
  shapes: { id: string; box: Bounds }[];
  routes: Map<string, ReadRoute>;
  labels: (PlaceLabel & { node: SceneNode })[];
}

/** The points of each run of a polyline path: one for a whole connector, a
 *  stub at each end for one split across pages. `skip` leaves a command's point out. */
function runsOf(path: Path | null, skip?: (commands: ArrayLike<number>, i: number) => boolean): Vec2[][] {
  if (path === null || path.kind !== 'polygon') return [];
  const runs: Vec2[][] = [];
  for (let i = 0; i < path.commands.length; i++) {
    if (path.commands[i] === PATH_M || runs.length === 0) runs.push([]);
    if (skip?.(path.commands, i) !== true) runs[runs.length - 1]!.push(pathPoint(path, i));
  }
  return runs.filter((r) => r.length >= 2);
}

/** Whether command `i` draws part of a line jump: a curve, or the line up to where one starts. */
const onHop = (commands: ArrayLike<number>, i: number): boolean => commands[i] === PATH_C || commands[i + 1] === PATH_C;

/** The runs of `path` as routed, bends only, with no line jump bowing off them. */
const bareRuns = (path: Path, hopped: boolean): Vec2[][] => runsOf(path, hopped ? onHop : undefined).map(simplifyStops);

function read(
  sc: AnyScene, poseDescriptor: PoseDescriptor<unknown>, reader: DiagramNodeReader | undefined, sizes?: ReadonlyMap<string, Size>,
): Reading {
  const out: Reading = { shapes: [], routes: new Map(), labels: [] };
  for (const node of sc.renderOrderNodes()) {
    const ends = Array.isArray(node.dependsOn) ? node.dependsOn as readonly string[] : [];
    const edge = diagramEdgeOf(node);
    if (edge !== null) {
      const path = documentDepOf(sc, node.id as NodeId)?.path ?? null;
      const [points, ...more] = runsOf(path);
      if (path !== null && points !== undefined) out.routes.set(node.id, { id: node.id, points, more, path, ends, bare: bareRuns(path, (edge.hops?.length ?? 0) > 0) });
      continue;
    }
    const placement = diagramLabelOf(node);
    if (placement !== null) {
      const { width, height } = sizes?.get(node.id) ?? poseDescriptor.getBounds(node.pose);
      if (ends[0] !== undefined) out.labels.push({ id: node.id, edge: ends[0], placement, size: { width, height }, node });
      continue;
    }
    if (diagramContainerOf(node) !== null || diagramClusterOf(node) !== null || diagramNodeOf(node as never, reader) === null) continue;
    out.shapes.push({ id: node.id, box: poseDescriptor.getBounds(documentPose(sc, node as never)) });
  }
  return out;
}


/** Whether any segment of `points` comes within `box`. */
function routeMeets(points: readonly Vec2[], box: Bounds): boolean {
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const seg = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
    if (rectsIntersect(seg, box)) return true;
  }
  return false;
}

const runsIn = (r: PlaceRoute): (readonly Vec2[])[] => [r.points, ...(r.more ?? [])];

/** What the last pass saw, so an edit that moves something away from a
 *  label still finds that label. */
interface Seen {
  shapes: Map<string, Bounds>;
  routes: Map<string, ReadRoute>;
}

const seenIn = (r: Reading): Seen => ({ shapes: new Map(r.shapes.map((s) => [s.id, s.box])), routes: r.routes });

const sameRuns = (a: ReadRoute, b: ReadRoute | undefined): boolean =>
  b !== undefined && a.bare.length === b.bare.length && a.bare.every((run, i) => samePoints(run, b.bare[i]!));

/** The boxes and routes `summary`'s edit changed, as they were and as they are:
 *  those it names, and those standing elsewhere than `seen` has them, which a
 *  container's layout moves with nothing in the summary to say so. */
function changesOf(scene: Reading, summary: SceneEditSummary, seen: Seen) {
  const changed = changedDiagramIds(summary);
  const edges = new Set<string>();
  const routes: (readonly Vec2[])[] = [];
  for (const r of scene.routes.values()) {
    const was = seen.routes.get(r.id);
    if (!changed.has(r.id) && !r.ends.some((e) => changed.has(e)) && sameRuns(r, was)) continue;
    edges.add(r.id);
    routes.push(...runsIn(r));
    if (was !== undefined) routes.push(...runsIn(was));
  }
  const shapes: Bounds[] = [];
  for (const s of scene.shapes) {
    const was = seen.shapes.get(s.id);
    if (!changed.has(s.id) && was !== undefined && rectsEqual(s.box, was)) continue;
    shapes.push(s.box);
    if (was !== undefined) shapes.push(was);
  }
  const present = new Set(scene.shapes.map((s) => s.id));
  for (const [id, box] of seen.shapes) if (!present.has(id)) shapes.push(box);
  for (const [id, was] of seen.routes) if (!scene.routes.has(id)) routes.push(...runsIn(was));
  return { touched: (id: string) => changed.has(id), edges, routes, shapes };
}

/** The boxes `label` stands in now and would stand in at its preference, grown by `gap`. */
function boxesOf(scene: Reading, label: PlaceLabel, gap: number): Bounds[] {
  const route = scene.routes.get(label.edge);
  if (route === undefined) return [];
  const { placed, ...preferred } = label.placement;
  const out: Bounds[] = [];
  for (const placement of placed === undefined ? [preferred] : [label.placement, preferred]) {
    const c = labelCenter(route.path, placement, label.size);
    if (c !== null) out.push(growRect({ x: c.x - label.size.width / 2, y: c.y - label.size.height / 2, ...label.size }, gap));
  }
  return out;
}

/** The ids of the labels `summary`'s edit may have covered or uncovered:
 *  those of edges it changed or whose ends it moved, those it added or
 *  changed, and those whose box, where it stands or at its preference, meets
 *  a shape or route the edit changed, or another such label. */
function movingOf(scene: Reading, summary: SceneEditSummary, seen: Seen, gap: number): Set<string> {
  const changed = changesOf(scene, summary, seen);
  const boxes = new Map(scene.labels.map((l) => [l.id, boxesOf(scene, l, gap)]));
  const first = new Set<string>();
  for (const l of scene.labels) {
    const own = boxes.get(l.id)!;
    const hit = own.some((box) => changed.shapes.some((s) => rectsIntersect(s, box)) || changed.routes.some((r) => routeMeets(r, box)));
    if (changed.edges.has(l.edge) || changed.touched(l.id) || hit) first.add(l.id);
  }
  const moving = new Set(first);
  for (const l of scene.labels) {
    if (moving.has(l.id)) continue;
    const own = boxes.get(l.id)!;
    for (const id of first) if (boxes.get(id)!.some((b) => own.some((o) => rectsIntersect(b, o)))) moving.add(l.id);
  }
  return moving;
}

const sameSpot = (a: LabelSpot | undefined, b: LabelSpot | undefined) =>
  a === b || (a !== undefined && b !== undefined && Math.abs(a.at - b.at) < 1e-9 && Math.abs(a.offset - b.offset) < 1e-9);

/** `data` with its label trait standing at `spot`, or back at its preference when undefined. */
function withSpot(data: unknown, label: DiagramLabel, spot: LabelSpot | undefined): Record<string, unknown> {
  const { placed: _p, ...rest } = label;
  const diagram = (data as { diagram: object }).diagram;
  return { ...(data as Record<string, unknown>), diagram: { ...diagram, label: spot === undefined ? rest : { ...rest, placed: spot } } };
}

/** The writes that size each label to its edited text and place the labels
 *  `summary`'s edit covered, skipping any that stay put. */
function placementOps<TPose>(
  scene: Scene<unknown, string, TPose>,
  summary: SceneEditSummary,
  opts: LabelPlacementOptions<TPose>,
  seen: Seen,
): Op[] {
  const sc = scene as unknown as AnyScene;
  const poseDescriptor = (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<unknown>;
  const fit = labelFitOps(sc, summary, opts.measure);
  const reading = read(sc, poseDescriptor, opts.read, fit.sizes);
  const moving = movingOf(reading, summary, seen, opts.gap ?? 2);
  Object.assign(seen, seenIn(reading));
  if (moving.size === 0) return fit.ops;
  // A locked label stays where it stands, and the rest dodge it there.
  const labels = reading.labels.map((l) => ({ ...l, moving: moving.has(l.id) && !sc.isLocked(l.id as never) }));
  const placed = placeLabels({ shapes: reading.shapes, routes: [...reading.routes.values()], labels }, opts);
  const ops: Op[] = [...fit.ops];
  for (const l of labels) {
    if (!placed.has(l.id)) continue;
    const spot = placed.get(l.id) ?? undefined;
    if (sameSpot(l.placement.placed, spot)) continue;
    ops.push(coreOps.setData({ id: l.id, from: l.node.data, to: withSpot(l.node.data, l.placement, spot), label: 'Place label' }));
  }
  return ops;
}

const any = (s: SceneEditSummary): boolean =>
  changedDiagramIds(s).size > 0;

/**
 * Move `scene`'s edge labels off whatever an edit leaves covering them, from
 * now on: each live edit places the labels it may have covered, in its own
 * history entry. Labels hold still during a drag and settle on release. A
 * host without React calls this; a component calls `useLabelPlacement`.
 */
export function installLabelPlacement<TPose>(
  scene: Scene<unknown, string, TPose>,
  opts: LabelPlacementOptions<TPose> = {},
): LabelPlacement {
  const sc = scene as unknown as AnyScene;
  const look = () => seenIn(read(sc, (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<unknown>, opts.read));
  const seen = look();
  const removePass = scene.addEditPass((summary) => {
    if (!any(summary)) return null;
    const ops = placementOps(scene, summary, opts, seen);
    return ops.length === 0 ? null : ops;
  }, { order: DIAGRAM_PASS_ORDER.labels });
  const unfollow = afterHistoryStep(sc, () => { Object.assign(seen, look()); });
  return {
    dispose: () => {
      removePass();
      unfollow();
    },
  };
}
