import type { Point as Vec2 } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { COMPASS, DEFAULT_PORTS, type PortSpec } from '@weasel-js/diagram/layout';
import ELK from 'elkjs/lib/elk.bundled.js';
import { elkPlan, elkRootOptions } from './elkPlan';
import { toElk } from './toElk';
import { graphOf, laidAs, node } from './elkGraph.fixture';

/** p, 80 × 40 at the origin with `ports`, and q at `q`, joined p → q naming `fromPort`, routed by ELK along `route`. */
async function fromP(ports: readonly PortSpec[], fromPort: string | undefined, q: Vec2, route: Vec2[]) {
  const graph = graphOf([node('p', { ports }), node('q', { bounds: { ...q, width: 80, height: 40 } })], [
    { id: 'pq', from: 'p', to: 'q', ...(fromPort !== undefined ? { fromPort } : {}) },
  ]);
  return elkPlan(graph, { elk: laidAs([{ x: 0, y: 0 }, q], route) });
}

describe('elkPlan reading a port\'s side from its normal', () => {
  const corners = [...DEFAULT_PORTS, { id: 'ne', at: COMPASS.ne }, { id: 'nw', at: COMPASS.nw }, { id: 'sw', at: COMPASS.sw }];

  it('keeps the route ELK ended on a named corner port', async () => {
    const cases: [string, Vec2, Vec2[]][] = [
      ['ne', { x: 200, y: 0 }, [{ x: 80, y: 0 }, { x: 140, y: 0 }, { x: 140, y: 20 }, { x: 200, y: 20 }]],
      ['nw', { x: -200, y: 0 }, [{ x: 0, y: 0 }, { x: -60, y: 0 }, { x: -60, y: 20 }, { x: -120, y: 20 }]],
      ['sw', { x: -200, y: 0 }, [{ x: 0, y: 40 }, { x: -60, y: 40 }, { x: -60, y: 20 }, { x: -120, y: 20 }]],
    ];
    for (const [port, q, route] of cases) {
      const plan = await fromP(corners, port, q, route);
      expect(plan.routes.get('pq'), port).toEqual(route);
      expect(plan.ports!.get('pq')!.from, port).toBe(port);
    }
  });

  it('meets an unnamed end at whichever corner port is on the face it enters', async () => {
    const route = [{ x: 80, y: 5 }, { x: 200, y: 5 }];
    const upper = await fromP([{ id: 'ne', at: COMPASS.ne }, { id: 'se', at: COMPASS.se }], undefined, { x: 200, y: -15 }, route);
    expect(upper.ports!.get('pq')!.from).toBe('ne');
    const top = await fromP([{ id: 'nw', at: COMPASS.nw }, { id: 'ne', at: COMPASS.ne }], undefined, { x: 200, y: -15 }, route);
    expect(top.ports!.get('pq')!.from).toBe('ne');
    // Ended on the right face's corner, with no detour around the box.
    for (const p of top.routes.get('pq')!) expect(p.x).toBeGreaterThanOrEqual(80);
  });

  it('meets a port an outline casts inside a wide node on the face its normal names', async () => {
    const graph = graphOf([node('p', { bounds: { x: 0, y: 0, width: 600, height: 40 }, outline: 'parallelogram', ports: [{ id: 'x', at: { u: 0.9, v: 0.5 } }] }), node('q')], [
      { id: 'pq', from: 'p', to: 'q' },
    ]);
    const plan = await elkPlan(graph, { elk: laidAs([{ x: 0, y: 0 }, { x: 700, y: 0 }], [{ x: 600, y: 20 }, { x: 700, y: 20 }]) });
    expect(plan.ports!.get('pq')!.from).toBe('x');
    expect(plan.routes.get('pq')).toEqual([{ x: 540, y: 20 }, { x: 700, y: 20 }]);
  });

  it('runs straight from a port with no direction to ELK\'s next point', async () => {
    const center = await fromP([{ id: 'c', at: { u: 0.5, v: 0.5 } }], undefined, { x: 0, y: 200 }, [{ x: 40, y: 40 }, { x: 40, y: 200 }]);
    expect(center.routes.get('pq')).toEqual([{ x: 40, y: 20 }, { x: 40, y: 200 }]);
    const off = await fromP([{ id: 'x', at: { u: 0.25, v: 0.5 }, normal: null }], undefined, { x: 0, y: 200 }, [{ x: 40, y: 40 }, { x: 40, y: 200 }]);
    expect(off.routes.get('pq')).toEqual([{ x: 20, y: 20 }, { x: 40, y: 200 }]);
  });

  it('lays a named port out on its own side of a node with a margin, under real ELK', async () => {
    const below = graphOf([node('a', { margin: { top: 0, right: 0, bottom: 60, left: 0 } }), node('b')], [{ id: 'ab', from: 'a', to: 'b', fromPort: 's' }]);
    const down = await elkPlan(below);
    const a = down.moves.get('a') ?? below.node('a')!.bounds;
    const route = down.routes.get('ab')!;
    expect(route[0]).toEqual({ x: a.x + 40, y: a.y + 40 });
    for (const p of route.slice(1)) expect(p.y).toBeGreaterThan(a.y + 40);

    const figure = { bounds: { x: 0, y: 0, width: 36, height: 36 }, margin: { top: 0, right: 60, bottom: 20, left: 60 } };
    const beside = graphOf([node('a', figure), node('b')], [{ id: 'ab', from: 'a', to: 'b', fromPort: 'e' }]);
    const east = await elkPlan(beside);
    const at = east.moves.get('a') ?? beside.node('a')!.bounds;
    const leaving = east.routes.get('ab')!;
    expect(leaving[0]).toEqual({ x: at.x + 36, y: at.y + 18 });
    expect(leaving[1]!.y).toBe(leaving[0]!.y);
    expect(leaving[1]!.x).toBeGreaterThan(leaving[0]!.x);
  });
});

