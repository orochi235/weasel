import { describe, expect, it } from 'vitest';
import { polylineFromPoints } from '@weasel-js/core/math';
import { labelCenter } from '../labels/station';
import { edgeBetween, entersBox, rectShape } from './avoidFixture';
import { createAvoidRouter, type AvoidRoutes } from './router';
import type { AvoidEdge, AvoidInput, AvoidObstacle } from './types';

const shapes = {
  a: rectShape('a', 0, 0),
  b: rectShape('b', 400, 0),
  c: rectShape('c', 0, 600),
  d: rectShape('d', 400, 600),
  far: rectShape('far', 2000, 2000),
};

/** `input` with each edge holding the route `routes` gave it. */
function stored(input: AvoidInput, routes: AvoidRoutes): AvoidInput {
  return {
    obstacles: input.obstacles,
    edges: input.edges.map((e) => {
      const r = routes.get(e.id);
      if (r === undefined) return e;
      const { route: _r, ...rest } = e;
      return r === null ? rest : { ...rest, route: r };
    }),
  };
}

function scene(obstacles: AvoidObstacle[] = Object.values(shapes), edges?: AvoidEdge[]): AvoidInput {
  const byId = new Map(obstacles.map((o) => [o.id, o]));
  return {
    obstacles,
    edges: edges ?? [
      edgeBetween('top', byId.get('a')!, byId.get('b')!, 'e', 'w'),
      edgeBetween('bottom', byId.get('c')!, byId.get('d')!, 'e', 'w'),
    ],
  };
}

/** A router that has routed `input` once, and the input holding its routes. */
function routed(input = scene()) {
  const router = createAvoidRouter();
  return { router, input: stored(input, router.update(input)) };
}

const moved = (o: AvoidObstacle, dx: number, dy: number): AvoidObstacle => ({ ...o, box: { ...o.box, x: o.box.x + dx, y: o.box.y + dy } });
const replace = (input: AvoidInput, o: AvoidObstacle): AvoidInput =>
  scene(input.obstacles.map((x) => (x.id === o.id ? o : x)), input.edges.map((e) => edgeBetween(e.id,
    ...([e.from.node, e.to.node].map((id) => (id === o.id ? o : input.obstacles.find((x) => x.id === id)!)) as [AvoidObstacle, AvoidObstacle]),
    'e', 'w')).map((e, i) => ({ ...e, ...(input.edges[i]!.route ? { route: input.edges[i]!.route } : {}) })));

