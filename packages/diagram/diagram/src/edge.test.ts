import { describe, it, expect, vi } from 'vitest';
import { createScene, asNodeId, type DerivedDep, type RectPose } from '@weasel-js/core';
import { overlaysOf, type InvocationCtx, type OngoingHandle } from '@weasel-js/routing';
import { PATH_L, PATH_M } from '@weasel-js/geom';
import { createConnectAction } from './connect';
import {
  DIAGRAM_EDGE,
  OFF_PAGE_STUB,
  bezier,
  edgeDerivePath,
  edgeRouter,
  ROUTERS,
  orthogonal,
  routerOf,
  straight,
  withDiagramRegistry,
  type Router,
} from './edge';
import { diagramEdgeOf } from './edgeTrait';
import type { Port } from './types';

const port = (id: string, x: number, y: number, normal: Port['normal'] = null): Port =>
  ({ id, nodeId: 'n', point: { x, y }, normal });

const req = (from: Port, to: Port, waypoints: { x: number; y: number }[] = []) =>
  ({ from, to, waypoints });

describe('straight', () => {
  it('runs end to end', () => {
    expect(straight(req(port('a', 0, 0), port('b', 100, 50))))
      .toEqual([{ x: 0, y: 0 }, { x: 100, y: 50 }]);
  });

  it('passes through the waypoints in order', () => {
    expect(straight(req(port('a', 0, 0), port('b', 100, 0), [{ x: 40, y: 20 }])))
      .toEqual([{ x: 0, y: 0 }, { x: 40, y: 20 }, { x: 100, y: 0 }]);
  });
});

describe('orthogonal', () => {
  it('leaves along a horizontal normal before turning', () => {
    expect(orthogonal(req(port('a', 0, 0, { x: 1, y: 0 }), port('b', 100, 50))))
      .toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }]);
  });

  it('leaves along a vertical normal before turning', () => {
    expect(orthogonal(req(port('a', 0, 0, { x: 0, y: 1 }), port('b', 100, 50))))
      .toEqual([{ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 100, y: 50 }]);
  });

  it('adds no elbow when the ends already share an axis', () => {
    expect(orthogonal(req(port('a', 0, 0, { x: 1, y: 0 }), port('b', 100, 0))))
      .toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }]);
  });

  it('routes around the destination when two aligned ports both face east', () => {
    const ends = req(port('a', 100, 20, { x: 1, y: 0 }), port('b', 400, 20, { x: 1, y: 0 }));
    expect(orthogonal({
      ...ends, fromBox: { x: 0, y: 0, width: 100, height: 40 }, toBox: { x: 300, y: 0, width: 100, height: 40 },
    })).toEqual([
      { x: 100, y: 20 }, { x: 116, y: 20 }, { x: 116, y: -16 },
      { x: 416, y: -16 }, { x: 416, y: 20 }, { x: 400, y: 20 },
    ]);
  });

  it('leaves and approaches aligned north ports from above', () => {
    expect(orthogonal(req(port('a', 50, 0, { x: 0, y: -1 }), port('b', 350, 0, { x: 0, y: -1 }))))
      .toEqual([{ x: 50, y: 0 }, { x: 50, y: -16 }, { x: 350, y: -16 }, { x: 350, y: 0 }]);
  });

  it('turns through a waypoint rather than around it', () => {
    const pts = orthogonal(req(port('a', 0, 0, { x: 1, y: 0 }), port('b', 100, 100),
      [{ x: 50, y: 50 }]));
    expect(pts).toContainEqual({ x: 50, y: 50 });
    // Every leg is axis-aligned.
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      expect(a.x === b.x || a.y === b.y).toBe(true);
    }
  });

  it('arrives along the receiving port, turning twice when both face the same axis', () => {
    expect(orthogonal(req(port('a', 0, 0, { x: 1, y: 0 }), port('b', 100, 50, { x: -1, y: 0 }))))
      .toEqual([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }, { x: 100, y: 50 }]);
  });

  it('turns twice on a shared vertical axis too', () => {
    expect(orthogonal(req(port('a', 0, 0, { x: 0, y: 1 }), port('b', 100, 50, { x: 0, y: -1 }))))
      .toEqual([{ x: 0, y: 0 }, { x: 0, y: 25 }, { x: 100, y: 25 }, { x: 100, y: 50 }]);
  });

  it('keeps the single elbow when the two ends face different axes', () => {
    expect(orthogonal(req(port('a', 0, 0, { x: 1, y: 0 }), port('b', 100, 50, { x: 0, y: -1 }))))
      .toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }]);
  });

  it('leaves horizontally when the port has no facing at all', () => {
    expect(orthogonal(req(port('a', 0, 0, null), port('b', 100, 50))))
      .toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }]);
  });
});