describe('toElk ends that name no port on a node with a fixed one', () => {
  it('leaves and arrives at the middle of the faces the ranks run through, not at a corner', async () => {
    const graph = graphOf([node('a'), node('b'), node('c'), node('z')], [
      { id: 'ab', from: 'a', to: 'b', fromPort: 'e' },
      { id: 'ac', from: 'a', to: 'c' },
      { id: 'za', from: 'z', to: 'a' },
    ]);
    const { root, index } = toElk(graph, elkRootOptions());
    const laid = await new ELK().layout(root);
    const at = new Map(laid.children!.map((n) => [index.nodes.get(n.id)!.id, n]));
    const route = (id: string) => laid.edges!.find((e) => index.edges.get(e.id)!.id === id)!.sections![0]!;
    const a = at.get('a')!;
    expect(route('ac').startPoint).toEqual({ x: a.x! + 40, y: a.y! + 40 });
    expect(route('za').endPoint).toEqual({ x: a.x! + 40, y: a.y! });
  });
});

describe('elkPlan on a straight edge between fractional boxes', () => {
  it('adds no waypoints where ELK\'s end and the port differ by rounding', async () => {
    let rounded = 0;
    for (const x of [0.1, 0.7, 1.3, 12.9, 33.3]) for (const shift of [0.2, 0.3, 0.6, 7.1]) for (const width of [83.7, 61.3]) {
      const pin = x + shift;
      const d = pin - x;
      if (x + width / 2 + d !== x + d + width / 2) rounded++;
      const graph = graphOf([
        node('a', { pinned: true, bounds: { x: pin, y: 0, width, height: 40 } }),
        node('b', { bounds: { x: 0, y: 0, width, height: 40 } }),
      ], [{ id: 'ab', from: 'a', to: 'b' }]);
      const plan = await elkPlan(graph, { elk: laidAs([{ x, y: 0 }, { x, y: 200 }], [{ x: x + width / 2, y: 40 }, { x: x + width / 2, y: 200 }]) });
      const label = `${x} ${shift} ${width}`;
      expect(plan.waypoints?.get('ab'), label).toBeUndefined();
      expect(plan.routes.get('ab')!.length, label).toBe(2);
    }
    expect(rounded).toBeGreaterThan(0);
  });
});
