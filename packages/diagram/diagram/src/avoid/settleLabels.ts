import type { Vec2 } from '@weasel-js/core/math';
import { lerp } from '@weasel-js/geom';
import { samePoints } from '../edgeTrait';
import { exitOf, routeEdge, type EdgeRouteContext } from './edgeRoute';
import { labelObstacles } from './labels';
import { limitWith } from './limit';
import { nudge, type NudgeRoute } from './nudge';
import { ObstacleIndex } from './obstacles';
import { entersBox } from './segmentBox';
import { SegmentIndex } from './segments';
import { blocks, obstacleKey, type AvoidEdge, type AvoidEnd, type AvoidInput } from './types';

interface HeldRoute {
  raw: Vec2[];
  full: Vec2[];
}

const PASS_LIMIT = 3;

function trimStub(a: Vec2, b: Vec2, end: AvoidEnd, ctx: EdgeRouteContext): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const port = end.ports.find((p) => p.point.x === a.x && p.point.y === a.y
    && Math.abs(p.normal.x * (b.y - a.y) - p.normal.y * (b.x - a.x)) < 1e-7
    && p.normal.x * (b.x - a.x) + p.normal.y * (b.y - a.y) > 0);
  if (port === undefined) return 0;
  const exit = exitOf(port, ctx.options.clearance, ctx.index.get(obstacleKey({ id: end.node }))?.box);
  return Math.min(1, Math.hypot(exit.x - a.x, exit.y - a.y) / length);
}

const at = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

/** The segments searched outside the port stubs, including long segments that start at a port. */
export function* searchedSegments(edge: AvoidEdge, route: readonly Vec2[], ctx: EdgeRouteContext): Iterable<[Vec2, Vec2]> {
  for (let i = 1; i < route.length; i++) {
    const [a, b] = [route[i - 1]!, route[i]!];
    const start = i === 1 ? trimStub(a, b, edge.from, ctx) : 0;
    const end = i === route.length - 1 ? 1 - trimStub(b, a, edge.to, ctx) : 1;
    if (start < end) yield [at(a, b, start), at(a, b, end)];
  }
}

/** The distinct peer labels entered by a found route outside its port stubs. */
function crossedLabels(edge: AvoidEdge, route: readonly Vec2[], ctx: EdgeRouteContext): Set<string> {
  const hit = new Set<string>();
  for (const [c, d] of searchedSegments(edge, route, ctx)) {
    const box = { x: Math.min(c.x, d.x), y: Math.min(c.y, d.y), width: Math.abs(c.x - d.x), height: Math.abs(c.y - d.y) };
    for (const item of ctx.index.near(box)) {
      if (item.obstacle.kind === 'label' && blocks(item.obstacle, edge) && entersBox(c, d, item.box)) hit.add(obstacleKey(item.obstacle));
    }
  }
  return hit;
}

function arrangement(
  input: AvoidInput, routes: ReadonlyMap<string, HeldRoute>, fallback: (edge: AvoidEdge) => Vec2[],
  base: Pick<EdgeRouteContext, 'options' | 'limit'>,
) {
  const labels = labelObstacles(input.edges, (edge) => routes.get(edge.id)?.full ?? fallback(edge));
  const { clearance, labelClearance } = base.options;
  const ctx = {
    ...base,
    limit: limitWith(base.limit, labels, base.options),
    index: new ObstacleIndex([...input.obstacles, ...labels], clearance, labelClearance),
  };
  const crossing: AvoidEdge[] = [];
  let count = 0;
  for (const edge of input.edges) {
    const route = routes.get(edge.id);
    if (route === undefined || edge.locked === true) continue;
    const hits = crossedLabels(edge, route.full, ctx).size;
    if (hits > 0) crossing.push(edge);
    count += hits;
  }
  return { ctx, crossing, count };
}

export type LabelRepairSample = ReadonlyMap<string, readonly Vec2[]>;
type ObserveArrangement = (sample: LabelRepairSample) => void;

type Bundle = (
  fresh: ReadonlyMap<string, Vec2[]>, edges: readonly AvoidEdge[], clean: SegmentIndex, rawOf: (edge: AvoidEdge) => Vec2[],
) => Map<string, NudgeRoute>;

function repair(
  input: AvoidInput, routes: ReadonlyMap<string, HeldRoute>, fallback: (edge: AvoidEdge) => Vec2[],
  current: ReturnType<typeof arrangement>, bundleOf: Bundle,
): { spread: Map<string, HeldRoute>; unspread: Map<string, HeldRoute> } | undefined {
  const fresh = new Map<string, Vec2[]>();
  const crossings = new SegmentIndex(true);
  for (const edge of input.edges) crossings.add(edge.id, routes.get(edge.id)?.full ?? fallback(edge));
  for (const edge of current.crossing) {
    const full = routeEdge(edge, { ...current.ctx, crossings });
    if (full === null || samePoints(routes.get(edge.id)!.full, full)) continue;
    crossings.replace(edge.id, full);
    fresh.set(edge.id, full);
  }
  if (fresh.size === 0) return undefined;
  const clean = new SegmentIndex();
  for (const [id, route] of routes) if (!fresh.has(id)) clean.add(id, route.raw);
  const bundle = bundleOf(fresh, input.edges, clean, (edge) => routes.get(edge.id)!.raw);
  const next = new Map(routes);
  for (const [id, full] of nudge(bundle, current.ctx.options.spacing, current.ctx.index)) {
    next.set(id, { full, raw: bundle.get(id)!.points });
  }
  const unspread = new Map(routes);
  for (const [id, full] of fresh) unspread.set(id, { raw: full, full });
  return { spread: next, unspread };
}

/** Recheck labels stationed after nudging, retaining the earliest arrangement with the fewest crossings. */
export function settleLabels(
  input: AvoidInput, base: Pick<EdgeRouteContext, 'options' | 'limit'>, found: (edge: AvoidEdge) => Vec2[] | undefined,
  rawOf: (edge: AvoidEdge) => Vec2[], fallback: (edge: AvoidEdge) => Vec2[], bundleOf: Bundle,
  observe?: ObserveArrangement,
): Map<string, HeldRoute> {
  const initial = new Map<string, HeldRoute>();
  for (const edge of input.edges) {
    const full = found(edge);
    if (full !== undefined) initial.set(edge.id, { full, raw: rawOf(edge) });
  }
  const examine = (held: ReadonlyMap<string, HeldRoute>) => {
    observe?.(new Map(input.edges.map((edge) => [edge.id, held.get(edge.id)?.full ?? fallback(edge)])));
    return arrangement(input, held, fallback, base);
  };
  let routes: ReadonlyMap<string, HeldRoute> = initial;
  let best = routes;
  let current = examine(routes);
  let fewest = current.count;
  for (let pass = 0; pass < PASS_LIMIT && current.count > 0; pass++) {
    const next = repair(input, routes, fallback, current, bundleOf);
    if (next === undefined) break;
    const spread = examine(next.spread);
    const unspread = examine(next.unspread);
    [routes, current] = spread.count <= unspread.count ? [next.spread, spread] : [next.unspread, unspread];
    if (current.count < fewest) {
      best = routes;
      fewest = current.count;
    }
  }
  return new Map([...best].filter(([id, route]) => route !== initial.get(id)));
}
