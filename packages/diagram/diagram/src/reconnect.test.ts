import { describe, it, expect, vi } from 'vitest';
import { createScene } from '@weasel-js/core';
import { overlaysOf, type InvocationCtx, type OngoingHandle } from '@weasel-js/routing';
import { createReconnectAction, createDiagramEdgeEndsContribution, type EndChange, type ReconnectOptions } from './reconnect';
import { EDGE_END_AFFORDANCE_KIND, createEdgeEndAffordance, createEdgeEnds } from './edgeEndLayer';
import { EDGE_DERIVE_PATH, edgeDerivePath, edgeRouter, orthogonal } from './edge';
import { routeStateOf } from './waypointLayer';
import type { GraphNodeLike } from './graph';
import type { LayoutFrame } from './layoutFrame';

/** A view at scale 1, for an affordance asked directly. */
const AT_ONE = { x: 0, y: 0, scale: { x: 1, y: 1 } };

interface Rect { x: number; y: number; width: number; height: number }

const shape = (id: string, x: number, y: number) => ({
  node: { id, kind: 'mark', data: { diagram: {} } } as GraphNodeLike,
  pose: { x, y, width: 100, height: 40 } as Rect,
});

/** A at the origin, B 300 to its right, C below B; edge `ab` runs from A's
 *  east port to B's west port. */
const PARTICIPANTS = () => [
  shape('A', 0, 0),
  shape('B', 300, 0),
  shape('C', 300, 200),
  {
    node: {
      id: 'ab', kind: 'mark', dependsOn: ['A', 'B'],
      data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, router: 'straight' } },
    } as GraphNodeLike,
    pose: { x: 0, y: 0, width: 0, height: 0 } as Rect,
  },
];

function ctxAt(x: number, y: number, affordance?: unknown): InvocationCtx {
  return {
    world: { x, y },
    screen: { x, y },
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    deps: {},
    drag: {
      start: { x: 300, y: 20 },
      current: { x, y },
      delta: { x: x - 300, y: y - 20 },
      ...(affordance !== undefined ? { affordance } : {}),
    },
  } as InvocationCtx;
}

const endPress = (end: 'from' | 'to', edgeId = 'ab') => ({
  kind: EDGE_END_AFFORDANCE_KIND,
  payload: { targetId: edgeId, edgeId, end },
});

/** The run the handle is previewing, which must be a polyline. */
function previewPoints(handle: OngoingHandle): { x: number; y: number }[] {
  const overlay = overlaysOf(handle)[0];
  if (overlay === undefined || overlay.kind !== 'polyline') {
    throw new Error(`expected a polyline overlay, got ${String(overlay?.kind)}`);
  }
  return overlay.points.map((p) => ({ x: p.x, y: p.y }));
}

function open(opts: Partial<ReconnectOptions<Rect>>, end: 'from' | 'to' = 'to'): OngoingHandle {
  const invoker = createReconnectAction<Rect>({
    participants: PARTICIPANTS, selected: () => ['ab'], ...opts,
  }).invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  return invoker.start(ctxAt(end === 'to' ? 300 : 100, 20, endPress(end)));
}

