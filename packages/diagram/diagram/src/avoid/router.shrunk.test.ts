/** Counterexamples from the routing properties, kept as plain examples. */
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '@weasel-js/core/math';
import { edgeBetween, entersBox, rectShape } from './avoidFixture';
import { tally } from '../pbt.fixture';
import { fullRoute } from './dirty';
import { labelObstacles } from './labels';
import { build, checkSettledLabels, observedRouter, type SceneSpec } from './scenes.fixture';
import { createAvoidRouter, type AvoidRoutes } from './router';
import { type AvoidEdge, type AvoidInput, type AvoidObstacle } from './types';
import { growRect } from '@weasel-js/geom';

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

const label = (id: string) => ({ labels: [{ id: `${id}/label`, placement: { at: 'mid' as const, offset: 9 }, size: { width: 40, height: 14 } }] });

/** Whether `full` comes within the default clearance, 10, of `box` past its first and last segments. */
const grazes = (full: readonly Vec2[], box: AvoidObstacle['box']) =>
  full.slice(2, -1).some((p, i) => entersBox(full[i + 1]!, p, growRect(box, 10 - 1e-6)));

describe('createAvoidRouter, shrunk', () => {
  it('keeps a label repair when spreading the channel would move the label back onto the route', () => {
    const s4 = rectShape('s4', 270, 224, 50, 30);
    const s3 = rectShape('s3', 10, 260, 80, 60);
    const s5 = rectShape('s5', 363, 239, 70, 60);
    const s2 = rectShape('s2', 374, 25, 60, 50);
    const s7 = rectShape('s7', 182, 454, 100, 30);
    const s6 = rectShape('s6', 36, 376, 70, 70);
    const s8 = rectShape('s8', 440, 419, 60, 60);
    const region: AvoidObstacle = {
      id: 'region', kind: 'region', box: { x: -5, y: 209, width: 453, height: 126 },
      members: new Set(['s4', 's3', 's5']),
    };
    const input = {
      obstacles: [s4, s3, s5, s2, s7, s6, s8, region],
      edges: [
        edgeBetween('e0', s7, s2, 'w', 'n', [{ x: -20, y: -20 }, { x: 160, y: 520 }]),
        { ...edgeBetween('e1', s6, s7, 'e', 'w', [{ x: -20, y: 160 }]), ...label('e1') },
        { ...edgeBetween('e2', s6, s8, 'ew', 'w'), ...label('e2') },
      ],
    };
    const held = stored(input, createAvoidRouter().update(input));
    const line = fullRoute(held.edges[0]!);
    const peer = growRect(labelObstacles(held.edges, fullRoute)[0]!.box, 4);
    expect(line.slice(1).some((point, k) => entersBox(line[k]!, point, peer))).toBe(false);
  });

  it('checks existing channel mates when a new labeled connector joins after a drag', () => {
    const spec: SceneSpec = {
      shapes: [
        { cell: 5, width: 50, height: 60, jx: 0, jy: 0 },
        { cell: 3, width: 40, height: 30, jx: 0, jy: 0 },
        { cell: 4, width: 50, height: 60, jx: 0, jy: 0 },
      ],
      edges: [{ a: 0, b: 0, from: 'w', to: 's', waypoints: [{ x: -20, y: -20 }], label: false }],
      region: null,
    };
    const router = createAvoidRouter();
    let held = build(spec);
    const commit = () => {
      const input = build(spec);
      const previous = new Map(held.edges.map((edge) => [edge.id, edge.route]));
      input.edges = input.edges.map((edge) => {
        const route = previous.get(edge.id);
        return route === undefined ? edge : { ...edge, route };
      });
      held = stored(input, router.update(input));
    };
    held = stored(held, router.update(held));
    spec.edges.push({ a: 2, b: 0, from: 'ew', to: 'w', waypoints: [], label: false });
    commit();
    spec.shapes[2] = { ...spec.shapes[2]!, jx: 85, jy: 8 };
    commit();
    spec.edges.push({ a: 2, b: 0, from: 'ew', to: 'w', waypoints: [], label: true });
    commit();
    checkSettledLabels(held, tally());
  });

  it('keeps the best bounded arrangement when sequential additions displace peer labels', () => {
    const spec: SceneSpec = {
      shapes: [
        { cell: 4, width: 90, height: 70, jx: 51, jy: 1 },
        { cell: 1, width: 80, height: 70, jx: 15, jy: 0 },
      ],
      edges: [
        { a: 1, b: 0, from: 's', to: 'w', waypoints: [], label: true },
        { a: 0, b: 0, from: 'n', to: 'e', waypoints: [], label: false },
      ],
      region: null,
    };
    let router = observedRouter();
    let held = build(spec);
    held = stored(held, router.update(held));
    const reseed = () => {
      router = observedRouter();
      router.seed(held);
    };
    const addConnector = (a: number, from: string, to: string) => {
      spec.edges.push({ a, b: 0, from, to, waypoints: [], label: true });
      const input = build(spec);
      input.edges = [...held.edges, input.edges.at(-1)!];
      held = stored(input, router.update(input));
      checkSettledLabels(held, tally(), router.samples);
    };
    reseed();
    addConnector(1, 'nesw', 'nes');
    reseed();
    addConnector(1, 'es', 'sw');
    addConnector(0, 'nesw', 'nes');
    expect(router.update(held).size).toBe(0);
  });

  it('checks existing label crossings when deleting a connector leaves no dirty routes', () => {
    const input = build({
      shapes: [
        { cell: 4, width: 60, height: 30, jx: 43, jy: 1 },
        { cell: 2, width: 100, height: 40, jx: 9, jy: 43 },
        { cell: 1, width: 90, height: 30, jx: 93, jy: 23 },
        { cell: 0, width: 70, height: 60, jx: 100, jy: 59 },
        { cell: 8, width: 40, height: 50, jx: 52, jy: 46 },
        { cell: 3, width: 100, height: 60, jx: 63, jy: 25 },
        { cell: 6, width: 70, height: 40, jx: 2, jy: 85 },
      ],
      edges: [
        { a: 1, b: 2, from: 'ne', to: 'e', waypoints: [], label: true },
        { a: 0, b: 0, from: 'w', to: 'w', waypoints: [], label: false },
        { a: 2, b: 1, from: 'ew', to: 'ns', waypoints: [], label: true },
        { a: 0, b: 1, from: 'w', to: 'n', waypoints: [], label: false },
      ],
      region: null,
    });
    const router = observedRouter();
    const before = stored(input, router.update(input));
    const remaining = { ...before, edges: before.edges.slice(0, -1) };
    const after = stored(remaining, router.update(remaining));
    checkSettledLabels(after, tally(), router.samples);
    expect(router.update(after).size).toBe(0);
  });

  it('retains a checked bounded arrangement when the router is seeded with it', () => {
    const spec: SceneSpec = {
      shapes: [
        { cell: 0, width: 50, height: 40, jx: 30, jy: 42 },
        { cell: 4, width: 60, height: 50, jx: 39, jy: 61 },
      ],
      edges: [
        { a: 1, b: 0, from: 'ne', to: 's', waypoints: [], label: true },
        { a: 0, b: 0, from: 's', to: 'w', waypoints: [], label: true },
        { a: 1, b: 0, from: 'es', to: 's', waypoints: [], label: false },
        { a: 0, b: 0, from: 'e', to: 'nw', waypoints: [], label: true },
      ],
      region: null,
    };
    const router = observedRouter();
    const input = build(spec);
    const before = stored(input, router.update(input));
    spec.edges.push({ a: 1, b: 0, from: 'n', to: 's', waypoints: [], label: false });
    const added = { ...before, edges: [...before.edges, build(spec).edges.at(-1)!] };
    const withConnector = stored(added, router.update(added));
    spec.shapes[0] = { ...spec.shapes[0]!, jx: 50, jy: 23 };
    const frame = build(spec);
    frame.edges = frame.edges.map((edge, k) => {
      const route = withConnector.edges[k]?.route;
      return route === undefined ? edge : { ...edge, route };
    });
    const held = stored(frame, router.update(frame));
    checkSettledLabels(held, tally(), router.samples);
    const reseeded = observedRouter();
    reseeded.seed(held);
    expect(reseeded.update(held).size).toBe(0);
  });

  it('rejects a held route through an explicit peer label when another route clears it', () => {
    const a = rectShape('a', 0, 0);
    const b = rectShape('b', 400, 0);
    const peer: AvoidObstacle = { id: 'label', kind: 'label', edge: 'other', box: { x: 225, y: 20, width: 50, height: 20 } };
    const input = { obstacles: [a, b, peer], edges: [{ ...edgeBetween('edge', a, b, 'e', 'w'), route: [] }] };
    expect(() => checkSettledLabels(input, tally())).toThrow('can reduce the settled label crossings');
  });

  it('spreads two runs sharing a channel without taking either into a shape\'s clearance', () => {
    const s1 = rectShape('s1', 220, 6, 50, 40);
    const s3 = rectShape('s3', 1, 260, 100, 60);
    const routes = createAvoidRouter().update({
      obstacles: [s1, s3],
      edges: [edgeBetween('e0', s1, s3, 'w', 'w'), edgeBetween('e1', s1, s3, 'w', 'w', [{ x: -20, y: -20 }])],
    });
    for (const id of ['e0', 'e1']) {
      const full = [{ x: 220, y: 26 }, ...routes.get(id)!, { x: 1, y: 290 }];
      expect(grazes(full, s3.box), JSON.stringify(full)).toBe(false);
    }
  });

  it('routes a scene moved by less than a hash cell the same, moved', () => {
    const shapes = (dy: number) => [
      rectShape('s6', 1, 362 + dy, 40, 70), rectShape('s0', 39, 80 + dy, 80, 60), rectShape('s1', 181, 46 + dy, 60, 70),
      rectShape('s3', 70, 183 + dy, 70, 50), rectShape('s7', 180, 429 + dy, 100, 40),
    ];
    const at = (dy: number) => {
      const [s6, s0, , s3, s7] = shapes(dy);
      return createAvoidRouter().update({
        obstacles: shapes(dy), edges: [edgeBetween('e0', s7!, s3!, 'e', 's'), edgeBetween('e1', s6!, s0!, 'e', 's')],
      });
    };
    const [here, there] = [at(0), at(-20)];
    for (const id of ['e0', 'e1']) expect(there.get(id)).toEqual(here.get(id)!.map((p) => ({ x: p.x, y: p.y - 20 })));
  });

  it('reroutes a connector whose route before spreading meets a shape that moved, rather than spreading it back there', () => {
    const shapes = (s5: AvoidObstacle) => [
      rectShape('s4', 182, 182, 60, 50), s5, rectShape('s1', 182, 5, 70, 40), rectShape('s3', 22, 191, 50, 70),
      rectShape('s0', 80, 11, 60, 70), rectShape('s2', 430, 25, 70, 70),
    ];
    const sceneWith = (s5: AvoidObstacle, routedFrom?: AvoidInput): AvoidInput => {
      const [s4, , s1, s3, s0, s2] = shapes(s5) as [AvoidObstacle, AvoidObstacle, AvoidObstacle, AvoidObstacle, AvoidObstacle, AvoidObstacle];
      const edges: AvoidEdge[] = [
        edgeBetween('e0', s3, s5, 'n', 'ns'),
        edgeBetween('e1', s2, s4, 's', 'nesw', [{ x: -20, y: 340 }]),
        { ...edgeBetween('e2', s2, s0, 'sw', 'nesw'), ...label('e2') },
        edgeBetween('e3', s1, s0, 'ew', 'n', [{ x: -20, y: 520 }, { x: 340, y: 520 }]),
        { ...edgeBetween('e4', s5, s3, 'nesw', 'n', [{ x: 520, y: -20 }, { x: 160, y: 520 }]), ...label('e4') },
      ];
      return {
        obstacles: shapes(s5),
        edges: routedFrom === undefined ? edges : edges.map((e, i) => ({ ...e, ...(routedFrom.edges[i]!.route ? { route: routedFrom.edges[i]!.route } : {}) })),
      };
    };
    const router = createAvoidRouter();
    const before = sceneWith(rectShape('s5', 387, 274, 80, 30));
    const routed = stored(before, router.update(before));
    const moved = rectShape('s5', 360, 180, 80, 30);
    const frame = sceneWith(moved, routed);
    router.update(frame, { preview: true });
    const after = stored(frame, router.update(frame));
    const e1 = after.edges[1]!;
    const full = [e1.from.ports[0]!.point, ...e1.route!, { x: 182, y: 207 }];
    expect(grazes(full, moved.box), JSON.stringify(full)).toBe(false);
  });

  it('answers nothing again for a connector it found no path for, while nothing it depends on changes', () => {
    const s4 = rectShape('s4', 207, 184, 60, 30);
    const s7 = rectShape('s7', 280, 450, 40, 50);
    const region: AvoidObstacle = { id: 'region', kind: 'region', box: { x: 75, y: -13, width: 440, height: 348 }, members: new Set(['s5']) };
    const input: AvoidInput = { obstacles: [s4, s7, region], edges: [edgeBetween('e0', s4, s7, 'w', 'w')] };
    const router = createAvoidRouter();
    const first = router.update(input);
    expect(first.get('e0')).toBeNull();
    expect([...router.update(stored(input, first)).keys()]).toEqual([]);
  });

  it('routes a connector whose waypoint another connector\'s label covered only while that one waited to be routed', () => {
    const [s7, s2, s4, s1] = [
      rectShape('s7', 240, 420, 80, 40), rectShape('s2', 410, 36, 90, 70), rectShape('s4', 237, 277, 80, 40), rectShape('s1', 250, 67, 60, 40),
    ];
    const routes = createAvoidRouter().update({
      obstacles: [s7, s2, s4, rectShape('s3', 70, 225, 70, 30), rectShape('s6', 4, 433, 40, 60), s1, rectShape('s5', 383, 212, 70, 60)],
      edges: [
        edgeBetween('e0', s4, s7, 'e', 'e', [{ x: 340, y: 160 }]),
        { ...edgeBetween('e1', s4, s2, 'nw', 'w', [{ x: -20, y: -20 }]), ...label('e1') },
        edgeBetween('e2', s1, s7, 's', 'ew'),
        edgeBetween('e3', s7, s2, 'w', 'w'),
      ],
    });
    expect(routes.get('e0')).not.toBeNull();
  });
});