describe('createAvoidRouter', () => {
  it('routes every connector the first time', () => {
    const router = createAvoidRouter();
    const routes = router.update(scene());
    expect([...routes.keys()].sort()).toEqual(['bottom', 'top']);
    expect(routes.get('top')).toEqual([]);
  });

  it('answers for a connector whose waypoint has no end, rather than walking every cell to it', () => {
    const [a, b] = [shapes.a, shapes.b];
    const routes = createAvoidRouter().update({
      obstacles: [a, b], edges: [{ ...edgeBetween('e', a, b, 'e', 'w'), waypoints: [{ x: Infinity, y: 0 }] }],
    });
    expect(routes.has('e')).toBe(true);
  });

  it.each([0, -5])('routes around a wall with a margin of %d, widening the search from nothing', (margin) => {
    const wall: AvoidObstacle = { id: 'wall', kind: 'shape', box: { x: 200, y: -300, width: 40, height: 700 } };
    const input = scene([shapes.a, shapes.b, wall], [edgeBetween('ab', shapes.a, shapes.b, 'e', 'w')]);
    const route = createAvoidRouter({ margin }).update(input).get('ab');
    expect(route).not.toBeNull();
    const full = [{ x: 100, y: 30 }, ...route!, { x: 400, y: 30 }];
    full.slice(1).forEach((p, i) => expect(entersBox(full[i]!, p, wall.box)).toBe(false));
  });

  it('reroutes nothing when nothing changed', () => {
    const { router, input } = routed();
    expect(router.update(input).size).toBe(0);
  });

  it('routes nothing a seeded scene already holds', () => {
    const { input } = routed();
    const router = createAvoidRouter();
    router.seed(input);
    expect(router.update(input).size).toBe(0);
  });

  it('reroutes only the connectors attached to a moved shape', () => {
    const { router, input } = routed();
    const routes = router.update(replace(input, moved(shapes.a, 0, -40)));
    expect([...routes.keys()]).toEqual(['top']);
  });

  it('reroutes a connector whose route a moved obstacle lands on, and no other', () => {
    const { router, input } = routed();
    const routes = router.update(replace(input, { ...shapes.far, box: { x: 200, y: -20, width: 60, height: 120 } }));
    expect([...routes.keys()]).toEqual(['top']);
    expect(routes.get('top')!.length).toBeGreaterThan(0);
  });

  it('reroutes a connector whose waypoints changed', () => {
    const { router, input } = routed();
    const edges = input.edges.map((e) => (e.id === 'bottom' ? { ...e, waypoints: [{ x: 250, y: 800 }] } : e));
    const routes = router.update({ ...input, edges });
    expect([...routes.keys()]).toEqual(['bottom']);
  });

  it('previews against the committed obstacles without committing', () => {
    const { router, input } = routed();
    const frame = replace(input, moved(shapes.a, 0, -40));
    expect([...router.update(frame, { preview: true }).keys()]).toEqual(['top']);
    expect([...router.update(frame, { preview: true }).keys()]).toEqual(['top']);
    expect(router.update(input).size).toBe(0);
  });

  it('previews a frame whose shapes are back where they were committed as rerouting nothing', () => {
    const { router, input } = routed();
    expect([...router.update(replace(input, moved(shapes.a, 0, -40)), { preview: true }).keys()]).toEqual(['top']);
    expect(router.update(input, { preview: true }).size).toBe(0);
  });

  it('previews a shape dragged onto a route it is not attached to, and then off it again', () => {
    const { router, input } = routed();
    const onto = replace(input, { ...shapes.far, box: { x: 200, y: -20, width: 60, height: 120 } });
    const routes = router.update(onto, { preview: true });
    expect([...routes.keys()]).toEqual(['top']);
    expect(routes.get('top')!.length).toBeGreaterThan(0);
    expect(router.update(replace(input, moved(shapes.far, 10, 0)), { preview: true }).size).toBe(0);
  });

  it('keeps last frame’s preview for a connector the budget does not reach', () => {
    const { router, input } = routed();
    const first = router.update(replace(input, moved(shapes.a, 0, -40)), { preview: true }).get('top');
    const second = router.update(replace(input, moved(shapes.a, 0, -80)), { preview: true, budgetMs: -1 });
    expect(second.get('top')).toEqual(first);
  });

  it('spreads two connectors sharing a channel when it commits', () => {
    const left = rectShape('left', 0, 0);
    const right = rectShape('right', 600, 300);
    const left2 = rectShape('left2', 0, 120);
    const right2 = rectShape('right2', 600, 420);
    const input = scene([left, right, left2, right2], [
      edgeBetween('one', left, right, 'e', 'w'),
      edgeBetween('two', left2, right2, 'e', 'w'),
    ]);
    const routes = createAvoidRouter().update(input);
    const runX = (id: string) => routes.get(id)![0]!.x;
    expect(routes.get('one')).toHaveLength(2);
    expect(Math.abs(runX('one') - runX('two'))).toBe(8);
  });

  it('keeps a spread connector apart from its channel mates when a new connector crosses only it', () => {
    const lefts = [0, 120, 240].map((y, k) => rectShape(`l${k}`, 0, y));
    const rights = [300, 420, 540].map((y, k) => rectShape(`r${k}`, 160, y));
    const fa = rectShape('fa', -100, -200);
    const fb = rectShape('fb', 250, 200);
    const obstacles = [...lefts, ...rights, fa, fb];
    const edges = ['m', 'p', 'q'].map((id, k) => edgeBetween(id, lefts[k]!, rights[k]!, 'e', 'w'));
    const router = createAvoidRouter();
    const first = router.update({ obstacles, edges });
    const runs = new Set(edges.map((e) => first.get(e.id)![0]!.x));
    expect(runs.size).toBe(3);
    const crossing = edgeBetween('f', fa, fb, 's', 'n', [{ x: -50, y: 90 }, { x: 300, y: 90 }]);
    const second = router.update({ obstacles, edges: [...stored({ obstacles, edges }, first).edges, crossing] });
    expect([...second.keys()]).toEqual(['f']);
  });

  it('routes a connector around another connector’s label, as stationed on that connector’s new route', () => {
    const left = rectShape('left', 0, 0);
    const right = rectShape('right', 400, 0);
    const up = rectShape('up', 150, -200);
    const down = rectShape('down', 150, 200);
    const label = { id: 'cross/label', placement: { at: 'mid' as const, offset: 9 }, size: { width: 40, height: 14 } };
    const input = scene([left, right, up, down], [
      edgeBetween('flat', left, right, 'e', 'w'),
      { ...edgeBetween('cross', up, down, 's', 'n'), labels: [label] },
    ]);
    const routes = createAvoidRouter().update(input);
    const cross = [{ x: 200, y: -140 }, ...routes.get('cross')!, { x: 200, y: 200 }];
    const center = labelCenter(polylineFromPoints(cross), label.placement, label.size)!;
    const box = { x: center.x - 20, y: center.y - 7, width: 40, height: 14 };
    const flat = [{ x: 100, y: 30 }, ...routes.get('flat')!, { x: 400, y: 30 }];
    expect(flat.length).toBeGreaterThan(2);
    flat.slice(1).forEach((p, i) => expect(entersBox(flat[i]!, p, box)).toBe(false));
  });

  it('routes a connector around every label of another connector, not only its first', () => {
    const left = rectShape('left', 0, 0);
    const right = rectShape('right', 400, 0);
    const up = rectShape('up', 150, -200);
    const down = rectShape('down', 150, 200);
    const label = { id: 'cross/label', placement: { at: 'mid' as const, offset: 9 }, size: { width: 40, height: 14 } };
    const end = { id: 'cross/label:to', placement: { at: 'end' as const, offset: 4 }, size: { width: 20, height: 14 } };
    const input = scene([left, right, up, down], [
      edgeBetween('flat', left, right, 'e', 'w'),
      { ...edgeBetween('cross', up, down, 's', 'n'), labels: [end, label] },
    ]);
    const routes = createAvoidRouter().update(input);
    const cross = [{ x: 200, y: -140 }, ...routes.get('cross')!, { x: 200, y: 200 }];
    const center = labelCenter(polylineFromPoints(cross), label.placement, label.size)!;
    const box = { x: center.x - 20, y: center.y - 7, width: 40, height: 14 };
    const flat = [{ x: 100, y: 30 }, ...routes.get('flat')!, { x: 400, y: 30 }];
    expect(flat.length).toBeGreaterThan(2);
    flat.slice(1).forEach((p, i) => expect(entersBox(flat[i]!, p, box)).toBe(false));
  });

  it('previews a drag frame keeping the label clearance from a label, as a commit does', () => {
    const left = rectShape('left', 0, 0);
    const right = rectShape('right', 400, 0);
    const tag: AvoidObstacle = { id: 'tag', kind: 'label', edge: 'other', box: { x: 230, y: 36, width: 40, height: 14 } };
    const at = (r: AvoidObstacle) => scene([left, r, tag], [edgeBetween('flat', left, r, 'e', 'w')]);
    const router = createAvoidRouter();
    expect(router.update(at(right)).get('flat')).toEqual([]);
    expect(router.update(at(moved(right, 5, 0)), { preview: true }).get('flat')).toEqual([]);
  });

  it('routes a connector straight through its own label', () => {
    const label = { id: 'top/label', placement: { at: 'mid' as const }, size: { width: 40, height: 14 } };
    const input = scene([shapes.a, shapes.b], [{ ...edgeBetween('top', shapes.a, shapes.b, 'e', 'w'), labels: [label] }]);
    expect(createAvoidRouter().update(input).get('top')).toEqual([]);
  });

  it('stations a connector that finds no path’s label on the line it falls back to, not its old route', () => {
    const shut = rectShape('shut', 1000, 0);
    const walls = [rectShape('n', 940, -60, 220, 20), rectShape('s', 940, 100, 220, 20), rectShape('w', 940, -60, 20, 180), rectShape('e', 1140, -60, 20, 180)];
    const left = rectShape('left', 0, 300);
    const right = rectShape('right', 400, 300);
    const label = { id: 'stuck/label', placement: { at: { near: { x: 250, y: 330 } } }, size: { width: 40, height: 14 } };
    const stuck = { ...edgeBetween('stuck', shapes.a, shut, 'e', 'w'), labels: [label], route: [{ x: 200, y: 30 }, { x: 200, y: 330 }, { x: 900, y: 330 }, { x: 900, y: 30 }] };
    const input = scene([shapes.a, shut, ...walls, left, right], [stuck, edgeBetween('flat', left, right, 'e', 'w')]);
    const routes = createAvoidRouter().update(input);
    expect(routes.get('stuck')).toBeNull();
    expect(routes.get('flat')).toEqual([]);
  });
});

