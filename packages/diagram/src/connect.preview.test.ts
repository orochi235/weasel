import { describe, expect, it } from 'vitest';
import { type DerivedDep } from '@weasel-js/core';
import { overlaysOf, type InvocationCtx, type OngoingHandle } from '@weasel-js/routing';
import type { Point as Vec2 } from '@weasel-js/geom';
import { createConnectAction, edgeEndOf, type ConnectActionOptions, type PendingEdge } from './connect';
import { createReconnectAction, type EndChange } from './reconnect';
import { EDGE_END_AFFORDANCE_KIND } from './edgeEndLayer';
import { edgeDerivePath, edgeRouteOptionsOf, edgeRouter, ROUTERS, type Router } from './edge';
import type { DiagramEdge } from './edgeTrait';
import type { GraphNodeLike } from './graph';
import type { DiagramNodeLike } from './trait';
import type { Port } from './types';

interface Rect { x: number; y: number; width: number; height: number }
type Participant = { node: GraphNodeLike; pose: Rect };

const shape = (id: string, x: number, y: number, data: unknown = { diagram: {} }): Participant => ({
  node: { id, kind: 'mark', data } as GraphNodeLike,
  pose: { x, y, width: 100, height: 40 },
});

function ctxAt(x: number, y: number, affordance?: unknown): InvocationCtx {
  return {
    world: { x, y }, screen: { x, y }, modifiers: { alt: false, shift: false, meta: false, ctrl: false }, deps: {},
    drag: { start: { x, y }, current: { x, y }, delta: { x: 0, y: 0 }, ...(affordance !== undefined ? { affordance } : {}) },
  } as InvocationCtx;
}

function previewPoints(handle: OngoingHandle): Vec2[] {
  const overlay = overlaysOf(handle)[0];
  if (overlay === undefined || overlay.kind !== 'polyline') throw new Error('expected a polyline preview');
  return overlay.points.map((p) => ({ x: p.x, y: p.y }));
}

const dep = (p: Participant) => ({ node: p.node, pose: p.pose }) as unknown as DerivedDep<Rect>;

/** The points the committed edge is drawn through, routed as its derive path routes it. */
function drawnPoints(trait: DiagramEdge, derivePath: unknown, ends: readonly [Participant, Participant]): Vec2[] {
  const route = edgeRouter<Rect>(edgeRouteOptionsOf<Rect>(derivePath) ?? {})({ data: { diagram: trait } }, ends.map(dep));
  return (route?.points ?? []).map((p) => ({ x: p.x, y: p.y }));
}

/** Drags a connect from `press` to `release` and answers the preview there and the edge the release commits. */
function connect(
  participants: () => Participant[],
  opts: Omit<ConnectActionOptions<Rect>, 'participants'>,
  press: { at: Vec2; port?: Port },
  release: Vec2,
): { preview: Vec2[]; edge: PendingEdge | null } {
  let edge: PendingEdge | null = null;
  const invoker = createConnectAction<Rect>({ participants, ...opts, commit: (e) => { edge = e; } }).invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const affordance = press.port === undefined ? undefined
    : { kind: 'layer:diagram-ports', payload: { targetId: press.port.nodeId, nodeId: press.port.nodeId, portId: press.port.id, port: press.port } };
  const handle = invoker.start(ctxAt(press.at.x, press.at.y, affordance));
  handle.onMove!(ctxAt(release.x, release.y));
  const preview = previewPoints(handle);
  handle.onEnd!(ctxAt(release.x, release.y), 'commit');
  return { preview, edge };
}

const A_EAST: Port = { id: 'e', nodeId: 'a', point: { x: 100, y: 20 }, normal: { x: 1, y: 0 } };

/** A straight router that bows through a point above the run, so it cannot be mistaken for the shipped one. */
const bowed: Router = (req) => [req.from.point, { x: (req.from.point.x + req.to.point.x) / 2, y: -50 }, req.to.point];

