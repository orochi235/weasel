/**
 * Label placement as arithmetic: shapes, routes, and labels in, the station
 * each moving label settles at out. A label that something covers slides
 * along its own route, or flips to the other side of it, to the nearest
 * clear spot.
 */
import { polylineFromPoints, type Path, type Vec2 } from '@weasel-js/core/math';
import { nearestOnSegment, rectBetween, growRect } from '@weasel-js/geom';
import { SpatialHash } from '../avoid/hash';
import type { DiagramLabel, LabelSpot } from '../labelTrait';
import type { Bounds } from '../outline';
import { labelCenter, labelRunIndex, namedStation } from './station';
import { extentAlong, labelExtents, type LabelSize } from './extent';

/** A connector's route as placement reads it: every point it runs through,
 *  its ends included. */
export interface PlaceRoute {
  id: string;
  points: readonly Vec2[];
  /** Further runs it draws, apart from `points`: the far stub of a connector
   *  split across pages. A destination label stands on the last run. */
  more?: readonly (readonly Vec2[])[];
  /** The line its own labels stand on, where that is not `points`: the route
   *  without the line jumps `points` bows over. */
  stands?: readonly Vec2[];
}

/** A label to place, or to steer the others off. */
export interface PlaceLabel {
  id: string;
  /** The connector it sits on: a {@link PlaceRoute}'s id. */
  edge: string;
  /** Its trait. `at` and `offset` are the preferred station; `placed`, where
   *  it stands now; `dodge: false`, never move it. */
  placement: DiagramLabel;
  size: LabelSize;
  /** Whether it may move now. Default true. One that may not is an
   *  obstacle where it stands. */
  moving?: boolean;
}

/** What one placement reads. */
export interface PlaceLabelsInput {
  shapes: readonly { id: string; box: Bounds }[];
  routes: readonly PlaceRoute[];
  labels: readonly PlaceLabel[];
}

/** How labels are placed. Every field has a default. */
export interface PlaceLabelsOptions {
  /** How far a label keeps from what it dodges, in world units. Default 2. */
  gap?: number;
  /** Stations tried each way along the route. Default 4. */
  tries?: number;
  /** Room between one station and the next, beyond the label's extent along the route: its width along a level
   *  route, its height along an upright one. Default 8. */
  spacing?: number;
}

/** Where a moving label settles: a station off its preference, or null when
 *  its preferred station is the best there is. */
export type LabelPlacements = Map<string, LabelSpot | null>;

interface Route {
  path: Path;
  points: readonly Vec2[];
  length: number;
}

function routeOf(points: readonly Vec2[]): Route | undefined {
  if (points.length < 2) return undefined;
  let length = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    length += Math.hypot(points[i + 1]!.x - points[i]!.x, points[i + 1]!.y - points[i]!.y);
  }
  return { path: polylineFromPoints(points as Vec2[]), points, length };
}

interface Segment {
  edge: string;
  a: Vec2;
  b: Vec2;
}

interface Candidate {
  placement: DiagramLabel;
  spot: LabelSpot | null;
}

/** What placement measures a candidate against. */
interface Field {
  shapes: SpatialHash<Bounds>;
  labels: SpatialHash<Bounds>;
  segments: SpatialHash<Segment>;
  gap: number;
}


function overlapArea(a: Bounds, b: Bounds): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Whether the segment from `a` to `b` passes through the inside of `box`. */
function crossesBox(a: Vec2, b: Vec2, box: Bounds): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q > 0;
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    return t0 < t1;
  };
  return clip(-dx, a.x - box.x) && clip(dx, box.x + box.width - a.x)
    && clip(-dy, a.y - box.y) && clip(dy, box.y + box.height - a.y);
}

/** How far along `points` the point nearest `p` lies. */
function arcNearest(points: readonly Vec2[], p: Vec2): number {
  let best = Infinity;
  let at = 0;
  let walked = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const { t, distance: d } = nearestOnSegment(p.x, p.y, a.x, a.y, b.x, b.y);
    if (d < best) {
      best = d;
      at = walked + t * len;
    }
    walked += len;
  }
  return at;
}

/** The unit heading of `points` at arc length `s`: of the segment `s` falls on, the first where it is a vertex. */
function headingAt(points: readonly Vec2[], s: number): Vec2 {
  let walked = 0;
  let last: Vec2 = { x: 1, y: 0 };
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len === 0) continue;
    last = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    if (s <= walked + len) return last;
    walked += len;
  }
  return last;
}

/** The label's preferred station, then stations apart along the route each
 *  way by its extent along the route there plus `spacing`, each on both sides
 *  of the line. A label at an end with an `inset` starts from where it stands,
 *  that far in from the end, so its flip mirrors it across the line. */