describe('a locked connector', () => {
  it('is never rerouted, and the others route around the route it holds', () => {
    const wall = rectShape('wall', 200, -100, 60, 260);
    const held = { ...edgeBetween('held', shapes.a, shapes.b, 'e', 'w'), route: [], locked: true };
    const input = scene([shapes.a, shapes.b, wall], [held]);
    const router = createAvoidRouter();
    expect(router.update(input).has('held')).toBe(false);
    expect(router.update(input).has('held')).toBe(false);
    expect(router.update(input, { preview: true }).has('held')).toBe(false);
  });
});

it('extends a rotated port stub past its own inflated obstacle', () => {
  const a = rectShape('a', -56, -56, 112, 112);
  const b = rectShape('b', 300, -30);
  const edge = {
    ...edgeBetween('ab', a, b, 'e', 'w'),
    from: { node: a.id, ports: [{ point: { x: 35, y: 35 }, normal: { x: Math.SQRT1_2, y: Math.SQRT1_2 } }] },
  };
  const route = createAvoidRouter().update({ obstacles: [a, b], edges: [edge] }).get(edge.id);
  expect(route?.[0]?.x).toBeGreaterThan(66);
  expect(route?.[0]?.y).toBeGreaterThan(66);
});

it('uses a clear alternative to a stub that crosses another connector’s label', () => {
  const a = rectShape('a', 0, 0);
  const b = rectShape('b', 300, 0);
  const label: AvoidObstacle = { ...rectShape('label', 102, 20, 8, 20), kind: 'label', edge: 'other' };
  const edge = edgeBetween('ab', a, b, 'en', 'w');
  const route = createAvoidRouter({ labelClearance: 0 }).update({ obstacles: [a, b, label], edges: [edge] }).get(edge.id);
  expect(route?.[0]?.x).toBe(50);
  expect(route?.[0]?.y).toBeLessThan(0);
});

