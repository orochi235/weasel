/**
 * What a live run's eased route draws, read straight off `pairRoutes` and `easedPaths`: every bend of both routes kept
 * on the way, an edge missing an end left out, and each end read in the edge's own frame.
 */
import { describe, expect, it } from 'vitest';
import { createScene, derivedDepOf, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Path, Point as Vec2 } from '@weasel-js/geom';
import { EDGE_DERIVE_PATH } from './edge';
import { easedPaths, pairRoutes, type RouteEasing } from './liveRoutes';

const box = (x: number, y: number, w = 40, h = 20): RectPose => ({ x, y, width: w, height: h });
const ENDS = { from: {}, to: {} };

function scene() {
  return createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
}

function addEdge(s: ReturnType<typeof scene>, from: string, to: string, parent?: NodeId): NodeId {
  return s.add({
    kind: 'mark', layer: 'main', pose: box(0, 0, 0, 0), ...(parent ? { parent } : {}),
    data: { diagram: { from: {}, to: {}, router: 'straight' } }, dependsOn: [from, to] as never, derivePath: EDGE_DERIVE_PATH as never,
  });
}

const pointsOf = (path: Path | null | undefined): Vec2[] => {
  const coords = Array.from((path as { coords: Float32Array }).coords);
  return coords.flatMap((x, i) => (i % 2 === 0 ? [{ x, y: coords[i + 1]! }] : []));
};
const passes = (points: readonly Vec2[], p: Vec2) => points.some((q) => Math.abs(q.x - p.x) < 1e-3 && Math.abs(q.y - p.y) < 1e-3);

describe('pairRoutes', () => {
  const five = [{ x: 60, y: 100 }, { x: 110, y: 100 }, { x: 160, y: 100 }, { x: 210, y: 100 }, { x: 260, y: 100 }];
  // A sharp bend near the start, unevenly spaced.
  const three = [{ x: 60, y: 10 }, { x: 70, y: 200 }, { x: 350, y: 10 }];

  for (const [name, was, next] of [['five to three', five, three], ['three to five', three, five]] as const) {
    it(`keeps every waypoint of both routes, ${name}, and draws each route's own at its ends`, () => {
      const [from, to] = pairRoutes(was, next, { x: 20, y: 10 }, { x: 420, y: 10 });
      expect(from).toHaveLength(to.length);
      for (const p of was) expect(passes(from, p)).toBe(true);
      for (const p of next) expect(passes(to, p)).toBe(true);

      const s = scene();
      s.add({ id: 'a' as never, kind: 'mark', layer: 'main', pose: box(0, 0), data: { diagram: {} } });
      s.add({ id: 'b' as never, kind: 'mark', layer: 'main', pose: box(400, 0), data: { diagram: {} } });
      const id = addEdge(s, 'a', 'b');
      const easing: RouteEasing = { id, from, to, ...(to.length !== next.length ? { arrive: next } : {}), ends: ENDS };
      const first = pointsOf(easedPaths(s, [easing], 0, () => undefined).get(id));
      const last = pointsOf(easedPaths(s, [easing], 1, () => undefined).get(id));
      for (const p of was) expect(passes(first, p)).toBe(true);
      for (const p of next) expect(passes(last, p)).toBe(true);
      // The last frame draws the route's own waypoints, no more: its ends and them.
      if (next === three) expect(last).toHaveLength(next.length + 2);
    });
  }
});

describe('easedPaths', () => {
  it('leaves out an edge one of whose ends is gone, a route being taken away or not', () => {
    const s = scene();
    s.add({ id: 'a' as never, kind: 'mark', layer: 'main', pose: box(0, 0), data: { diagram: {} } });
    const id = addEdge(s, 'a', 'gone');
    const from = [{ x: 100, y: 50 }, { x: 200, y: 50 }];
    for (const to of [null, [{ x: 100, y: 80 }, { x: 200, y: 80 }]]) {
      const easing: RouteEasing = { id, from, to, ends: ENDS };
      expect(() => easedPaths(s, [easing], 0.5, () => undefined)).not.toThrow();
      expect(easedPaths(s, [easing], 0.5, () => undefined).has(id)).toBe(false);
    }
  });

  /** `a` inside group `g` at (100, 100), `b` loose at (400, 0), and the edge between them under `parent`. */
  function nested(edgeIn: 'root' | 'group2') {
    const s = scene();
    s.add({ id: 'g' as never, kind: 'group', layer: 'main', pose: box(100, 100, 200, 200), data: {} });
    s.add({ id: 'a' as never, kind: 'mark', layer: 'main', parent: 'g' as never, pose: box(10, 10), data: { diagram: {} } });
    s.add({ id: 'b' as never, kind: 'mark', layer: 'main', pose: box(400, 0), data: { diagram: {} } });
    if (edgeIn === 'group2') s.add({ id: 'h' as never, kind: 'group', layer: 'main', pose: box(-50, 30, 10, 10), data: {} });
    const id = addEdge(s, 'a', 'b', edgeIn === 'group2' ? 'h' as NodeId : undefined);
    return { s, id };
  }

  for (const edgeIn of ['root', 'group2'] as const) {
    for (const moving of ['the end', 'its group'] as const) {
      it(`draws the last frame as the commit will, with ${moving} moved and the edge under ${edgeIn}`, () => {
        const { s, id } = nested(edgeIn);
        const moved = new Map<string, RectPose>(moving === 'the end' ? [['a', box(60, 40)]] : [['g', box(180, 140, 200, 200)]]);
        const easing: RouteEasing = { id, from: [], to: [], ends: ENDS };
        const shown = pointsOf(easedPaths(s, [easing], 1, (n) => moved.get(n)).get(id));
        for (const [n, pose] of moved) s.setPose(n as NodeId, pose);
        const committed = pointsOf(derivedDepOf(s, id)!.path);
        expect(shown).toHaveLength(committed.length);
        shown.forEach((p, k) => {
          expect(p.x).toBeCloseTo(committed[k]!.x, 6);
          expect(p.y).toBeCloseTo(committed[k]!.y, 6);
        });
      });
    }
  }
});