describe('bezier', () => {
  const pts = bezier(req(port('a', 0, 0, { x: 1, y: 0 }), port('b', 100, 100, { x: -1, y: 0 })));

  it('starts at one end and lands on the other', () => {
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[pts.length - 1]!.x).toBeCloseTo(100, 6);
    expect(pts[pts.length - 1]!.y).toBeCloseTo(100, 6);
  });

  it('leaves along the departing port\'s normal', () => {
    // The second sample is still essentially on the outgoing tangent.
    expect(pts[1]!.x).toBeGreaterThan(0);
    expect(Math.abs(pts[1]!.y)).toBeLessThan(pts[1]!.x);
  });

  it('arrives against the receiving port\'s normal', () => {
    const last = pts[pts.length - 1]!;
    const prev = pts[pts.length - 2]!;
    // Coming in from the left, since `to` faces left.
    expect(prev.x).toBeLessThan(last.x);
  });

  it('samples a smooth run rather than two points', () => {
    expect(pts.length).toBeGreaterThan(8);
  });

  it('holds the straight run between two waypoints level on one axis', () => {
    const run = bezier(req(port('a', 0, 0, { x: 0, y: 1 }), port('b', 200, 200, { x: 0, y: -1 }), [{ x: 100, y: 80 }, { x: 100, y: 120 }]));
    const between = run.filter((p) => p.y > 80 && p.y < 120);
    expect(between.length).toBeGreaterThan(0);
    for (const p of between) expect(p.x).toBeCloseTo(100, 6);
  });

  it('keeps a long leg between two facing ports within the band they span', () => {
    const wide = bezier(req(port('a', 0, 0, { x: 0, y: 1 }), port('b', 600, 40, { x: 0, y: -1 })));
    for (const p of wide) {
      expect(p.y).toBeGreaterThanOrEqual(-1e-6);
      expect(p.y).toBeLessThanOrEqual(40 + 1e-6);
    }
  });
});

describe('routerOf', () => {
  it('picks the router an edge names, and straight for none or an unknown key', () => {
    expect(routerOf({ router: 'orthogonal' })).toBe(ROUTERS['orthogonal']);
    expect(routerOf({})).toBe(straight);
    expect(routerOf({ router: 'nope' })).toBe(straight);
    for (const key of ['toString', 'constructor', 'valueOf']) expect(routerOf({ router: key })).toBe(straight);
    const mine = () => [];
    expect(routerOf({ router: 'mine' }, { mine })).toBe(mine);
  });

  it("falls back to the table's own straight, then the shipped one, as the connect preview does", () => {
    const own: Router = ({ from, to }) => [from.point, { x: 7, y: 7 }, to.point];
    for (const [routers, drawn] of [[{ straight: own }, own], [{ orthogonal }, straight]] as const) {
      expect(routerOf({ router: 'nope' }, routers)).toBe(drawn);
      const a = { node: { id: 'a', kind: 'mark' as const, data: { diagram: {} } }, pose: { x: 0, y: 0, width: 40, height: 40 } };
      const b = { node: { id: 'b', kind: 'mark' as const, data: { diagram: {} } }, pose: { x: 200, y: 60, width: 40, height: 40 } };
      const edge = { data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, router: 'nope' } } };
      const committed = edgeRouter<RectPose>({ routers })(edge, [a, b] as never)!;
      const { invoker } = createConnectAction<RectPose>({ participants: () => [a, b], routers, router: 'nope', commit: () => {} });
      if (invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
      const ctx = {
        world: committed.to.point, deps: {},
        drag: { affordance: { kind: 'layer:diagram-ports', payload: { targetId: 'a', nodeId: 'a', portId: 'e', port: committed.from } } },
      } as unknown as InvocationCtx;
      const handle = invoker.start(ctx) as OngoingHandle;
      handle.onMove!(ctx);
      expect(overlaysOf(handle)[0]).toMatchObject({ kind: 'polyline', points: committed.points });
    }
  });
});

describe('diagramEdgeOf', () => {
  it('reads an edge trait', () => {
    expect(diagramEdgeOf({ data: { diagram: { from: {}, to: {} } } })).toEqual({ from: {}, to: {} });
  });

  it('is null for a participant trait, which names no ends', () => {
    expect(diagramEdgeOf({ data: { diagram: { outline: 'rect' } } })).toBeNull();
  });

  it('is null for a node with no trait at all', () => {
    expect(diagramEdgeOf({ data: {} })).toBeNull();
  });
});