it('reroutes a connector unlocked immediately after seeding', () => {
  const router = createAvoidRouter();
  const edge = { ...edgeBetween('top', shapes.a, shapes.b, 'e', 'w'), route: [{ x: 200, y: 150 }] };
  router.seed(scene([shapes.a, shapes.b], [{ ...edge, locked: true }]));
  expect(router.update(scene([shapes.a, shapes.b], [edge])).get(edge.id)).toEqual([]);
});

it('searches beyond a tall attached label in a commit and an unseeded preview', () => {
  const top = edgeBetween('top', shapes.a, shapes.b, 'e', 'w');
  const labeled = {
    ...top,
    id: 'labeled',
    locked: true,
    route: [],
    labels: [{ id: 'tag', placement: { at: 'mid' as const }, size: { width: 40, height: 1000 } }],
  };
  const input = scene([shapes.a, shapes.b], [labeled, top]);
  for (const preview of [false, true]) {
    expect(createAvoidRouter().update(input, { preview }).get(top.id)?.length).toBeGreaterThan(0);
  }
});

it('finds a detour when aligned ports face the same direction in open space', () => {
  const edge: AvoidEdge = {
    id: 'aligned',
    from: { node: 'a', ports: [{ point: { x: 0, y: 0 }, normal: { x: 1, y: 0 } }] },
    to: { node: 'b', ports: [{ point: { x: 100, y: 0 }, normal: { x: 1, y: 0 } }] },
  };
  expect(createAvoidRouter().update({ edges: [edge], obstacles: [] }).get(edge.id)?.length).toBeGreaterThan(0);
});

