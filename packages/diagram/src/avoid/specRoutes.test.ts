import { describe, expect, it, vi } from 'vitest';
import type { AvoidInput } from './types';

const seen: AvoidInput[] = [];
vi.mock('./router', async (original) => {
  const mod = await original<typeof import('./router')>();
  return {
    ...mod,
    createAvoidRouter: (...args: Parameters<typeof mod.createAvoidRouter>) => {
      const router = mod.createAvoidRouter(...args);
      return { ...router, update: (input: AvoidInput, opts?: Parameters<typeof router.update>[1]) => { seen.push(input); return router.update(input, opts); } };
    },
  };
});

import type { NodeId } from '@weasel-js/routing';
import type { DiagramEdge } from '../edgeTrait';
import { diagramScene, edgeIdOf, type DiagramData, type DiagramSpec } from '../fromData';
import { createSpecRouter } from './specRoutes';

const DATA: DiagramData = {
  nodes: [
    { id: 'a', lines: ['a'], at: { x: 0, y: 0 }, width: 100 },
    { id: 'wall', lines: ['wall'], at: { x: 200, y: -40 }, width: 60, height: 120 },
    { id: 'b', lines: ['b'], at: { x: 400, y: 0 }, width: 100 },
    { id: 'c', lines: ['c'], at: { x: 0, y: 400 }, width: 100 },
    { id: 'd', lines: ['d'], at: { x: 400, y: 400 }, width: 100 },
  ],
  edges: [{ from: 'a', to: 'b' }, { from: 'c', to: 'd' }],
};
const AB = edgeIdOf({ from: 'a', to: 'b' });
const CD = edgeIdOf({ from: 'c', to: 'd' });

const edgeOf = (specs: readonly DiagramSpec[], id: string) =>
  (specs.find((s) => s.id === id)!.data as { diagram: DiagramEdge }).diagram;

