/** Test fixtures for the avoid router: rect shapes with compass ports, and seeded random layouts. */
import type { Vec2 } from '@weasel-js/core/math';
import { ObstacleIndex } from './obstacles';
import { AVOID_DEFAULTS, type AvoidEdge, type AvoidObstacle, type AvoidPort, type Box } from './types';
import { clamp, growRect } from '@weasel-js/geom';

export const rectShape = (id: string, x: number, y: number, width = 100, height = 60): AvoidObstacle =>
  ({ id, kind: 'shape', box: { x, y, width, height } });

const PORTS: Record<'n' | 'e' | 's' | 'w', (b: Box) => AvoidPort> = {
  n: (b) => ({ point: { x: b.x + b.width / 2, y: b.y }, normal: { x: 0, y: -1 } }),
  e: (b) => ({ point: { x: b.x + b.width, y: b.y + b.height / 2 }, normal: { x: 1, y: 0 } }),
  s: (b) => ({ point: { x: b.x + b.width / 2, y: b.y + b.height }, normal: { x: 0, y: 1 } }),
  w: (b) => ({ point: { x: b.x, y: b.y + b.height / 2 }, normal: { x: -1, y: 0 } }),
};

/** The ports of `shape` named by `sides`: one for a named port, all four for an end glued to the shape. */
export const portsOf = (shape: AvoidObstacle, sides: string = 'nesw'): AvoidPort[] =>
  [...sides].map((s) => PORTS[s as 'n'](shape.box));

/** A connector from `a` to `b`, by the sides each end may use. */
export const edgeBetween = (id: string, a: AvoidObstacle, b: AvoidObstacle, fromSides = 'nesw', toSides = 'nesw', waypoints?: Vec2[]): AvoidEdge => ({
  id,
  from: { node: a.id, ports: portsOf(a, fromSides) },
  to: { node: b.id, ports: portsOf(b, toSides) },
  ...(waypoints ? { waypoints } : {}),
});

/** A seeded generator of numbers in [0, 1). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The room each grid cell leaves past its shape. */
const CELL_GAP = 40;

/** `count` shapes on a jittered grid `pitch` apart, none closer than three clearances. A shape is at least 40 by 30
 *  and at most 100 by 70, less where the cell is too small for that. Throws on a `pitch` under 80, too small for any. */
export function randomShapes(rand: () => number, count: number, pitch = 180): AvoidObstacle[] {
  const room = pitch - CELL_GAP;
  if (!(room >= 40)) throw new RangeError(`randomShapes: needs a pitch of 80 or more, not ${pitch}`);
  const cols = Math.ceil(Math.sqrt(count));
  const out: AvoidObstacle[] = [];
  for (let k = 0; k < count; k++) {
    const width = 40 + Math.round(rand() * (Math.min(100, room) - 40));
    const height = 30 + Math.round(rand() * (Math.min(70, room) - 30));
    const x = (k % cols) * pitch + Math.round(rand() * (room - width));
    const y = Math.floor(k / cols) * pitch + Math.round(rand() * (room - height));
    out.push(rectShape(`s${k}`, x, y, width, height));
  }
  return out;
}

/** `count` connectors between random pairs of `shapes`, glued to the shapes. */
export function randomEdges(rand: () => number, shapes: readonly AvoidObstacle[], count: number): AvoidEdge[] {
  const out: AvoidEdge[] = [];
  for (let k = 0; k < count; k++) {
    const a = shapes[Math.floor(rand() * shapes.length)]!;
    let b = shapes[Math.floor(rand() * shapes.length)]!;
    if (b === a) b = shapes[(shapes.indexOf(a) + 1) % shapes.length]!;
    out.push(edgeBetween(`e${k}`, a, b));
  }
  return out;
}

/** A shape beside grid cell `i` of `n` on `cols` columns: the next in its
 *  row, else the one before, else the one above. */
function neighborOf(i: number, cols: number, n: number): number {
  if (i % cols !== cols - 1 && i + 1 < n) return i + 1;
  if (i % cols !== 0) return i - 1;
  return i >= cols ? i - cols : i + cols;
}

/** `count` connectors, each between a shape and one within two places of it
 *  on the grid `randomShapes` lays them on, never wrapping round a row. Throws
 *  on fewer than two shapes, which no connector can join. */
export function nearEdges(rand: () => number, shapes: readonly AvoidObstacle[], count: number): AvoidEdge[] {
  if (shapes.length < 2) throw new Error(`nearEdges: needs two shapes, not ${shapes.length}`);
  const cols = Math.ceil(Math.sqrt(shapes.length));
  const rows = Math.ceil(shapes.length / cols);
  const out: AvoidEdge[] = [];
  for (let k = 0; k < count; k++) {
    const i = Math.floor(rand() * shapes.length);
    const col = clamp((i % cols) + Math.floor(rand() * 5) - 2, 0, cols - 1);
    const row = clamp(Math.floor(i / cols) + Math.floor(rand() * 5) - 2, 0, rows - 1);
    let j = row * cols + col;
    if (j === i || j >= shapes.length) j = neighborOf(i, cols, shapes.length);
    out.push(edgeBetween(`e${k}`, shapes[i]!, shapes[j]!));
  }
  return out;
}

/** The context `routeEdge` reads for `obstacles`, with the defaults. */
export function routeContext(obstacles: readonly AvoidObstacle[]) {
  const index = new ObstacleIndex(obstacles, AVOID_DEFAULTS.clearance, AVOID_DEFAULTS.labelClearance);
  const limit = growRect({ x: -1000, y: -1000, width: 6000, height: 6000 }, 0);
  return { index, options: AVOID_DEFAULTS, limit };
}

const EPS = 1e-6;

export { entersBox } from './segmentBox';

/** Whether every segment of `points` runs along an axis. */
export const isOrthogonal = (points: readonly Vec2[]): boolean =>
  points.every((p, i) => i === 0 || Math.abs(p.x - points[i - 1]!.x) < EPS || Math.abs(p.y - points[i - 1]!.y) < EPS);

/** How many times `points` turns. */
export const bendsOf = (points: readonly Vec2[]): number => Math.max(0, points.length - 2);