describe('settled connector labels', () => {
  it('repairs a clean route when nudging moves a label onto it', () => {
    const a = rectShape('a', 0, 0);
    const b = rectShape('b', 600, 300);
    const c = rectShape('c', 0, 120);
    const d = rectShape('d', 600, 420);
    const target: AvoidEdge = {
      id: 'target',
      from: { node: 'start', ports: [{ point: { x: 560, y: 197 }, normal: { x: 0, y: 1 } }] },
      to: { node: 'end', ports: [{ point: { x: 560, y: 287 }, normal: { x: 0, y: -1 } }] },
      route: [],
    };
    const label = { id: 'label', placement: { at: { near: { x: 588, y: 250 } }, offset: -10 }, size: { width: 10, height: 10 } };
    const one = edgeBetween('one', a, b, 'e', 'w');
    const two = { ...edgeBetween('two', c, d, 'e', 'w'), labels: [label] };
    const input = scene([a, b, c, d], [target, one, two]);
    const withoutNudging = createAvoidRouter({ spacing: 0 });
    withoutNudging.seed({ ...input, edges: [target] });
    expect(withoutNudging.update(input).has(target.id)).toBe(false);

    const router = createAvoidRouter();
    router.seed({ ...input, edges: [target] });
    const routes = router.update(input);
    const center = labelCenter(polylineFromPoints([{ x: 100, y: 150 }, ...routes.get('two')!, { x: 600, y: 450 }]), label.placement, label.size)!;
    const clearance = { x: center.x - 9, y: center.y - 9, width: 18, height: 18 };
    expect(entersBox(target.from.ports[0]!.point, target.to.ports[0]!.point, clearance)).toBe(true);
    const full = [target.from.ports[0]!.point, ...routes.get(target.id)!, target.to.ports[0]!.point];
    expect(full.slice(1).some((p, k) => entersBox(full[k]!, p, clearance))).toBe(false);
    expect(router.update(stored(input, routes)).size).toBe(0);
  });

  it('keeps found routes when two labels can displace each other', () => {
    const c = moved(shapes.c, 0, -400);
    const d = moved(shapes.d, 0, -400);
    const labeled = (edge: AvoidEdge, offset: number): AvoidEdge => ({
      ...edge, labels: [{ id: `${edge.id}/label`, placement: { at: 0.5, offset }, size: { width: 70, height: 20 } }],
    });
    const input = scene([shapes.a, shapes.b, c, d], [
      labeled(edgeBetween('top', shapes.a, shapes.b, 'e', 'w'), -190),
      labeled(edgeBetween('bottom', c, d, 'e', 'w'), 190),
    ]);
    const router = createAvoidRouter();
    const routes = router.update(input);
    expect(routes.get('top')).toBeInstanceOf(Array);
    expect(routes.get('bottom')).toBeInstanceOf(Array);
    expect(createAvoidRouter().update(input)).toEqual(routes);
    expect(router.update(stored(input, routes)).size).toBe(0);
  });

  it.each(['dirty', 'clean', 'locked'] as const)('checks a moved label against a %s route', (state) => {
    const c = moved(shapes.c, 0, -400);
    const d = moved(shapes.d, 0, -400);
    const top = { ...edgeBetween('top', shapes.a, shapes.b, 'e', 'w'), route: [], locked: state === 'locked' };
    const bottom: AvoidEdge = {
      ...edgeBetween('bottom', c, d, 'e', 'w'),
      route: [{ x: 120, y: 230 }, { x: 120, y: 350 }, { x: 380, y: 350 }, { x: 380, y: 230 }],
      labels: [{ id: 'middle', placement: { at: 0.5, offset: 190 }, size: { width: 60, height: 20 } }],
    };
    const input = scene([shapes.a, shapes.b, c, d], [top, bottom]);
    const router = createAvoidRouter();
    if (state === 'clean') {
      router.seed(input);
      router.forget(['bottom']);
    }
    const answers = router.update(input);
    expect(answers.get('bottom')).toEqual([]);
    if (state === 'locked') expect(answers.has('top')).toBe(false);
    else {
      const route = answers.get('top');
      expect(route?.length).toBeGreaterThan(0);
      const line = [{ x: 100, y: 30 }, ...route!, { x: 400, y: 30 }];
      expect(line.slice(1).some((p, i) => entersBox(line[i]!, p, { x: 216, y: 16, width: 68, height: 28 }))).toBe(false);
    }
    expect(router.update(stored(input, answers)).size).toBe(0);
  });
});