describe('createSpecRouter', () => {
  it('leaves a split edge out of the avoid pass', () => {
    seen.length = 0;
    const data: DiagramData = {
      ...DATA,
      pages: [{ id: 'p1', width: 300, height: 500 }, { id: 'p2', width: 300, height: 500 }],
      pageLayout: { gap: 40 },
      nodes: [...DATA.nodes.filter((n) => n.id !== 'c' && n.id !== 'd'), { id: 'c', lines: ['c'], at: { x: 0, y: 400 }, width: 100 }, { id: 'd', lines: ['d'], at: { x: 150, y: 400 }, width: 100 }],
    };
    const specs = createSpecRouter()(diagramScene(data, { layout: 'none' }));
    expect(edgeOf(specs, AB).offPage).toBeDefined();
    expect(edgeOf(specs, AB).route).toBeUndefined();
    expect(edgeOf(specs, AB).router).not.toBe('avoid');
    const ids = seen.flatMap((i) => i.edges.map((e) => e.id));
    expect(ids).not.toContain(AB);
    expect(ids).toContain(CD);
  });

  it('routes every edge spec around the shapes', () => {
    const specs = createSpecRouter()(diagramScene(DATA, { layout: 'none' }));
    expect(edgeOf(specs, AB).router).toBe('avoid');
    expect(edgeOf(specs, AB).route!.length).toBeGreaterThan(0);
    expect(edgeOf(specs, CD).route).toEqual([]);
  });

  it('keeps each route across rebuilds, rerouting only what a change disturbed', () => {
    const route = createSpecRouter();
    const first = route(diagramScene(DATA, { layout: 'none' }));
    const moved = { ...DATA, nodes: DATA.nodes.map((n) => (n.id === 'd' ? { ...n, at: { x: 400, y: 450 } } : n)) };
    const second = route(diagramScene(moved, { layout: 'none' }));
    expect(edgeOf(second, AB).route).toBe(edgeOf(first, AB).route);
    expect(edgeOf(second, CD).route).not.toEqual(edgeOf(first, CD).route);
  });

  it('emits a separate header part beside an authored header-like id', () => {
    const data: DiagramData = {
      ...DATA,
      nodes: [...DATA.nodes, { id: 'k/header', lines: ['node'], at: { x: 800, y: 800 }, width: 100 }],
      edges: [...DATA.edges, { from: 'a', to: 'k/header' }],
      containers: [{ id: 'k', role: 'container', label: 'K', members: ['a'], box: { x: -40, y: -100, width: 240, height: 240 }, pinned: true }],
    };
    const route = createSpecRouter();
    const specs = diagramScene(data, { layout: 'none' });
    const attached = edgeIdOf({ from: 'a', to: 'k/header' });
    const first = route(specs);
    expect(seen.at(-1)?.obstacles).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'k', part: 'header', kind: 'shape' }),
      expect.objectContaining({ id: 'k/header', kind: 'shape' }),
    ]));
    const bends = edgeOf(first, attached).route;
    expect(bends).toBeDefined();
    expect(edgeOf(route(specs), attached).route).toBe(bends);
    const movedNode = { ...data, nodes: data.nodes.map((n) => n.id === 'k/header' ? { ...n, at: { x: 900, y: 800 } } : n) };
    expect(edgeOf(route(diagramScene(movedNode, { layout: 'none' })), attached).route).not.toBe(bends);
  });

  it('routes around a region neither end is in, and into one an end is in, clear of its header', () => {
    const data: DiagramData = {
      nodes: [
        { id: 'a', lines: ['a'], at: { x: 0, y: 0 }, width: 60 },
        { id: 'b', lines: ['b'], at: { x: 400, y: 0 }, width: 60 },
        { id: 'm', lines: ['m'], at: { x: 220, y: 200 }, width: 60 },
      ],
      edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'm' }],
      containers: [{ id: 'k', role: 'container', label: 'K', members: ['m'], box: { x: 150, y: -60, width: 200, height: 320 }, pinned: true }],
    };
    const specs = createSpecRouter()(diagramScene(data, { layout: 'none' }));
    const k = specs.find((s) => s.id === 'k')!.pose;
    const header = { ...k, height: 28 };
    const crosses = (route: readonly { x: number; y: number }[], box: typeof k) => route.slice(1).some((p, i) => {
      const q = route[i]!;
      for (let t = 0; t <= 1; t += 0.05) {
        const x = q.x + (p.x - q.x) * t;
        const y = q.y + (p.y - q.y) * t;
        if (x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height) return true;
      }
      return false;
    });
    const ab = edgeOf(specs, edgeIdOf({ from: 'a', to: 'b' })).route!;
    const am = edgeOf(specs, edgeIdOf({ from: 'a', to: 'm' })).route!;
    expect(ab.length).toBeGreaterThan(0);
    expect(crosses(ab, k)).toBe(false);
    expect(am.length).toBeGreaterThan(0);
    expect(crosses(am, header)).toBe(false);
  });

  it('routes between members of a container around the member between them, in world', () => {
    const data: DiagramData = {
      nodes: [
        { id: 'p', lines: ['p'], at: { x: 120, y: 140 }, width: 60, height: 40, pinned: true },
        { id: 'q', lines: ['q'], at: { x: 260, y: 140 }, width: 60, height: 40, pinned: true },
        { id: 'r', lines: ['r'], at: { x: 400, y: 140 }, width: 60, height: 40, pinned: true },
      ],
      edges: [{ from: 'p', to: 'r' }],
      containers: [{ id: 'k', role: 'container', label: 'K', members: ['p', 'q', 'r'], box: { x: 100, y: 100, width: 400, height: 120 }, pinned: true }],
    };
    const specs = createSpecRouter()(diagramScene(data, { layout: 'none' }));
    const route = edgeOf(specs, edgeIdOf({ from: 'p', to: 'r' })).route!;
    expect(route.length).toBeGreaterThan(0);
    const q = { x: 260, y: 140, width: 60, height: 40 };
    const inQ = route.slice(1).some((b, i) => {
      const a = route[i]!;
      for (let t = 0; t <= 1; t += 0.05) {
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        if (x > q.x && x < q.x + q.width && y > q.y && y < q.y + q.height) return true;
      }
      return false;
    });
    expect(inQ).toBe(false);
    const [first] = route;
    expect(first!.x).toBeGreaterThanOrEqual(110);
    expect(first!.y).toBeGreaterThanOrEqual(130);
  });

  it('leaves alone an edge depending on more than its two ends, as the scene router does', () => {
    seen.length = 0;
    const built = diagramScene(DATA, { layout: 'none' });
    const specs = built.map((s) => (s.id === AB ? { ...s, dependsOn: [...(s.dependsOn as NodeId[]), 'c' as NodeId] } : s));
    createSpecRouter()(specs);
    const ids = seen.flatMap((i) => i.edges.map((e) => e.id));
    expect(ids).not.toContain(AB);
    expect(ids).toContain(CD);
  });

  it('leaves specs without edges as they are', () => {
    const specs = diagramScene({ nodes: DATA.nodes, edges: [] }, { layout: 'none' });
    expect(createSpecRouter()(specs)).toEqual(specs);
  });

  it('routes an edge around another edge’s label', () => {
    const data: DiagramData = {
      nodes: [
        { id: 'a', lines: ['a'], at: { x: 0, y: 0 }, width: 100, height: 60 },
        { id: 'b', lines: ['b'], at: { x: 400, y: 0 }, width: 100, height: 60 },
        { id: 'up', lines: ['up'], at: { x: 150, y: -200 }, width: 100, height: 60 },
        { id: 'down', lines: ['down'], at: { x: 150, y: 200 }, width: 100, height: 60 },
      ],
      edges: [{ from: 'a', to: 'b' }, { from: 'up', to: 'down', label: 'a long note' }],
    };
    const bare = createSpecRouter()(diagramScene({ ...data, edges: [data.edges[0]!, { from: 'up', to: 'down' }] }, { layout: 'none' }));
    expect(edgeOf(bare, AB).route).toEqual([]);
    const specs = createSpecRouter()(diagramScene(data, { layout: 'none' }));
    expect(edgeOf(specs, AB).route!.length).toBeGreaterThan(0);
  });

  it('routes a self-loop naming both its ports, as the scene router does, and leaves one naming one port alone', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['a'], at: { x: 0, y: 0 }, width: 100 }],
      edges: [{ from: 'a', to: 'a', fromPort: 'e', toPort: 'n' }, { from: 'a', to: 'a', fromPort: 's' }],
    };
    const specs = createSpecRouter()(diagramScene(data, { layout: 'none' }));
    const both = edgeOf(specs, edgeIdOf({ from: 'a', to: 'a', fromPort: 'e', toPort: 'n' }));
    expect(both.router).toBe('avoid');
    expect(both.route!.length).toBeGreaterThan(0);
    expect(edgeOf(specs, edgeIdOf({ from: 'a', to: 'a', fromPort: 's' })).router).not.toBe('avoid');
  });

  it('routes an edge between two nodes outside a cluster around the cluster’s box', () => {
    const data: DiagramData = {
      nodes: [
        { id: 'x', lines: ['x'], at: { x: 0, y: 0 }, width: 60, height: 40 },
        { id: 'y', lines: ['y'], at: { x: 500, y: 0 }, width: 60, height: 40 },
        { id: 'm', lines: ['m'], at: { x: 230, y: -60 }, width: 40, height: 40 },
        { id: 'n', lines: ['n'], at: { x: 230, y: 60 }, width: 40, height: 40 },
      ],
      edges: [{ from: 'x', to: 'y' }],
      clusters: [{ id: 'C', members: ['m', 'n'] }],
    };
    const specs = createSpecRouter()(diagramScene(data, { layout: 'none' }));
    const c = specs.find((s) => s.id === 'C')!.pose as { x: number; y: number; width: number; height: number };
    const route = [{ x: 60, y: 20 }, ...edgeOf(specs, edgeIdOf({ from: 'x', to: 'y' })).route!, { x: 500, y: 20 }];
    const enters = route.slice(1).some((p, i) => {
      const q = route[i]!;
      const [lx, hx, ly, hy] = [Math.min(p.x, q.x), Math.max(p.x, q.x), Math.min(p.y, q.y), Math.max(p.y, q.y)];
      return hx > c.x && lx < c.x + c.width && hy > c.y && ly < c.y + c.height;
    });
    expect(enters).toBe(false);
  });

  it('makes a split edge’s label an obstacle of its own, as the scene router does', () => {
    seen.length = 0;
    const data: DiagramData = {
      ...DATA,
      pages: [{ id: 'p1', width: 300, height: 500 }, { id: 'p2', width: 300, height: 500 }],
      pageLayout: { gap: 40 },
      nodes: [...DATA.nodes.filter((n) => n.id !== 'd'), { id: 'd', lines: ['d'], at: { x: 150, y: 400 }, width: 100 }],
      edges: [{ from: 'a', to: 'b', label: 'note' }, { from: 'c', to: 'd' }],
    };
    createSpecRouter()(diagramScene(data, { layout: 'none' }));
    const ab = edgeIdOf({ from: 'a', to: 'b', label: 'note' });
    expect(seen.at(-1)!.obstacles.filter((o) => o.kind === 'label').map((o) => o.edge)).toEqual([ab]);
  });

  it('leaves alone an edge whose end offers no facing port, as the scene router does', () => {
    seen.length = 0;
    const odd = { from: 'a', to: 'b', fromPort: 'nowhere' };
    const specs = createSpecRouter()(diagramScene({ ...DATA, edges: [odd, { from: 'c', to: 'd' }] }, { layout: 'none' }));
    expect(edgeOf(specs, edgeIdOf(odd)).router).not.toBe('avoid');
    expect(seen.flatMap((i) => i.edges.map((e) => e.id))).not.toContain(edgeIdOf(odd));
  });
});

it('preserves an authored route on a locked connector after routing the same specs unlocked', () => {
  const route = createSpecRouter();
  const specs = diagramScene(DATA, { layout: 'none' });
  route(specs);
  const authored = [{ x: 145, y: 12 }, { x: 175, y: 12 }];
  const locked = specs.map((spec) => spec.id === AB
    ? { ...spec, locked: true, data: { ...spec.data, diagram: { ...edgeOf(specs, AB), router: 'avoid' as const, route: authored } } }
    : spec);
  expect(edgeOf(route(locked), AB).route).toBe(authored);
  expect(seen.at(-1)?.edges.find((edge) => edge.id === AB)).toMatchObject({ locked: true, route: authored });
});
