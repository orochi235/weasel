import { describe, expect, it, vi } from 'vitest';
import {
  IDENTITY_POSE_COMPOSITION, asNodeId, createScene, createSnapOutcomeStore, pathSnapSource, type SnapDep,
  type SnapOutcomeStore, type SnapSource,
} from '@weasel-js/core';
import { pathFromD, type Point as Vec2 } from '@weasel-js/geom';
import type { ImmediateInvoker, InvocationCtx } from '@weasel-js/routing';
import { createSnapSession2dForTests } from '@weasel-js/core/test-seams';
import type { GraphNodeLike } from './graph';
import { WAYPOINT_AFFORDANCE_KIND, routeStateOf } from './waypointLayer';
import { createEdgeEnds } from './edgeEndLayer';
import { createRemoveWaypointAction } from './routeCommands';
import { createRouteEditAction, routedData, type RouteEdit, type RouteEditOptions } from './waypointAction';
import { pinSegment, type RouteHandle } from './waypoints';

interface Rect { x: number; y: number; width: number; height: number }
type AnyScene = Parameters<typeof createSnapSession2dForTests>[0]['scene'];
type Mods = Partial<typeof KEYS>;

const KEYS = { alt: false, shift: false, meta: false, ctrl: false };

const shape = (id: string, x: number, y: number) => ({
  node: { id, kind: 'mark', data: { diagram: {} } } as GraphNodeLike,
  pose: { x, y, width: 100, height: 40 } as Rect,
});

const edge = (id: string, to: string, diagram: Record<string, unknown>) => ({
  node: { id, kind: 'mark', dependsOn: ['A', to], data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, ...diagram }, stroke: 1 } } as GraphNodeLike,
  pose: { x: 0, y: 0, width: 0, height: 0 } as Rect,
});

/** A at the origin, B 300 to its right, C below B. `ab` runs straight from
 *  (100, 20) to (300, 20) through `waypoints`; `ac` runs orthogonal from
 *  (100, 20) out to x = 200, down to y = 220, and in to (300, 220); so does `av`,
 *  routed `avoid` with no stored route. */
const participants = (waypoints: Vec2[] = []) => () => [
  shape('A', 0, 0), shape('B', 300, 0), shape('C', 300, 200),
  edge('ab', 'B', { router: 'straight', ...(waypoints.length > 0 ? { waypoints, laidOut: waypoints } : {}) }),
  edge('ac', 'C', { router: 'orthogonal' }),
  edge('av', 'C', { router: 'avoid' }),
];

const press = (edgeId: string, handle: RouteHandle) => ({
  kind: WAYPOINT_AFFORDANCE_KIND,
  payload: { targetId: edgeId, edgeId, handle },
});

/** Grid lines every `step` on both axes, for pointer probes. */
const grid = (step: number): SnapSource => ({
  id: 'grid', tier: 'fallback', reachPx: Infinity, roles: ['origin', 'pointer'],
  *collect(q) {
    for (const p of q.probes) {
      yield { probe: p.id, locus: { at: { x: Math.round(p.at.x / step) * step, y: p.at.y }, dirs: [{ x: 0, y: 1 }] } };
      yield { probe: p.id, locus: { at: { x: p.at.x, y: Math.round(p.at.y / step) * step }, dirs: [{ x: 1, y: 0 }] } };
    }
  },
});

const emptyScene = () => createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] }) as unknown as AnyScene;

/** A `snap` dep as a canvas builds it: `canvas` less the gesture's `omit`,
 *  then the gesture's own `sources`, at a zoom of `scale`. */
function canvasSnap(
  canvas: readonly SnapSource[],
  o: { scene?: AnyScene; scale?: number; store?: SnapOutcomeStore } = {},
): SnapDep {
  const scene = o.scene ?? emptyScene();
  const scale = o.scale ?? 1;
  const store = o.store ?? createSnapOutcomeStore();
  return {
    begin: ({ plane: _plane, sources = [], omit = [], ...req }) => createSnapSession2dForTests({
      scene, view: { x: 0, y: 0, scale: { x: scale, y: scale } }, reachPx: 8, store,
      sources: [...canvas.filter((s) => !omit.includes(s.id)), ...sources], ...req,
    }),
  };
}

interface CtxOptions { scene?: AnyScene; affordance?: unknown; scale?: number; snap?: SnapDep; mods?: Mods }

