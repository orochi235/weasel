import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import {
  ActionDisabledReason, type ActionDeps, type ImmediateInvoker, type InvocationCtx, type OngoingHandle,
  type OngoingInvoker,
} from '@weasel-js/routing';
import type { Point as Vec2 } from '@weasel-js/geom';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from './edge';
import type { DiagramEdge } from './edgeTrait';
import { diagramScene, edgeIdOf, type DiagramData } from './fromData';
import { buildGraph } from './graph';
import { layered } from './layered';
import { planOf } from './layout';
import { applyLayout } from './layoutAction';
import { sceneParticipants } from './portLayer';
import { routesOf } from './routeWrites';
import { createResetRouteAction } from './routeCommands';
import { commitRouteToScene } from './waypointAction';
import { waypointFollower } from './waypointFollower';
import { moveAction } from '@weasel-js/editing';
import * as coreOps from '@weasel-js/core/ops';

const edgeOf = (scene: { get(id: never): { data: unknown } | undefined }, id: string) =>
  (scene.get(id as never)!.data as { diagram: DiagramEdge }).diagram;

describe('a route edit in a scene', () => {
  const DATA: DiagramData = {
    nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }, { id: 'c', lines: ['c'] }],
    edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }, { from: 'c', to: 'b' }],
  };
  const AB = edgeIdOf({ from: 'a', to: 'b' });

  function load() {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], initial: diagramScene(DATA) as never, registry: withDiagramRegistry(),
    });
    const relayout = () => {
      const graph = buildGraph<RectPose>(sceneParticipants(scene as never));
      const plan = planOf(layered, graph);
      applyLayout(scene, plan.moves, { routes: routesOf(graph, plan) });
    };
    return { scene, relayout };
  }

  it('is one undo entry, and owns the route from then on', () => {
    const { scene } = load();
    const before = edgeOf(scene, AB);
    commitRouteToScene({ edgeId: AB, waypoints: [{ x: 500, y: 40 }] }, { deps: { scene } } as unknown as InvocationCtx);
    expect(edgeOf(scene, AB).waypoints).toEqual([{ x: 500, y: 40 }]);
    expect(edgeOf(scene, AB).laidOut).toBeUndefined();
    scene.undo();
    expect(edgeOf(scene, AB)).toEqual(before);
  });

  it('is cleared from every selected edge by Reset route, in one undo entry', () => {
    const { scene } = load();
    const AC = edgeIdOf({ from: 'a', to: 'c' });
    const ctx = { deps: { scene } } as unknown as InvocationCtx;
    commitRouteToScene({ edgeId: AB, waypoints: [{ x: 500, y: 40 }] }, ctx);
    commitRouteToScene({ edgeId: AC, waypoints: [{ x: 500, y: 90 }] }, ctx);
    const reset = createResetRouteAction<RectPose>({
      participants: sceneParticipants(scene as never), selected: () => [AB, AC, 'a'],
    });
    expect(reset.enabled!({ scene } as never)).toBe(true);
    (reset.invoker as ImmediateInvoker).run({ scene } as never, undefined);
    expect(edgeOf(scene, AB).waypoints).toBeUndefined();
    expect(edgeOf(scene, AC).waypoints).toBeUndefined();
    expect(reset.enabled!({ scene } as never)).not.toBe(true);
    scene.undo();
    expect(edgeOf(scene, AB).waypoints).toEqual([{ x: 500, y: 40 }]);
    expect(edgeOf(scene, AC).waypoints).toEqual([{ x: 500, y: 90 }]);
  });

  it('is disabled by a locked edge among those it would clear, and clears none of them', () => {
    const { scene } = load();
    const AC = edgeIdOf({ from: 'a', to: 'c' });
    const ctx = { deps: { scene } } as unknown as InvocationCtx;
    commitRouteToScene({ edgeId: AB, waypoints: [{ x: 500, y: 40 }] }, ctx);
    commitRouteToScene({ edgeId: AC, waypoints: [{ x: 500, y: 90 }] }, ctx);
    scene.setLocked(AB as never, true);
    const reset = createResetRouteAction<RectPose>({
      participants: sceneParticipants(scene as never), selected: () => [AB, AC],
    });
    expect(reset.enabled!({ scene } as never)).toBe(ActionDisabledReason.Locked);
    expect(() => (reset.invoker as ImmediateInvoker).run({ scene } as never, undefined)).not.toThrow();
    expect(edgeOf(scene, AB).waypoints).toEqual([{ x: 500, y: 40 }]);
    expect(edgeOf(scene, AC).waypoints).toEqual([{ x: 500, y: 90 }]);
  });

  it('survives a layout run afterward', () => {
    const { scene, relayout } = load();
    commitRouteToScene({ edgeId: AB, waypoints: [{ x: 500, y: 40 }] }, { deps: { scene } } as unknown as InvocationCtx);
    relayout();
    expect(edgeOf(scene, AB).waypoints).toEqual([{ x: 500, y: 40 }]);
  });
});