describe('createReconnectAction', () => {
  it('moves the `to` end onto another shape\'s body', () => {
    const commit = vi.fn();
    open({ commit }).onEnd!(ctxAt(350, 220), 'commit');
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]![0]).toEqual({
      edgeId: 'ab', end: 'to', target: { kind: 'body', nodeId: 'C', point: { x: 350, y: 220 } },
    } satisfies EndChange);
  });

  it('moves the `to` end onto another shape\'s port', () => {
    const commit = vi.fn();
    open({ commit }).onEnd!(ctxAt(301, 221), 'commit');
    const change = commit.mock.calls[0]![0] as EndChange;
    expect(change).toMatchObject({ edgeId: 'ab', end: 'to', target: { nodeId: 'C', id: 'w' } });
  });

  it('commits nothing when released over open canvas', () => {
    const commit = vi.fn();
    open({ commit }).onEnd!(ctxAt(200, 400), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('commits nothing when canceled over a valid target', () => {
    const commit = vi.fn();
    open({ commit }).onEnd!(ctxAt(350, 220), 'cancel');
    expect(commit).not.toHaveBeenCalled();
  });

  it('will not move the `to` end onto the body of the shape the edge leaves', () => {
    const commit = vi.fn();
    open({ commit }).onEnd!(ctxAt(50, 20), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('moves the `to` end onto another port of the shape the edge leaves', () => {
    const commit = vi.fn();
    open({ commit }).onEnd!(ctxAt(50, 40), 'commit');
    expect(commit.mock.calls[0]![0]).toMatchObject({ end: 'to', target: { nodeId: 'A', id: 's' } });
  });

  it('asks `canConnect` with the edge\'s from/to order kept for a moved `from` end', () => {
    const canConnect = vi.fn(() => true);
    const commit = vi.fn();
    open({ commit, canConnect }, 'from').onEnd!(ctxAt(350, 220), 'commit');
    expect(commit.mock.calls[0]![0]).toMatchObject({ end: 'from', target: { kind: 'body', nodeId: 'C' } });
    const asked = canConnect.mock.calls as unknown as [unknown, unknown][];
    expect(asked.some(([from, to]) =>
      (from as { nodeId: string }).nodeId === 'C' && (to as { nodeId: string; id: string }).id === 'w')).toBe(true);
  });

  it('previews the edge from its fixed end to the pointer', () => {
    const handle = open({ commit: vi.fn() });
    handle.onMove!(ctxAt(200, 400));
    expect(overlaysOf(handle)[0]).toEqual({
      kind: 'polyline', points: [{ x: 100, y: 20 }, { x: 200, y: 400 }], role: 'connector',
    });
  });

  it('previews with the router the committed edge draws with, not `opts.router`', () => {
    // `ab` names no router, so its path is straight whatever the action was given.
    const plain = () => PARTICIPANTS().map((p) => p.node.id !== 'ab' ? p : {
      ...p, node: { ...p.node, data: { diagram: { from: { port: 'e' }, to: { port: 'w' } } } },
    });
    const invoker = createReconnectAction<Rect>({
      participants: plain, selected: () => ['ab'], router: 'orthogonal',
    }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctxAt(300, 20, endPress('to')));
    handle.onMove!(ctxAt(301, 221));
    const [a, , c] = plain();
    const drawn = EDGE_DERIVE_PATH(
      { data: { diagram: { from: { port: 'e' }, to: { port: 'w' } } } },
      [{ node: a!.node, pose: a!.pose }, { node: c!.node, pose: c!.pose }] as never,
    ) as { coords: Float32Array };
    expect(previewPoints(handle).flatMap((p) => [p.x, p.y])).toEqual([...drawn.coords]);
  });

  it('shares the edge’s private router between the reconnect preview and waypoint handles', () => {
    const derivePath = edgeDerivePath<Rect>({ routers: { private: orthogonal } });
    const participants = () => PARTICIPANTS().map((p) => p.node.id !== 'ab' ? p : {
      ...p,
      node: { ...p.node, derivePath, data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, router: 'private' } } },
    });
    const ends = createEdgeEnds(participants)('ab')!;
    expect(routeStateOf(ends).router).toBe(orthogonal);
    expect(routeStateOf(ends).handles[0]?.kind).toBe('segment');

    const invoker = createReconnectAction<Rect>({ participants, selected: () => ['ab'] }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctxAt(300, 20, endPress('to')));
    handle.onMove!(ctxAt(200, 100));
    expect(previewPoints(handle)).toEqual([
      { x: 100, y: 20 }, { x: 200, y: 20 }, { x: 200, y: 100 },
    ]);
  });

  it('previews through the edge\'s waypoints', () => {
    const bent = () => PARTICIPANTS().map((p) => p.node.id !== 'ab' ? p : {
      ...p,
      node: { ...p.node, data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, waypoints: [{ x: 200, y: 100 }] } } },
    });
    const invoker = createReconnectAction<Rect>({ participants: bent, selected: () => ['ab'] }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctxAt(300, 20, endPress('to')));
    handle.onMove!(ctxAt(200, 400));
    expect(previewPoints(handle)).toEqual([
      { x: 100, y: 20 }, { x: 200, y: 100 }, { x: 200, y: 400 },
    ]);
  });

  it('aims a fixed named port at the same site as the drawn edge', () => {
    const participants = () => PARTICIPANTS().map((p) => p.node.id !== 'A' ? p : {
      ...p,
      node: { ...p.node, data: { diagram: {
        ports: [{ id: 'e', at: { u: 0.5, v: 1 }, sites: [{ u: 0.5, v: 0 }] }],
      } } },
    });
    const invoker = createReconnectAction<Rect>({ participants, selected: () => ['ab'] }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctxAt(300, 20, endPress('to')));
    handle.onMove!(ctxAt(200, -100));
    expect(previewPoints(handle)[0]).toEqual({ x: 50, y: 0 });
    handle.onMove!(ctxAt(200, 100));
    expect(previewPoints(handle)[0]).toEqual({ x: 50, y: 40 });
  });

  it('previews a multi-site landing at the site the completed connector uses', () => {
    const participants = () => PARTICIPANTS().map((p) => p.node.id !== 'C' ? p : {
      ...p,
      node: { ...p.node, data: { diagram: {
        ports: [{ id: 'w', at: { u: 0.5, v: 1 }, sites: [{ u: 0.5, v: 0 }] }],
      } } },
    });
    const handle = open({ participants });
    handle.onMove!(ctxAt(350, 240));
    const [a, , c, edge] = participants();
    const route = edgeRouter<Rect>()(edge!.node, [a, c] as never);
    expect(route?.to.point).toEqual({ x: 350, y: 200 });
    expect(previewPoints(handle)).toEqual(route?.points);
  });

  it('aims a fixed body end at the first waypoint, as the committed edge does, not at the pointer', () => {
    const bodyEnd = () => PARTICIPANTS().map((p) => p.node.id !== 'ab' ? p : {
      ...p,
      node: { ...p.node, data: { diagram: { from: {}, to: { port: 'w' }, waypoints: [{ x: 50, y: -100 }] } } },
    });
    const invoker = createReconnectAction<Rect>({ participants: bodyEnd, selected: () => ['ab'] }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctxAt(300, 20, endPress('to')));
    handle.onMove!(ctxAt(200, 400));
    expect(previewPoints(handle)[0]).toEqual({ x: 50, y: 0 });
  });

  it('places the fixed end through the caller\'s frame, as it places the candidates', () => {
    // A plane 1000 below the descriptor's own space: every box, so every port, sits there.
    const frame: LayoutFrame<Rect> = {
      box: (p) => ({ x: p.x, y: p.y + 1000, width: p.width, height: p.height }),
      translate: (p, dx, dy) => ({ ...p, x: p.x + dx, y: p.y + dy }),
      fromBox: (b, p) => ({ ...p, x: b.x, y: b.y - 1000, width: b.width, height: b.height }),
    };
    const handle = open({ frame });
    handle.onMove!(ctxAt(200, 1400));
    expect(previewPoints(handle)[0]).toEqual({ x: 100, y: 1020 });
  });

  it('will not glue an end to a body with no ports', () => {
    const portless = () => [...PARTICIPANTS(), {
      node: { id: 'D', kind: 'mark', data: { diagram: { ports: [] } } } as GraphNodeLike,
      pose: { x: 0, y: 300, width: 100, height: 40 } as Rect,
    }];
    const commit = vi.fn();
    const invoker = createReconnectAction<Rect>({ participants: portless, selected: () => ['ab'], commit }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    invoker.start(ctxAt(300, 20, endPress('to'))).onEnd!(ctxAt(50, 320), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('refuses a moved `to` end with the reason `canConnect` gives, and commits nothing', () => {
    const commit = vi.fn();
    const canConnect = vi.fn((_from: unknown, to: { nodeId: string }) => (to.nodeId === 'C' ? { refuse: 'C is full' } : true));
    const handle = open({ commit, canConnect }, 'to');
    handle.onMove!(ctxAt(350, 220));
    const overlays = overlaysOf(handle);
    expect(overlays[0]).toMatchObject({ kind: 'polyline', role: 'refused' });
    expect(overlays).toContainEqual({ kind: 'reason', at: { x: 350, y: 220 }, text: 'C is full' });
    handle.onEnd!(ctxAt(350, 220), 'commit');
    expect(commit).not.toHaveBeenCalled();
    const asked = canConnect.mock.calls as unknown as [{ nodeId: string }, { nodeId: string }, { end: string }][];
    expect(asked.some(([from, to, moving]) => from.nodeId === 'A' && to.nodeId === 'C' && moving.end === 'to')).toBe(true);
  });

  it('tells `canConnect` which end of which edge it is moving', () => {
    const canConnect = vi.fn(() => true);
    open({ commit: vi.fn(), canConnect }, 'from').onEnd!(ctxAt(350, 220), 'commit');
    const asked = canConnect.mock.calls as unknown as [unknown, unknown, unknown][];
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every(([, , moving]) => (moving as { edge: string; end: string }).edge === 'ab'
      && (moving as { end: string }).end === 'from')).toBe(true);
  });

  it('declines a press that carries no edge end', () => {
    const invoker = createReconnectAction<Rect>({ participants: PARTICIPANTS, selected: () => ['ab'] }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    expect(invoker.start(ctxAt(10, 10, { kind: 'handle:top-left' }))).toEqual({});
  });

  it.each(['node', 'layer', 'deleted'])('declines reconnect when the edge becomes unavailable through its %s', (change) => {
    const scene = createScene<unknown, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: 'ab' as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
    const commit = vi.fn();
    const invoker = createReconnectAction<Rect>({ participants: PARTICIPANTS, selected: () => ['ab'], commit }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start({ ...ctxAt(300, 20, endPress('to')), deps: { scene } });
    handle.onMove!(ctxAt(350, 220));
    if (change === 'node') scene.setLocked('ab' as never, true);
    else if (change === 'layer') scene.setLayerLocked('main', true);
    else scene.remove('ab' as never);
    expect(overlaysOf(handle)).toEqual([]);
    handle.onEnd!(ctxAt(350, 220), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('clears the preview when the participant source locks the edge', () => {
    let locked = false;
    const commit = vi.fn();
    const participants = () => PARTICIPANTS().map((p) => ({ ...p, locked: p.node.id === 'ab' && locked }));
    const handle = open({ participants, commit });
    handle.onMove!(ctxAt(350, 220));
    expect(previewPoints(handle).length).toBeGreaterThan(0);
    locked = true;
    expect(overlaysOf(handle)).toEqual([]);
    handle.onEnd!(ctxAt(350, 220), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('commits with the deps handed to `start`', () => {
    const seen: unknown[] = [];
    const invoker = createReconnectAction<Rect>({
      participants: PARTICIPANTS, selected: () => ['ab'],
      commit: (_change, ctx) => seen.push(ctx.deps['scene']),
    }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const marker = { get: () => ({}), isLocked: () => false };
    const start = ctxAt(300, 20, endPress('to'));
    (start as { deps: Record<string, unknown> }).deps = { scene: marker };
    invoker.start(start).onEnd!(ctxAt(350, 220), 'commit');
    expect(seen).toEqual([marker]);
  });
});

describe('the edge-end affordance', () => {
  const state = {
    selection: [], multiActive: false, boundsOf: () => null, unionBounds: null,
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
  };

  it('puts a handle on each end of a selected edge, carrying the edge and the end', () => {
    const regions = createEdgeEndAffordance(PARTICIPANTS, () => ['ab']).regions(state as never, AT_ONE);
    expect(regions.map((r) => r.shape)).toMatchObject([
      { kind: 'point', x: 100, y: 20 },
      { kind: 'point', x: 300, y: 20 },
    ]);
    expect(regions.map((r) => r.bind!().initialScratch)).toEqual([
      { targetId: 'ab', edgeId: 'ab', end: 'from' },
      { targetId: 'ab', edgeId: 'ab', end: 'to' },
    ]);
  });

  it('puts no handles on an edge that is not selected', () => {
    expect(createEdgeEndAffordance(PARTICIPANTS, () => []).regions(state as never, AT_ONE)).toEqual([]);
  });

  it('comes with a contribution that binds the drag to the reconnect action', () => {
    const contribution = createDiagramEdgeEndsContribution<Rect>({ participants: PARTICIPANTS, selected: () => ['ab'] });
    expect(contribution.layers?.map((l) => l.id)).toEqual(['diagram-edge-ends']);
    expect(EDGE_END_AFFORDANCE_KIND).toBe('layer:diagram-edge-ends');
    expect(contribution.eligibility).toEqual({ claimed: ['diagram-edge-ends'] });
    expect(contribution.bindings).toEqual(expect.arrayContaining([
      {
        spec: { kind: 'drag', target: `affordance:${EDGE_END_AFFORDANCE_KIND}` },
        actionId: 'diagram.reconnect',
        opts: { id: 'diagram.reconnect.drag' },
      },
      expect.objectContaining({ spec: { kind: 'pointerDown', target: `affordance:${EDGE_END_AFFORDANCE_KIND}` } }),
      expect.objectContaining({ spec: { kind: 'click', target: `affordance:${EDGE_END_AFFORDANCE_KIND}` } }),
    ]));
  });
});