function ctxAt(start: Vec2, x: number, y: number, o: CtxOptions = {}): InvocationCtx {
  const scale = o.scale ?? 1;
  return {
    world: { x, y },
    screen: { x, y },
    modifiers: { ...KEYS, ...o.mods },
    deps: { ...(o.scene === undefined ? {} : { scene: o.scene }), view: { get: () => ({ x: 0, y: 0, scale: { x: scale, y: scale } }) }, ...(o.snap ? { snap: o.snap } : {}) },
    drag: { start, current: { x, y }, delta: { x: x - start.x, y: y - start.y }, ...(o.affordance !== undefined ? { affordance: o.affordance } : {}) },
  } as unknown as InvocationCtx;
}

function open(
  opts: Partial<RouteEditOptions<Rect>>, edgeId: string, handle: RouteHandle, waypoints: Vec2[] = [],
  o: Omit<CtxOptions, 'affordance'> = {},
) {
  const invoker = createRouteEditAction<Rect>({ participants: participants(waypoints), selected: () => [edgeId], ...opts }).invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const start = handle.at;
  const handleOf = invoker.start(ctxAt(start, start.x, start.y, { ...o, affordance: press(edgeId, handle) }));
  return { handle: handleOf, at: (x: number, y: number) => ctxAt(start, x, y, o) };
}

/** The waypoints committed by dragging `handle` of `edgeId` to `to`. */
function dragTo(
  edgeId: string, handle: RouteHandle, to: Vec2, o: Omit<CtxOptions, 'affordance'> & { waypoints?: Vec2[] } = {},
): readonly Vec2[] | undefined {
  const commit = vi.fn();
  const { waypoints = [], ...ctxOpts } = o;
  const { handle: h, at } = open({ commit }, edgeId, handle, waypoints, ctxOpts);
  h.onMove!(at(to.x, to.y));
  h.onEnd!(at(to.x, to.y), 'commit');
  return (commit.mock.calls[0]?.[0] as RouteEdit | undefined)?.waypoints;
}

const waypointsOf = (data: unknown) => ((data as { diagram: { waypoints?: Vec2[] } }).diagram.waypoints);

const VERTEX: RouteHandle = { kind: 'vertex', index: 0, at: { x: 200, y: 100 } };
const ONE_BEND = [{ x: 200, y: 100 }];
const AC_UPRIGHT: RouteHandle = { kind: 'segment', index: 1, axis: 'y', at: { x: 200, y: 120 } };