describe('waypointFollower', () => {
  type Scene = ReturnType<typeof twoShapes>['scene'];

  /** A and B side by side, and `ab` between them through (200, 100). */
  function twoShapes() {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    for (const [id, x] of [['A', 0], ['B', 300]] as const) {
      scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} } });
    }
    scene.add({
      id: 'ab' as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {}, waypoints: [{ x: 200, y: 100 }] } },
      dependsOn: ['A' as never, 'B' as never], derivePath: EDGE_DERIVE_PATH as never,
    });
    return { scene };
  }

  function drag(scene: Scene, ids: string[], during?: (handle: OngoingHandle) => void): void {
    const deps = {
      operands: { get: () => ids, adapterMethods: undefined }, scene, transformFollowers: [waypointFollower(scene)],
    } as unknown as ActionDeps;
    const at = (moving: boolean) => ({
      world: moving ? { x: 60, y: 25 } : { x: 50, y: 20 }, screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps,
      drag: moving ? { start: { x: 50, y: 20 }, current: { x: 60, y: 25 }, delta: { x: 10, y: 5 } } : undefined,
    }) as unknown as InvocationCtx;
    const handle = (moveAction.invoker as OngoingInvoker).start(at(false), undefined) as OngoingHandle;
    handle.onMove!(at(true));
    during?.(handle);
    handle.onEnd!(at(true), 'commit');
  }

  const waypoints = (scene: Scene): readonly Vec2[] | undefined => edgeOf(scene as never, 'ab').waypoints;

  it('carries the waypoints with a move of both ends, previewed and in the move\'s undo entry', () => {
    const { scene } = twoShapes();
    drag(scene, ['A', 'B'], (handle) => {
      expect([...handle.previewIds!()!]).toContain('ab');
      expect((handle.previewData!('ab') as { diagram: DiagramEdge }).diagram.waypoints).toEqual([{ x: 210, y: 105 }]);
    });
    expect(scene.get('A' as never)!.pose).toMatchObject({ x: 10, y: 5 });
    expect(waypoints(scene)).toEqual([{ x: 210, y: 105 }]);
    scene.undo();
    expect(scene.get('A' as never)!.pose).toMatchObject({ x: 0, y: 0 });
    expect(waypoints(scene)).toEqual([{ x: 200, y: 100 }]);
  });

  it('leaves them where they are when only one end moves', () => {
    const { scene } = twoShapes();
    drag(scene, ['A']);
    expect(scene.get('A' as never)!.pose).toMatchObject({ x: 10, y: 5 });
    expect(waypoints(scene)).toEqual([{ x: 200, y: 100 }]);
  });

  it('leaves a locked edge\'s waypoints where they are, and the move of its ends goes through', () => {
    const { scene } = twoShapes();
    scene.setLocked('ab' as never, true);
    drag(scene, ['A', 'B'], (handle) => expect([...(handle.previewIds?.() ?? [])]).not.toContain('ab'));
    expect(scene.get('A' as never)!.pose).toMatchObject({ x: 10, y: 5 });
    expect(waypoints(scene)).toEqual([{ x: 200, y: 100 }]);
  });
});

