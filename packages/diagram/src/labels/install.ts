import { changedDiagramIds } from '../editSummary';
/**
 * Label placement on a live scene: a scene edit pass that moves the labels
 * an edit covered to the nearest clear station, in that edit's own history
 * entry. It runs after routing, so labels dodge the routes the edit made.
 */
import {
  AUTO_POSE_DESCRIPTOR,
  definesFrame,
  documentDepOf,
  documentPose,
  type NodeId,
  type Op,
  type PoseDescriptor,
  type Scene,
  type SceneEditSummary,
  type AnyScene,
} from '@weasel-js/core';
import type { Path, Vec2 } from '@weasel-js/core/math';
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
import {
  DEFAULT_FLATTEN_TOLERANCE, PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z, flattenCubic, flattenQuadratic, forEachSegment, growRect, originOf,
  rectsEqual, rectsIntersect, transformPath, worldCoords, type Affine,
} from '@weasel-js/geom';
import { worldWith } from '../worldWith';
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

/** The points of each run of `path`, curves flattened: one run for a whole connector, a stub at each end for one split
 *  across pages. `hopped` leaves out each line jump, a curve and the line up to where it starts, so the run goes
 *  straight across where it bows. */
export function runsOf(path: Path | null, hopped = false): Vec2[][] {
  if (path === null || path.kind !== 'polygon') return [];
  const { commands } = path;
  const coords = worldCoords(path);
  const runs: Vec2[][] = [];
  const flat: number[] = [];
  forEachSegment(commands, coords, (cmd, ci, x0, y0, i, opens) => {
    if (cmd === PATH_M) {
      runs.push([{ x: coords[ci]!, y: coords[ci + 1]! }]);
      return;
    }
    if (opens || runs.length === 0) runs.push([{ x: x0, y: y0 }]);
    const run = runs[runs.length - 1]!;
    if (hopped && (cmd === PATH_C || commands[i + 1] === PATH_C)) return;
    flat.length = 0;
    if (cmd === PATH_L) flat.push(coords[ci]!, coords[ci + 1]!);
    else if (cmd === PATH_Q) flattenQuadratic(x0, y0, coords[ci]!, coords[ci + 1]!, coords[ci + 2]!, coords[ci + 3]!, DEFAULT_FLATTEN_TOLERANCE, flat);
    else if (cmd === PATH_C) {
      flattenCubic(
        x0, y0, coords[ci]!, coords[ci + 1]!, coords[ci + 2]!, coords[ci + 3]!, coords[ci + 4]!, coords[ci + 5]!, DEFAULT_FLATTEN_TOLERANCE, flat,
      );
    } else if (cmd === PATH_Z && run.length > 0) flat.push(run[0]!.x, run[0]!.y);
    for (let k = 0; k + 1 < flat.length; k += 2) run.push({ x: flat[k]!, y: flat[k + 1]! });
  }, originOf(path));
  return runs.filter((r) => r.length >= 2);
}

/** The runs of `path` as routed, bends only, with no line jump bowing off them. */
const bareRuns = (path: Path, hopped: boolean): Vec2[][] => runsOf(path, hopped).map(simplifyStops);

/** The affine taking a point stored in `id`'s frame, the nearest frame its parents define, to world; `null` at the
 *  root, where the two are one. */
function frameToWorld(
  sc: AnyScene, world: (id: string) => unknown, id: string, poseDescriptor: PoseDescriptor<unknown>,
): Affine | null {
  let frame = sc.get(id as never)?.parent ?? null;
  while (frame !== null) {
    const n = sc.get(frame);
    if (n === undefined || definesFrame(n)) break;
    frame = n.parent ?? null;
  }
  if (frame === null) return null;
  const at = world(frame as string);
  const map = (x: number, y: number): Vec2 => {
    const b = poseDescriptor.getBounds(sc.composition.compose(at, { x, y, width: 0, height: 0 }));
    return { x: b.x, y: b.y };
  };
  const [o, ex, ey] = [map(0, 0), map(1, 0), map(0, 1)];
  return [ex.x - o.x, ex.y - o.y, ey.x - o.x, ey.y - o.y, o.x, o.y];
}