describe('edgeDerivePath', () => {
  const box = (x: number, y: number): RectPose => ({ x, y, width: 40, height: 40 });
  const dep = (pose: RectPose, data: unknown = { diagram: {} }): DerivedDep<RectPose> =>
    ({
      node: { id: asNodeId(`n${pose.x},${pose.y}`), kind: 'mark', layer: 'main', parent: null, pose, data } as never,
      pose,
      path: null,
    });

  const edgeNode = (edge: unknown) => ({ data: { diagram: edge } });
  const derive = edgeDerivePath<RectPose>();

  it('runs from one node to the other', () => {
    const path = derive(edgeNode({ from: {}, to: {} }), [dep(box(0, 0)), dep(box(200, 0))]);
    const coords = [...(path as { coords: Float32Array }).coords];
    // Left box's east port to right box's west port.
    expect(coords.slice(0, 2)).toEqual([40, 20]);
    expect(coords.slice(-2)).toEqual([200, 20]);
  });

  it('picks the port facing the other end, not the nearest one', () => {
    // The target is below, so the south port wins even though east is nearer.
    const path = derive(edgeNode({ from: {}, to: {} }), [dep(box(0, 0)), dep(box(0, 200))]);
    expect([...(path as { coords: Float32Array }).coords].slice(0, 2)).toEqual([20, 40]);
  });

  it('honors a named port over the facing one', () => {
    const path = derive(edgeNode({ from: { port: 'n' }, to: {} }), [dep(box(0, 0)), dep(box(200, 0))]);
    expect([...(path as { coords: Float32Array }).coords].slice(0, 2)).toEqual([20, 0]);
  });

  it('falls back to the facing port when the named one is gone', () => {
    const path = derive(edgeNode({ from: { port: 'nope' }, to: {} }),
      [dep(box(0, 0)), dep(box(200, 0))]);
    expect([...(path as { coords: Float32Array }).coords].slice(0, 2)).toEqual([40, 20]);
  });

  it('takes whichever of a named port\'s places faces the other end', () => {
    const exit = { diagram: { ports: [{ id: 'no', at: { u: 0.5, v: 1 }, sites: [{ u: 0.5, v: 0 }] }] } };
    const start = (to: RectPose) =>
      [...(derive(edgeNode({ from: { port: 'no' }, to: {} }), [dep(box(0, 0), exit), dep(to)]) as { coords: Float32Array }).coords].slice(0, 2);
    expect(start(box(100, 200))).toEqual([20, 40]);
    expect(start(box(100, -200))).toEqual([20, 0]);
  });

  it('keeps a named port at its anchor when none of its places faces the other end', () => {
    // A self-loop aims at its own center, which every place faces away from.
    const exit = { diagram: { ports: [{ id: 'no', at: { u: 0.5, v: 1 }, sites: [{ u: 0.5, v: 0 }] }] } };
    const from = dep(box(0, 0), exit);
    const path = derive(edgeNode({ from: { port: 'no' }, to: { port: 'no' } }), [from, from]);
    expect([...(path as { coords: Float32Array }).coords].slice(0, 2)).toEqual([20, 40]);
  });

  it('aims an end at its first waypoint rather than at the other node', () => {
    // The other node is to the right, but the wire leaves for a point above.
    const path = derive(edgeNode({ from: {}, to: {}, waypoints: [{ x: 20, y: -100 }] }), [dep(box(0, 0)), dep(box(200, 0))]);
    expect([...(path as { coords: Float32Array }).coords].slice(0, 2)).toEqual([20, 0]);
  });

  it('routes through the waypoints an author dragged', () => {
    const path = derive(
      edgeNode({ from: {}, to: {}, waypoints: [{ x: 120, y: 90 }] }),
      [dep(box(0, 0)), dep(box(200, 0))],
    );
    const coords = [...(path as { coords: Float32Array }).coords];
    expect(coords.slice(2, 4)).toEqual([120, 90]);
  });

  it('picks a router by key', () => {
    const path = derive(edgeNode({ from: {}, to: {}, router: 'orthogonal' }),
      [dep(box(0, 0)), dep(box(200, 100))]);
    expect([...(path as { coords: Float32Array }).coords].length).toBeGreaterThan(4);
  });

  it('falls back to straight for a router key nobody registered', () => {
    const path = derive(edgeNode({ from: {}, to: {}, router: 'nope' }),
      [dep(box(0, 0)), dep(box(200, 0))]);
    expect([...(path as { coords: Float32Array }).coords]).toHaveLength(4);
  });

  it('takes a consumer router table', () => {
    const diagonal: Router = (r) => [r.from.point, { x: 1, y: 2 }, r.to.point];
    const custom = edgeDerivePath<RectPose>({ routers: { diagonal } });
    const path = custom(edgeNode({ from: {}, to: {}, router: 'diagonal' }),
      [dep(box(0, 0)), dep(box(200, 0))]);
    expect([...(path as { coords: Float32Array }).coords].slice(2, 4)).toEqual([1, 2]);
  });

  it('draws nothing when an endpoint is gone', () => {
    expect(derive(edgeNode({ from: {}, to: {} }), [dep(box(0, 0)), undefined])).toBeNull();
  });

  it('draws nothing when an endpoint takes no part in the diagram', () => {
    // No trait means no ports, and an edge to nowhere paints nothing rather
    // than a line to the origin.
    expect(derive(edgeNode({ from: {}, to: {} }), [dep(box(0, 0)), dep(box(200, 0), {})]))
      .toBeNull();
  });

  it('draws nothing for a node that is not an edge', () => {
    expect(derive({ data: { diagram: { outline: 'rect' } } }, [dep(box(0, 0)), dep(box(200, 0))]))
      .toBeNull();
  });

  it('draws a split edge as two open stubs along its ports\' normals, each ending where its end marker goes', () => {
    const split = edgeNode({ from: {}, to: {}, offPage: { ref: 'A', from: 'p1', to: 'p2' } });
    const path = derive(split, [dep(box(0, 0)), dep(box(200, 0))]) as { commands: Uint8Array; coords: Float32Array };
    // The start stub leaves the east port and ends at its tag, so its end
    // marker points out to the tag; the end stub ends on the west port, so its
    // arrowhead points into the shape.
    expect([...path.commands]).toEqual([PATH_M, PATH_L, PATH_M, PATH_L]);
    expect([...path.coords]).toEqual([40, 20, 40 + OFF_PAGE_STUB, 20, 200 - OFF_PAGE_STUB, 20, 200, 20]);
  });

  it('answers a split edge\'s route with its stubs', () => {
    const split = edgeNode({ from: {}, to: {}, offPage: { ref: 'A', from: 'p1', to: 'p2' } });
    const route = edgeRouter<RectPose>()(split, [dep(box(0, 0)), dep(box(200, 0))])!;
    expect(route.stubs).toEqual([
      [{ x: 40, y: 20 }, { x: 40 + OFF_PAGE_STUB, y: 20 }],
      [{ x: 200 - OFF_PAGE_STUB, y: 20 }, { x: 200, y: 20 }],
    ]);
    expect(edgeRouter<RectPose>()(edgeNode({ from: {}, to: {} }), [dep(box(0, 0)), dep(box(200, 0))])!.stubs).toBeUndefined();
  });

  it('draws a split edge without running its router', () => {
    const mine = vi.fn<Router>(() => { throw new Error('crosses a page'); });
    const split = edgeNode({ from: {}, to: {}, router: 'mine', waypoints: [{ x: 90, y: 50 }], offPage: { ref: 'A', from: 'p1', to: 'p2' } });
    const deps = [dep(box(0, 0)), dep(box(200, 0))];
    const route = edgeRouter<RectPose>({ routers: { mine } })(split, deps)!;
    expect(route).toMatchObject({ routerKey: 'mine', router: mine });
    expect(route.points).toEqual([route.from.point, { x: 90, y: 50 }, route.to.point]);
    expect(edgeDerivePath<RectPose>({ routers: { mine } })(split, deps)).not.toBeNull();
    expect(mine).not.toHaveBeenCalled();
  });
});

describe('withDiagramRegistry', () => {
  it('registers the edge router so an edge round-trips through toJSON', () => {
    const registry = withDiagramRegistry<RectPose>();
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 90, y: 0, width: 10, height: 10 }, data: {} });
    const edge = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {} } },
      dependsOn: [a, b],
      derivePath: registry.derivePath![DIAGRAM_EDGE],
    });
    const json = scene.toJSON();
    const node = json.nodes.find((n) => n.id === (edge as string))!;
    expect(node.derivePathKey).toBe(DIAGRAM_EDGE);
  });

  it("keeps a consumer's own key on a collision", () => {
    const mine = () => null;
    const registry = withDiagramRegistry<RectPose>({ derivePath: { [DIAGRAM_EDGE]: mine } });
    expect(registry.derivePath![DIAGRAM_EDGE]).toBe(mine);
  });
});