function candidatesOf(label: PlaceLabel, route: Route, tries: number, spacing: number): Candidate[] {
  const { at, offset = 0, inset } = label.placement;
  const out: Candidate[] = [{ placement: { at, offset, ...(inset !== undefined ? { inset } : {}) }, spot: null }];
  const length = route.length;
  if (length === 0) return out;
  let start = typeof at === 'object' ? arcNearest(route.points, at.near) : namedStation(at) * length;
  if ((at === 'start' || at === 'end') && inset !== undefined) {
    const reach = inset + extentAlong(headingAt(route.points, start), label.size) / 2;
    start = at === 'start' ? Math.min(reach, length) : Math.max(length - reach, 0);
  }
  const sides = offset === 0 ? [0] : [offset, -offset];
  const push = (s: number, side: number) => {
    const spot = { at: s / length, offset: side };
    out.push({ placement: { at: spot.at, offset: side }, spot });
  };
  if (offset !== 0) push(start, -offset);
  const step = extentAlong(headingAt(route.points, start), label.size) + spacing;
  for (let k = 1; k <= tries; k++) {
    for (const dir of [1, -1]) {
      const s = start + dir * k * step;
      if (s < 0 || s > length) continue;
      for (const side of sides) push(s, side);
    }
  }
  return out;
}

export function labelBoxAround(c: Vec2, size: LabelSize): Bounds {
  const { width, height } = labelExtents(size);
  return { x: c.x - width / 2, y: c.y - height / 2, width, height };
}

/** What a label standing on `box` costs, in the order it counts: area over shapes, then area over other labels, then
 *  how many other routes it covers. */
type Cost = readonly [shapes: number, labels: number, routes: number];

function costOf(box: Bounds, edge: string, field: Field): Cost {
  const probe = growRect(box, field.gap);
  let shapes = 0;
  let labels = 0;
  for (const s of field.shapes.query(probe)) shapes += overlapArea(probe, s);
  for (const l of field.labels.query(probe)) labels += overlapArea(probe, l);
  const covered = new Set<string>();
  for (const s of field.segments.query(probe)) if (s.edge !== edge && crossesBox(s.a, s.b, probe)) covered.add(s.edge);
  return [shapes, labels, covered.size];
}

/** Whether a candidate costing `a` and moving `da` is better than one costing `b` and moving `db`: each term of the
 *  cost in turn decides, and distance only between equal costs. */
function better(a: Cost, da: number, b: Cost, db: number): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! < b[i]!;
  return da < db;
}

const isClear = (c: Cost): boolean => c[0] === 0 && c[1] === 0 && c[2] === 0;

/** The best of `label`'s candidates, and the box it takes. */
function settle(label: PlaceLabel, route: Route, field: Field, tries: number, spacing: number): { spot: LabelSpot | null; box: Bounds } | null {
  let best: { spot: LabelSpot | null; box: Bounds; cost: Cost; moved: number } | null = null;
  let home: Vec2 | null = null;
  for (const c of candidatesOf(label, route, tries, spacing)) {
    const center = labelCenter(route.path, c.placement, label.size);
    if (center === null) continue;
    const first = home === null;
    home ??= center;
    const box = labelBoxAround(center, label.size);
    const cost = costOf(box, label.edge, field);
    const moved = Math.hypot(center.x - home.x, center.y - home.y);
    if (best === null || better(cost, moved, best.cost, best.moved)) best = { spot: c.spot, box, cost, moved };
    // A clear preferred station is as good as any can be.
    if (first && isClear(cost)) break;
  }
  return best;
}

/** File each segment of `run`, connector `edge`'s, for `costOf` to count. */
function fileSegments(field: Field, edge: string, run: readonly Vec2[]): void {
  for (let i = 0; i + 1 < run.length; i++) {
    const a = run[i]!;
    const b = run[i + 1]!;
    field.segments.insert({ edge, a, b }, rectBetween(a.x, a.y, b.x, b.y));
  }
}

/**
 * Where each moving label settles. Each tries its preferred station, then
 * the stations either side of it along its route and across the line, and
 * keeps the best, judged in order: least area over shapes, then least area
 * over labels already placed, then fewest other routes covered, and only
 * between candidates equal on all three, the least distance moved. Labels
 * that are not moving are placed already; moving ones go in id order, each
 * an obstacle for the next, so the answer depends on nothing else.
 */
export function placeLabels(input: PlaceLabelsInput, opts: PlaceLabelsOptions = {}): LabelPlacements {
  const tries = opts.tries ?? 4;
  const spacing = opts.spacing ?? 8;
  const field: Field = { shapes: new SpatialHash(), labels: new SpatialHash(), segments: new SpatialHash(), gap: opts.gap ?? 2 };
  for (const { box } of input.shapes) field.shapes.insert(box, box);
  const routes = new Map<string, readonly (Route | undefined)[]>();
  for (const { id, points: drawn, more = [], stands: points = drawn } of input.routes) {
    for (const run of [drawn, ...more]) fileSegments(field, id, run);
    routes.set(id, [points, ...more].map(routeOf));
  }
  const forLabel = (label: PlaceLabel) => routes.get(label.edge)?.at(labelRunIndex(label.placement));
  const moving: { label: PlaceLabel; route: Route }[] = [];
  for (const label of input.labels) {
    const route = forLabel(label);
    if (route === undefined) continue;
    if (label.moving !== false && label.placement.dodge !== false) {
      moving.push({ label, route });
      continue;
    }
    const center = labelCenter(route.path, label.placement, label.size);
    if (center === null) continue;
    const box = labelBoxAround(center, label.size);
    field.labels.insert(box, box);
  }
  moving.sort(({ label: a }, { label: b }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const out: LabelPlacements = new Map();
  for (const { label, route } of moving) {
    const best = settle(label, route, field, tries, spacing);
    if (best === null) continue;
    out.set(label.id, best.spot);
    field.labels.insert(best.box, best.box);
  }
  return out;
}