describe('a connect previews the edge its release commits', () => {
  it('to a body whose facing port showsPort hides', () => {
    const showsPort = (p: Port) => !(p.nodeId === 'b' && p.id === 'w');
    const derivePath = edgeDerivePath<Rect>({ showsPort });
    const parts = [shape('a', 0, 0), shape('b', 300, 0)] as const;
    const { preview, edge } = connect(() => [...parts], { bodies: true, showsPort, edgeDerivePath: derivePath }, { at: A_EAST.point, port: A_EAST }, { x: 330, y: 22 });
    expect(edge).not.toBeNull();
    const trait = { from: edgeEndOf(edge!.from), to: edgeEndOf(edge!.to), router: edge!.router };
    const drawn = drawnPoints(trait, derivePath, parts);
    expect(preview).toEqual(drawn);
    // Not the hidden west port.
    expect(drawn[drawn.length - 1]).not.toEqual({ x: 300, y: 20 });
  });

  it('with a custom participant reader', () => {
    const read = (node: DiagramNodeLike) => ((node.data as { own?: unknown }).own ?? null) as never;
    const derivePath = edgeDerivePath<Rect>({ read });
    const parts = [shape('a', 0, 0, { own: {} }), shape('b', 300, 0, { own: {} })] as const;
    const { preview, edge } = connect(() => [...parts], { bodies: true, read, edgeDerivePath: derivePath }, { at: A_EAST.point, port: A_EAST }, { x: 360, y: 25 });
    expect(edge).not.toBeNull();
    const drawn = drawnPoints({ from: edgeEndOf(edge!.from), to: edgeEndOf(edge!.to), router: edge!.router }, derivePath, parts);
    expect(drawn.length).toBeGreaterThanOrEqual(2);
    expect(preview).toEqual(drawn);
  });

  it('naming a router key its table lacks, landed and over nothing alike', () => {
    const routers = { ...ROUTERS, straight: bowed };
    const derivePath = edgeDerivePath<Rect>({ routers });
    const parts = [shape('a', 0, 0), shape('b', 300, 0)] as const;
    const opts = { router: 'saved-elsewhere', routers, edgeDerivePath: derivePath };
    const { preview, edge } = connect(() => [...parts], opts, { at: A_EAST.point, port: A_EAST }, { x: 300, y: 20 });
    const drawn = drawnPoints({ from: edgeEndOf(edge!.from), to: edgeEndOf(edge!.to), router: edge!.router }, derivePath, parts);
    expect(preview).toEqual(drawn);
    expect(drawn[1]).toEqual({ x: 200, y: -50 });
    const free = connect(() => [...parts], opts, { at: A_EAST.point, port: A_EAST }, { x: 200, y: 200 });
    expect(free.edge).toBeNull();
    expect(free.preview[1]).toEqual({ x: 150, y: -50 });
  });

  it('from a body back into the same body, as a self-loop', () => {
    const parts = [shape('a', 0, 0), shape('b', 300, 0)] as const;
    const derivePath = edgeDerivePath<Rect>();
    const { preview, edge } = connect(
      () => [...parts], { bodies: true, startFrom: 'body', canConnect: () => true, edgeDerivePath: derivePath }, { at: { x: 50, y: 20 } }, { x: 30, y: 25 },
    );
    expect(edge).toMatchObject({ from: { kind: 'body', nodeId: 'a' }, to: { kind: 'body', nodeId: 'a' } });
    const drawn = drawnPoints({ from: {}, to: {}, router: edge!.router }, derivePath, [parts[0], parts[0]]);
    expect(drawn.length).toBe(3);
    expect(preview).toEqual(drawn);
  });
});

describe('a reconnect previews the edge its release commits', () => {
  const showsPort = (p: Port) => !(p.nodeId === 'c' && (p.id === 'w' || p.id === 'n'));
  const derivePath = edgeDerivePath<Rect>({ showsPort, routers: { ...ROUTERS, straight: bowed } });
  const trait: DiagramEdge = { from: { port: 'e' }, to: { port: 'w' }, router: 'missing' };
  const parts = (): Participant[] => [
    shape('a', 0, 0), shape('b', 300, 0), shape('c', 300, 200),
    { node: { id: 'ab', kind: 'mark', dependsOn: ['a', 'b'], derivePath, data: { diagram: trait } } as GraphNodeLike, pose: { x: 0, y: 0, width: 0, height: 0 } },
  ];

  it.each(['from', 'to'] as const)('of its %s end, onto a body whose facing ports are hidden', (end) => {
    let change: EndChange | null = null;
    const invoker = createReconnectAction<Rect>({ participants: parts, selected: () => ['ab'], showsPort, commit: (c) => { change = c; } }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const press = end === 'to' ? { x: 300, y: 20 } : { x: 100, y: 20 };
    const handle = invoker.start(ctxAt(press.x, press.y, { kind: EDGE_END_AFFORDANCE_KIND, payload: { targetId: 'ab', edgeId: 'ab', end } }));
    handle.onMove!(ctxAt(360, 225));
    const preview = previewPoints(handle);
    handle.onEnd!(ctxAt(360, 225), 'commit');
    expect(change).not.toBeNull();
    const all = parts();
    const byId = (id: string) => all.find((p) => p.node.id === id)!;
    const moved: DiagramEdge = { ...trait, [end]: edgeEndOf(change!.target) };
    const ends = end === 'to' ? [byId('a'), byId('c')] as const : [byId('c'), byId('b')] as const;
    expect(preview).toEqual(drawnPoints(moved, derivePath, ends));
  });
});