describe('createRouteEditAction', () => {
  it('declares view, so a custom commit can read deps.view through the dev deps proxy', () => {
    const action = createRouteEditAction<Rect>({ participants: participants(ONE_BEND), selected: () => [], commit: vi.fn() });
    expect(action.requires).toContain('view');
  });

  it('inserts a waypoint from a leg\'s hollow dot, previewing the edge as the commit writes it', () => {
    const commit = vi.fn();
    const { handle, at } = open({ commit }, 'ab', { kind: 'insert', leg: 0, at: { x: 200, y: 20 } });
    handle.onMove!(at(210, 100));
    expect([...handle.previewIds!()!]).toEqual(['ab']);
    const preview = handle.previewData!('ab');
    expect(waypointsOf(preview)).toEqual([{ x: 210, y: 100 }]);
    expect((preview as { stroke: unknown }).stroke).toBe(1);
    handle.onEnd!(at(210, 100), 'commit');
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]![0]).toEqual({ edgeId: 'ab', waypoints: [{ x: 210, y: 100 }] } satisfies RouteEdit);
  });

  it('keeps the grab offset when a dot is pressed off its center', () => {
    const commit = vi.fn();
    const invoker = createRouteEditAction<Rect>({ participants: participants(ONE_BEND), selected: () => ['ab'], commit }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const start = { x: 203, y: 102 };
    const handle = invoker.start(ctxAt(start, start.x, start.y, { affordance: press('ab', VERTEX) }));
    handle.onEnd!(ctxAt(start, 233, 152), 'commit');
    expect(commit.mock.calls[0]![0].waypoints).toEqual([{ x: 230, y: 150 }]);
  });

  it('writes nothing when canceled', () => {
    const commit = vi.fn();
    const { handle, at } = open({ commit }, 'ab', { kind: 'insert', leg: 0, at: { x: 200, y: 20 } });
    handle.onMove!(at(210, 100));
    handle.onEnd!(at(210, 100), 'cancel');
    expect(commit).not.toHaveBeenCalled();
  });

  it('writes nothing for a press released where it began', () => {
    const commit = vi.fn();
    const { handle, at } = open({ commit }, 'ab', { kind: 'insert', leg: 0, at: { x: 200, y: 20 } });
    handle.onEnd!(at(200, 20), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('writes nothing for a segment dragged along its length, which it does not slide', () => {
    expect(dragTo('ac', AC_UPRIGHT, { x: 200, y: 160 })).toBeUndefined();
    expect(dragTo('ac', { kind: 'segment', index: 0, axis: 'x', at: { x: 150, y: 20 } }, { x: 180, y: 20 })).toBeUndefined();
  });

  describe('when the edge changes under the drag', () => {
    /** Drag `ab`'s bend, and swap the participants for `next` partway. */
    function swapMidDrag(next: ReturnType<typeof participants>) {
      const commit = vi.fn();
      let source = participants(ONE_BEND);
      const live = () => source();
      const invoker = createRouteEditAction<Rect>({ participants: live, selected: () => ['ab'], commit }).invoker!;
      if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
      const start = VERTEX.at;
      const h = invoker.start(ctxAt(start, start.x, start.y, { affordance: press('ab', VERTEX) }));
      h.onMove!(ctxAt(start, 230, 150));
      expect(h.previewIds!()).toEqual(['ab']);
      source = next;
      h.onMove!(ctxAt(start, 240, 150));
      const preview = { ids: h.previewIds!(), data: h.previewData!('ab') };
      h.onEnd!(ctxAt(start, 240, 150), 'commit');
      return { preview, commit };
    }

    it('proposes nothing once its route changed, and the newer route stands', () => {
      const { preview, commit } = swapMidDrag(participants([{ x: 200, y: 100 }, { x: 250, y: 60 }]));
      expect(preview.ids).toBeNull();
      expect(preview.data).toBeUndefined();
      expect(commit).not.toHaveBeenCalled();
    });

    it('builds the preview and the commit on the data it has now when only its style changed', () => {
      const restyled = () => [...participants(ONE_BEND)()].map((p) => (p.node.id !== 'ab' ? p : {
        ...p, node: { ...p.node, data: { ...(p.node.data as object), stroke: 2 } },
      }));
      const { preview, commit } = swapMidDrag(restyled);
      expect(preview.ids).toEqual(['ab']);
      expect((preview.data as { stroke: unknown }).stroke).toBe(2);
      expect(waypointsOf(preview.data)).toEqual([{ x: 240, y: 150 }]);
      expect(commit.mock.calls[0]![0]).toEqual({ edgeId: 'ab', waypoints: [{ x: 240, y: 150 }] });
    });
  });

  it('drops the route the obstacle router stored for the old waypoints with any route edit', () => {
    const trait = { from: { port: 'e' }, to: { port: 'w' }, router: 'avoid', waypoints: [{ x: 150, y: -100 }], route: [{ x: 150, y: 20 }, { x: 150, y: -100 }] };
    expect(routedData({ diagram: trait }, trait as never, [])).toEqual({ diagram: { from: { port: 'e' }, to: { port: 'w' }, router: 'avoid' } });
    const moved = routedData({ diagram: trait }, trait as never, [{ x: 160, y: -100 }]);
    expect((moved as { diagram: { route?: unknown } }).diagram.route).toBeUndefined();
  });

  it('slides an orthogonal segment and writes every bend of the new route', () => {
    expect(dragTo('ac', AC_UPRIGHT, { x: 240, y: 130 })).toEqual([{ x: 240, y: 20 }, { x: 240, y: 220 }]);
  });

  it('snaps a dot into line with a neighboring stop within 6 screen pixels', () => {
    const snap = canvasSnap([]);
    expect(dragTo('ab', VERTEX, { x: 104, y: 97 }, { waypoints: ONE_BEND, snap })).toEqual([{ x: 100, y: 97 }]);
    expect(dragTo('ab', VERTEX, { x: 110, y: 97 }, { waypoints: ONE_BEND, snap })).toEqual([{ x: 110, y: 97 }]);
  });

  it('measures the snap in screen pixels', () => {
    const snap = canvasSnap([], { scale: 4 });
    expect(dragTo('ab', VERTEX, { x: 104, y: 97 }, { waypoints: ONE_BEND, snap, scale: 4 })).toEqual([{ x: 104, y: 97 }]);
  });

  it('snaps a sliding segment into line with a port', () => {
    const snap = canvasSnap([]);
    // In line with A's port at y = 20, the bend at x = 200 goes, and C's port end keeps its jog.
    expect(dragTo('ac', { kind: 'segment', index: 2, axis: 'x', at: { x: 250, y: 220 } }, { x: 250, y: 24 }, { snap }))
      .toEqual([{ x: 284, y: 20 }, { x: 284, y: 220 }]);
  });

  it('a vertex aligns to a neighbor on y and takes the grid on x', () => {
    const snap = canvasSnap([grid(10)]);
    const second: RouteHandle = { kind: 'vertex', index: 1, at: { x: 200, y: 100 } };
    expect(dragTo('ab', second, { x: 33, y: 52 }, { waypoints: [{ x: 200, y: 50 }, { x: 200, y: 100 }], snap }))
      .toEqual([{ x: 200, y: 50 }, { x: 30, y: 50 }]);
  });

  it('pins an avoid connector\'s dragged segment at its snapped offset', () => {
    const snap = canvasSnap([grid(10)]);
    const drawn = [{ x: 100, y: 20 }, { x: 200, y: 20 }, { x: 200, y: 220 }, { x: 300, y: 220 }];
    expect(dragTo('av', { kind: 'segment', index: 0, axis: 'x', at: { x: 150, y: 20 } }, { x: 150, y: 37 }, { snap }))
      .toEqual(pinSegment(drawn, [drawn[0]!, drawn[3]!], 0, 20));
  });

  it('a segment drag stays on its axis under Shift and Ctrl', () => {
    const snap = canvasSnap([grid(10)]);
    expect(dragTo('ac', AC_UPRIGHT, { x: 243, y: 137 }, { snap, mods: { shift: true } }))
      .toEqual([{ x: 240, y: 20 }, { x: 240, y: 220 }]);
    expect(dragTo('ac', AC_UPRIGHT, { x: 243, y: 137 }, { snap, mods: { ctrl: true } }))
      .toEqual([{ x: 243, y: 20 }, { x: 243, y: 220 }]);
  });

  it('Ctrl suspends every snap', () => {
    const snap = canvasSnap([grid(10)]);
    expect(dragTo('ab', VERTEX, { x: 104, y: 97 }, { waypoints: ONE_BEND, snap })).toEqual([{ x: 100, y: 100 }]);
    expect(dragTo('ab', VERTEX, { x: 104, y: 97 }, { waypoints: ONE_BEND, snap, mods: { ctrl: true } })).toEqual([{ x: 104, y: 97 }]);
  });

  it('Shift locks a vertex to 45° steps', () => {
    const snap = canvasSnap([]);
    expect(dragTo('ab', VERTEX, { x: 230, y: 103 }, { waypoints: ONE_BEND, snap, mods: { shift: true } })).toEqual([{ x: 230, y: 100 }]);
    expect(dragTo('ab', VERTEX, { x: 231, y: 129 }, { waypoints: ONE_BEND, snap, mods: { shift: true } })).toEqual([{ x: 230, y: 130 }]);
  });

  it('route marks reach the readout store', () => {
    const store = createSnapOutcomeStore();
    const { handle, at } = open({ commit: vi.fn() }, 'ab', VERTEX, ONE_BEND, { snap: canvasSnap([], { store }) });
    handle.onMove!(at(104, 97));
    expect(store.get()).toEqual([{ kind: 'line', from: { x: 100, y: 20 }, to: { x: 100, y: 97 } }]);
    handle.onEnd!(at(104, 97), 'commit');
    expect(store.get()).toEqual([]);
  });

  it.each(['node', 'layer', 'deleted'])('drops a waypoint edit when the edge becomes unavailable through its %s', (change) => {
    const scene = emptyScene();
    const id = asNodeId('ab');
    scene.add({ id, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
    const commit = vi.fn();
    const { handle, at } = open({ commit }, 'ab', VERTEX, ONE_BEND, { scene });
    handle.onMove!(at(104, 97));
    if (change === 'node') scene.setLocked(id, true);
    else if (change === 'layer') scene.setLayerLocked('main', true);
    else scene.remove(id);
    expect(handle.previewIds!()).toBeNull();
    handle.onEnd!(at(104, 97), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('draws no guides of its own', () => {
    const { handle, at } = open({ commit: vi.fn() }, 'ab', VERTEX, ONE_BEND, { snap: canvasSnap([]) });
    handle.onMove!(at(104, 97));
    expect(handle.overlay).toBeUndefined();
  });

  it('with no snap dep the drag is unsnapped and a segment keeps its axis', () => {
    expect(dragTo('ab', VERTEX, { x: 104, y: 97 }, { waypoints: ONE_BEND })).toEqual([{ x: 104, y: 97 }]);
    expect(dragTo('ac', AC_UPRIGHT, { x: 243, y: 137 })).toEqual([{ x: 243, y: 20 }, { x: 243, y: 220 }]);
  });

  it('the edited edge and shape anchors offer nothing', () => {
    const scene = emptyScene();
    scene.add({ kind: 'mark', layer: 'main', id: asNodeId('Z'), data: {}, pose: pathFromD('M150 150 L160 160') } as never);
    scene.add({ kind: 'mark', layer: 'main', id: asNodeId('ab'), data: {}, pose: pathFromD('M250 250 L260 260') } as never);
    const pathSnap: SnapSource = { ...pathSnapSource({ only: ['anchor'] }), gestures: ['point'] };
    expect(pathSnap.id).toBe('path-snap');
    expect(dragTo('ab', VERTEX, { x: 152, y: 152 }, { waypoints: ONE_BEND, snap: canvasSnap([pathSnap], { scene }) }))
      .toEqual([{ x: 152, y: 152 }]);
    // The same anchors under another id do snap, so the scene itself offers them.
    const anchors: SnapSource = { ...pathSnap, id: 'anchors' };
    expect(dragTo('ab', VERTEX, { x: 152, y: 152 }, { waypoints: ONE_BEND, snap: canvasSnap([anchors], { scene }) }))
      .toEqual([{ x: 150, y: 150 }]);
    expect(dragTo('ab', VERTEX, { x: 252, y: 252 }, { waypoints: ONE_BEND, snap: canvasSnap([anchors], { scene }) }))
      .toEqual([{ x: 252, y: 252 }]);
  });
});

describe('createRemoveWaypointAction', () => {
  const run = (opts: Partial<RouteEditOptions<Rect>>, edgeId: string, handle: RouteHandle, waypoints: Vec2[] = []) =>
    (createRemoveWaypointAction<Rect>({ participants: participants(waypoints), selected: () => [edgeId], ...opts }).invoker as ImmediateInvoker)
      .run({} as never, { world: { x: handle.at.x, y: handle.at.y }, affordance: press(edgeId, handle) });

  it('removes a waypoint on a double-click of its dot', () => {
    const commit = vi.fn();
    run({ commit }, 'ab', { kind: 'vertex', index: 0, at: { x: 200, y: 100 } }, [{ x: 200, y: 100 }]);
    expect(commit.mock.calls[0]![0]).toEqual({ edgeId: 'ab', waypoints: [] });
  });

  it('does nothing on a leg\'s hollow dot, or a segment it cannot straighten', () => {
    const commit = vi.fn();
    run({ commit }, 'ab', { kind: 'insert', leg: 0, at: { x: 200, y: 20 } });
    run({ commit }, 'ac', { kind: 'segment', index: 1, axis: 'y', at: { x: 200, y: 120 } });
    expect(commit).not.toHaveBeenCalled();
  });

  it('declines where it would remove nothing, so the double-click reaches what is under the handle', () => {
    const enabledAt = (edgeId: string, x: number, y: number, waypoints: Vec2[] = []) =>
      createRemoveWaypointAction<Rect>({ participants: participants(waypoints), selected: () => [edgeId] }).enabled!({} as never, { x, y });
    expect(enabledAt('ab', 203, 98, [{ x: 200, y: 100 }])).toBe(true);
    expect(enabledAt('ab', 200, 20)).not.toBe(true);
    expect(enabledAt('ac', 200, 120)).not.toBe(true);
    expect(enabledAt('ab', 230, 100, [{ x: 200, y: 100 }])).not.toBe(true);
  });

  describe('on a self-loop with no waypoints of its own', () => {
    const looped = (router: string) => () => [
      shape('A', 0, 0),
      { node: { id: 'aa', kind: 'mark', dependsOn: ['A', 'A'], data: { diagram: { from: {}, to: {}, router } } } as GraphNodeLike, pose: { x: 0, y: 0, width: 0, height: 0 } },
    ];
    const handlesOf = (router: string) => routeStateOf(createEdgeEnds(looped(router))('aa')! as never).handles;

    it('declines to remove the turning point the router made, which would come straight back', () => {
      const vertex = handlesOf('straight').find((h) => h.kind === 'vertex');
      expect(vertex).toBeDefined();
      const commit = vi.fn();
      const action = createRemoveWaypointAction<Rect>({ participants: looped('straight'), selected: () => ['aa'], commit });
      (action.invoker as ImmediateInvoker).run({} as never, { world: vertex!.at, affordance: press('aa', vertex!) });
      expect(commit).not.toHaveBeenCalled();
      expect(action.enabled!({} as never, vertex!.at)).not.toBe(true);
    });

    it('declines to unpin a segment of an avoid loop', () => {
      const segments = handlesOf('avoid').filter((h) => h.kind === 'segment');
      expect(segments.length).toBeGreaterThan(0);
      const commit = vi.fn();
      const action = createRemoveWaypointAction<Rect>({ participants: looped('avoid'), selected: () => ['aa'], commit });
      for (const h of segments) (action.invoker as ImmediateInvoker).run({} as never, { world: h.at, affordance: press('aa', h) });
      expect(commit).not.toHaveBeenCalled();
    });

    it('still lets the turning point be dragged, which hands the loop to the author', () => {
      const vertex = handlesOf('straight').find((h) => h.kind === 'vertex')!;
      const commit = vi.fn();
      const invoker = createRouteEditAction<Rect>({ participants: looped('straight'), selected: () => ['aa'], commit }).invoker!;
      if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
      const h = invoker.start(ctxAt(vertex.at, vertex.at.x, vertex.at.y, { affordance: press('aa', vertex) }));
      const to = { x: vertex.at.x + 20, y: vertex.at.y - 30 };
      h.onMove!(ctxAt(vertex.at, to.x, to.y));
      h.onEnd!(ctxAt(vertex.at, to.x, to.y), 'commit');
      expect(commit.mock.calls[0]![0]).toEqual({ edgeId: 'aa', waypoints: [to] });
    });
  });

  it('only removes the winning handle when selected routes overlap', () => {
    const at = { x: 200, y: 20 };
    const vertex = { kind: 'vertex', index: 0, at } as const;
    const insert = { kind: 'insert', leg: 0, at } as const;
    const selected = ['ab', 'over'];
    const commit = vi.fn();
    const action = createRemoveWaypointAction<Rect>({
      participants: () => [...participants([at])(), edge('over', 'B', { router: 'straight' })],
      selected: () => selected,
      commit,
    });
    const deps = {} as never;
    const invoker = action.invoker as ImmediateInvoker;
    expect(action.enabled!(deps, at)).not.toBe(true);
    invoker.run(deps, { world: at, affordance: press('over', insert) });
    invoker.run(deps, { world: at });
    expect(commit).not.toHaveBeenCalled();

    selected.reverse();
    expect(action.enabled!(deps, at)).toBe(true);
    invoker.run(deps, { world: at, affordance: press('ab', vertex) });
    expect(commit).toHaveBeenCalledExactlyOnceWith({ edgeId: 'ab', waypoints: [] }, expect.anything());
  });

  it('hits a waypoint within its handle on screen along each axis, under non-uniform zoom', () => {
    const view = { get: () => ({ x: 0, y: 0, scale: { x: 4, y: 1 } }) };
    const enabledAt = (x: number, y: number) =>
      createRemoveWaypointAction<Rect>({ participants: participants([{ x: 200, y: 100 }]), selected: () => ['ab'] })
        .enabled!({ view } as never, { x, y });
    expect(enabledAt(200, 103)).toBe(true);
    expect(enabledAt(203, 100)).not.toBe(true);
  });

  it('leaves a locked or hidden edge\'s waypoints alone, as its layer draws no handles there', () => {
    const at = { x: 200, y: 100 };
    const gated = (gate: { locked?: boolean; hidden?: boolean }) => () =>
      participants([at])().map((p) => (p.node.id === 'ab' ? { ...p, ...gate } : p));
    for (const gate of [{ locked: true }, { hidden: true }]) {
      const commit = vi.fn();
      const action = createRemoveWaypointAction<Rect>({ participants: gated(gate), selected: () => ['ab'], commit });
      expect(action.enabled!({} as never, at)).not.toBe(true);
      (action.invoker as ImmediateInvoker).run({} as never, { world: at, affordance: press('ab', { kind: 'vertex', index: 0, at }) });
      (action.invoker as ImmediateInvoker).run({} as never, { world: at });
      expect(commit).not.toHaveBeenCalled();
    }
  });
});