describe('waypointFollower with derived and regrouped ends', () => {
  const DATA: DiagramData = {
    nodes: [
      { id: 'a', lines: ['a'], at: { x: 0, y: 0 } }, { id: 'a2', lines: ['a2'], at: { x: 0, y: 100 } },
      { id: 'b', lines: ['b'], at: { x: 400, y: 0 } }, { id: 'c', lines: ['c'], at: { x: 400, y: 300 } },
    ],
    edges: [
      { from: 'g1', to: 'g2', waypoints: [{ x: 200, y: -80 }] },
      { from: 'g1', to: 'c', waypoints: [{ x: 200, y: 300 }] },
    ],
    clusters: [{ id: 'g1', members: ['a', 'a2'] }, { id: 'g2', members: ['b'] }],
  };
  const G12 = edgeIdOf({ from: 'g1', to: 'g2' });
  const G1C = edgeIdOf({ from: 'g1', to: 'c' });

  function load() {
    return createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], initial: diagramScene(DATA, { layout: 'none' }) as never, registry: withDiagramRegistry(),
    });
  }
  const shifted = (scene: ReturnType<typeof load>, ids: string[], d = { x: 30, y: 20 }) =>
    new Map(ids.map((id) => {
      const p = scene.get(id as never)!.pose;
      return [id, { ...p, x: p.x + d.x, y: p.y + d.y }] as const;
    }));
  const previewed = (scene: ReturnType<typeof load>, ids: string[]) =>
    new Map(waypointFollower(scene).preview(shifted(scene, ids), new Map()).map((n) => [n.id, (n.data as { diagram: DiagramEdge }).diagram.waypoints]));
  const finished = (scene: ReturnType<typeof load>, ids: string[]) => {
    const frame = shifted(scene, ids);
    const ops = [...frame].map(([id, to]) => coreOps.setPose({ id, from: scene.get(id as never)!.pose, to }));
    const adapter = {
      setPose: (id: string, pose: RectPose) => scene.setPose(id as never, pose),
      setData: (id: string, data: unknown) => scene.update(id as never, { data }),
    };
    scene.applyBatch(waypointFollower(scene).finish(ops, 'Move') as never, 'Move', adapter);
  };

  it('carries the waypoints of an edge between two clusters whose members all move together', () => {
    const scene = load();
    expect(previewed(scene, ['a', 'a2', 'b']).get(G12)).toEqual([{ x: 230, y: -60 }]);
    finished(scene, ['a', 'a2', 'b']);
    expect(edgeOf(scene, G12).waypoints).toEqual([{ x: 230, y: -60 }]);
  });

  it('carries the waypoints of an edge between a cluster and a node moved together, the cluster once', () => {
    const scene = load();
    expect(previewed(scene, ['a', 'a2', 'c']).get(G1C)).toEqual([{ x: 230, y: 320 }]);
    // Naming the cluster beside its members moves it once, not twice.
    expect(previewed(scene, ['a', 'a2', 'c', 'g1']).get(G1C)).toEqual([{ x: 230, y: 320 }]);
  });

  it('leaves the waypoints alone when only some of a cluster\'s members move', () => {
    const scene = load();
    expect(previewed(scene, ['a', 'b']).has(G12)).toBe(false);
  });

  it('carries the waypoints when both ends are regrouped under a moved parent with their poses unchanged', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: 'G' as never, kind: 'group', layer: 'main', pose: { x: 50, y: 30, width: 500, height: 200 }, data: {} } as never);
    for (const [id, x] of [['A', 0], ['B', 300]] as const) {
      scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} } });
    }
    scene.add({
      id: 'ab' as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {}, waypoints: [{ x: 200, y: 100 }] } },
      dependsOn: ['A' as never, 'B' as never], derivePath: EDGE_DERIVE_PATH as never,
    });
    const ops = ['A', 'B'].flatMap((id) => {
      const pose = scene.get(id as never)!.pose;
      return [coreOps.reparent({ id, fromParentId: null, toParentId: 'G' }), coreOps.setPose({ id, from: pose, to: pose })];
    });
    const out = waypointFollower(scene).finish(ops, 'Group');
    const write = out?.find((op) => op.name === 'setData');
    expect(write).toBeDefined();
    expect(((write!.args as { to: { diagram: DiagramEdge } }).to.diagram.waypoints)).toEqual([{ x: 250, y: 130 }]);
  });
});