/** The scene as placement reads it, every shape, route and label in one world frame. */
function read(
  sc: AnyScene, poseDescriptor: PoseDescriptor<unknown>, reader: DiagramNodeReader | undefined, sizes?: ReadonlyMap<string, Size>,
): Reading {
  const out: Reading = { shapes: [], routes: new Map(), labels: [] };
  const world = worldWith(sc, new Map(), (node) => documentPose(sc, node));
  for (const node of sc.renderOrderNodes()) {
    const ends = Array.isArray(node.dependsOn) ? node.dependsOn as readonly string[] : [];
    const edge = diagramEdgeOf(node);
    if (edge !== null) {
      const local = documentDepOf(sc, node.id as NodeId)?.path ?? null;
      const into = local === null ? null : frameToWorld(sc, world, node.id, poseDescriptor);
      const path = local === null || into === null ? local : transformPath(local, into);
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
    out.shapes.push({ id: node.id, box: poseDescriptor.getBounds(world(node.id)) });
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

/** What placement read last time: every shape's box, every route, and each label's boxes where it stands and at its
 *  preference. An edit is whatever differs between this and what it reads now, so a box something left uncovered is
 *  found whatever the edit's summary names. */
interface Seen {
  shapes: Map<string, Bounds>;
  routes: Map<string, ReadRoute>;
  labels: Map<string, Bounds[]>;
}

const seenIn = (r: Reading, gap: number): Seen => ({
  shapes: new Map(r.shapes.map((s) => [s.id, s.box])),
  routes: r.routes,
  labels: new Map(r.labels.map((l) => [l.id, boxesOf(r, l, gap)])),
});

const sameRuns = (a: ReadRoute, b: ReadRoute | undefined): boolean =>
  b !== undefined && a.bare.length === b.bare.length && a.bare.every((run, i) => samePoints(run, b.bare[i]!));

const sameBoxes = (a: readonly Bounds[], b: readonly Bounds[] | undefined): boolean =>
  b !== undefined && a.length === b.length && a.every((box, i) => rectsEqual(box, b[i]!));

/** What differs between `was` and `now`, as it was and as it is: each route, shape box and label box added, gone or
 *  changed contributes its old and its new geometry, and each route that changed its edge. */
function changesOf(now: Seen, was: Seen) {
  const edges = new Set<string>();
  const routes: (readonly Vec2[])[] = [];
  for (const [id, r] of now.routes) {
    const before = was.routes.get(id);
    if (sameRuns(r, before)) continue;
    edges.add(id);
    routes.push(...runsIn(r));
    if (before !== undefined) routes.push(...runsIn(before));
  }
  for (const [id, before] of was.routes) if (!now.routes.has(id)) routes.push(...runsIn(before));
  const boxesChanged = <T>(a: Map<string, T>, b: Map<string, T>, same: (x: T, y: T | undefined) => boolean, flat: (x: T) => Bounds[]) => {
    const out: { id: string; box: Bounds }[] = [];
    const add = (id: string, x: T) => { for (const box of flat(x)) out.push({ id, box }); };
    for (const [id, x] of a) {
      const y = b.get(id);
      if (same(x, y)) continue;
      add(id, x);
      if (y !== undefined) add(id, y);
    }
    for (const [id, y] of b) if (!a.has(id)) add(id, y);
    return out;
  };
  const shapes = boxesChanged(now.shapes, was.shapes, (x, y) => y !== undefined && rectsEqual(x, y), (x) => [x]).map(({ box }) => box);
  const labels = boxesChanged(now.labels, was.labels, sameBoxes, (x) => x);
  return { edges, routes, shapes, labels };
}

/** The ids of the labels `summary`'s edit may have covered or uncovered:
 *  those it edited, those on routes that changed, and those whose box, where
 *  it stands or at its preference, meets a shape, route or other label's box
 *  that changed since `seen`, or another such label. A label's own box
 *  changing, with nothing else, leaves it where it is. */
function movingOf(scene: Reading, summary: SceneEditSummary, seen: Seen, gap: number): Set<string> {
  const now = seenIn(scene, gap);
  const changed = changesOf(now, seen);
  const edited = changedDiagramIds(summary);
  const boxes = now.labels;
  const first = new Set<string>();
  for (const l of scene.labels) {
    const own = boxes.get(l.id)!;
    const hit = own.some((box) => changed.shapes.some((s) => rectsIntersect(s, box))
      || changed.labels.some((b) => b.id !== l.id && rectsIntersect(b.box, box))
      || changed.routes.some((r) => routeMeets(r, box)));
    if (changed.edges.has(l.edge) || edited.has(l.id) || hit) first.add(l.id);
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
  const gap = opts.gap ?? 2;
  const moving = movingOf(reading, summary, seen, gap);
  Object.assign(seen, seenIn(reading, gap));
  if (moving.size === 0) return fit.ops;
  // A locked label stays where it stands, and the rest dodge it there.
  const labels = reading.labels.map((l) => ({ ...l, moving: moving.has(l.id) && !sc.isLocked(l.id as never) }));
  const placed = placeLabels({ shapes: reading.shapes, routes: [...reading.routes.values()], labels }, opts);
  const ops: Op[] = [...fit.ops];
  for (const l of labels) {
    if (!placed.has(l.id)) continue;
    const spot = placed.get(l.id) ?? undefined;
    if (sameSpot(l.placement.placed, spot)) continue;
    // What this pass writes is what the next one reads, so it is no change to it.
    const { placed: _p, ...preferred } = l.placement;
    seen.labels.set(l.id, boxesOf(reading, { ...l, placement: spot === undefined ? preferred : { ...preferred, placed: spot } }, gap));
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
  const look = () => seenIn(read(sc, (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<unknown>, opts.read), opts.gap ?? 2);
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
