import { describe, it, expect, vi } from 'vitest';
import { overlaysOf, type InvocationCtx, type OngoingHandle } from '@weasel-js/routing';
import type { Point as Vec2 } from '@weasel-js/geom';
import { createConnectAction, type PendingEdge } from './connect';
import type { DiagramNodeLike } from './trait';
import type { Port } from './types';

interface Rect { x: number; y: number; width: number; height: number }

const node = (data: unknown, id: string): DiagramNodeLike => ({ id, kind: 'mark', data });

/** Two 100×40 participants, 200 apart on the x axis. */
const PARTICIPANTS = () => [
  { node: node({ diagram: {} }, 'a'), pose: { x: 0, y: 0, width: 100, height: 40 } as Rect },
  { node: node({ diagram: {} }, 'b'), pose: { x: 300, y: 0, width: 100, height: 40 } as Rect },
];

/** `a`'s east port, where a connect drag starts. */
const A_EAST: Port = { id: 'e', nodeId: 'a', point: { x: 100, y: 20 }, normal: { x: 1, y: 0 } };

function ctxAt(x: number, y: number, affordance?: unknown): InvocationCtx {
  return {
    world: { x, y },
    screen: { x, y },
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    deps: {},
    drag: {
      start: { x: 100, y: 20 },
      current: { x, y },
      delta: { x: x - 100, y: y - 20 },
      ...(affordance !== undefined ? { affordance } : {}),
    },
  } as InvocationCtx;
}

const portPress = (port: Port = A_EAST) => ({
  kind: 'layer:diagram-ports',
  payload: { targetId: port.nodeId, nodeId: port.nodeId, portId: port.id, port },
});

describe('createConnectAction', () => {
  it('commits one edge between the port it started on and the port it ended on', () => {
    const commit = vi.fn();
    const handle = open({ participants: PARTICIPANTS, commit });
    // Release on `b`'s west port.
    handle!.onEnd!(ctxAt(300, 20), 'commit');
    expect(commit).toHaveBeenCalledTimes(1);
    const edge = commit.mock.calls[0]![0] as PendingEdge;
    expect(edge.from).toMatchObject({ nodeId: 'a', id: 'e' });
    expect(edge.to).toMatchObject({ nodeId: 'b', id: 'w' });
  });

  it('never lands on a port whose node is hidden or locked', () => {
    for (const gate of [{ hidden: true }, { locked: true }]) {
      const commit = vi.fn();
      const participants = () => PARTICIPANTS().map((p) => (p.node.id === 'b' ? { ...p, ...gate } : p));
      const handle = open({ participants, commit });
      handle!.onEnd!(ctxAt(300, 20), 'commit');
      expect(commit).not.toHaveBeenCalled();
    }
  });

  it('never lands on a port on a layer the view it started in does not paint', () => {
    const onFx = () => PARTICIPANTS().map((p) => (p.node.id === 'b' ? { ...p, layer: 'fx' } : p));
    for (const [painted, lands] of [[false, 0], [true, 1]] as const) {
      const commit = vi.fn();
      const start = ctxAt(100, 20, portPress());
      (start as { deps: Record<string, unknown> }).deps = {
        view: { layerIsPainted: (layer: string) => layer !== 'fx' || painted },
      };
      const invoker = createConnectAction<Rect>({ participants: onFx, commit }).invoker!;
      if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
      invoker.start(start).onEnd!(ctxAt(300, 20), 'commit');
      expect(commit).toHaveBeenCalledTimes(lands);
    }
  });

  it('declines a press that carries no port', () => {
    const action = createConnectAction<Rect>({ participants: PARTICIPANTS, commit: vi.fn() });
    const invoker = action.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctxAt(10, 10, { kind: 'handle:top-left' }));
    // An empty handle is how the dispatcher is told to fall through.
    expect(handle).toEqual({});
  });

  /** Two typed participants: `a`'s ports are `num`, `b`'s are `str`. */
  const TYPED = () => [
    {
      node: node({ diagram: { ports: [{ id: 'e', at: { u: 1, v: 0.5 }, type: 'num' }] } }, 'a'),
      pose: { x: 0, y: 0, width: 100, height: 40 } as Rect,
    },
    {
      node: node({ diagram: { ports: [{ id: 'w', at: { u: 0, v: 0.5 }, type: 'str' }] } }, 'b'),
      pose: { x: 300, y: 0, width: 100, height: 40 } as Rect,
    },
  ];
  const A_EAST_NUM: Port = { ...A_EAST, type: 'num' };

  /** The routed run the handle is publishing, in world coordinates. */
  function previewPoints(handle: OngoingHandle): Vec2[] {
    const overlay = (overlaysOf(handle)[0] ?? null);
    if (overlay === null || overlay.kind !== 'polyline') {
      throw new Error(`expected a polyline overlay, got ${String(overlay && overlay.kind)}`);
    }
    return overlay.points.map((p) => ({ x: p.x, y: p.y }));
  }

  /** The last point of the previewed edge — where releasing would land it. */
  function previewEnd(handle: OngoingHandle): Vec2 {
    const points = previewPoints(handle);
    return points[points.length - 1]!;
  }

  function open(opts: Parameters<typeof createConnectAction<Rect>>[0], port = A_EAST) {
    const action = createConnectAction<Rect>(opts);
    const invoker = action.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    return invoker.start(ctxAt(port.point.x, port.point.y, portPress(port)))!;
  }

  it('snaps the preview to a port the pointer comes near', () => {
    const handle = open({ participants: PARTICIPANTS, commit: vi.fn() });
    handle.onMove!(ctxAt(295, 22));
    // `b`'s west port is at (300, 20) — the preview ends there, not at (295, 22).
    expect(previewEnd(handle)).toEqual({ x: 300, y: 20 });
  });

  it('runs the preview to the bare pointer when no port is in reach', () => {
    const handle = open({ participants: PARTICIPANTS, commit: vi.fn() });
    handle.onMove!(ctxAt(200, 100));
    expect(previewEnd(handle)).toEqual({ x: 200, y: 100 });
  });

  it('will not snap to a port `canConnect` refuses', () => {
    const handle = open({ participants: TYPED, commit: vi.fn() }, A_EAST_NUM);
    // Near `b`'s west port (300, 20) but not on it — the offset is what tells
    // "snapped to the port" apart from "still following the cursor". `b`'s only
    // port is `str`, so an illegal port is never a candidate and the edge stays
    // on the pointer.
    handle.onMove!(ctxAt(295, 22));
    expect(previewEnd(handle)).toEqual({ x: 295, y: 22 });
  });

  it('commits nothing when released where `canConnect` refuses', () => {
    const commit = vi.fn();
    const handle = open({ participants: TYPED, commit }, A_EAST_NUM);
    handle.onEnd!(ctxAt(295, 22), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('snaps to a port `canConnect` refuses with a reason, draws it refused with the reason, and commits nothing', () => {
    const commit = vi.fn();
    const canConnect = () => ({ refuse: 'b takes no input' });
    const handle = open({ participants: PARTICIPANTS, commit, canConnect });
    handle.onMove!(ctxAt(295, 22));
    const overlays = overlaysOf(handle);
    expect(overlays[0]).toMatchObject({ kind: 'polyline', role: 'refused' });
    expect(previewEnd(handle)).toEqual({ x: 300, y: 20 });
    expect(overlays).toContainEqual({ kind: 'reason', at: { x: 295, y: 22 }, text: 'b takes no input' });
    expect(overlays.some((o) => o.kind === 'polyline' && o.role === 'refused' && o.points.length === 5)).toBe(true);
    handle.onEnd!(ctxAt(300, 20), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('outlines a refused body as it is turned', () => {
    const turned = (p: Rect & { turn?: number }) => p.turn ?? 0;
    const frame = { box: (p: Rect) => p, translate: (p: Rect) => p, fromBox: (b: Rect) => b, rotation: turned };
    const participants = () => PARTICIPANTS().map((p) => (p.node.id === 'b' ? { ...p, pose: { ...p.pose, turn: Math.PI / 2 } } : p));
    const handle = open({ participants, commit: vi.fn(), bodies: true, frame, canConnect: () => ({ refuse: 'no' }) });
    // Inside `b` as it is drawn, standing upright, and below its unturned box.
    handle.onMove!(ctxAt(350, 50));
    const outline = overlaysOf(handle).find((o) => o.kind === 'polyline' && o.points.length === 5);
    if (outline === undefined || outline.kind !== 'polyline') throw new Error('expected a refused outline');
    const corners = outline.points.slice(0, 4).map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).sort();
    expect(corners).toEqual(['330,-30', '330,70', '370,-30', '370,70']);
  });

  it('will not snap to or commit on a port `showsPort` hides', () => {
    const commit = vi.fn();
    const handle = open({ participants: PARTICIPANTS, commit, showsPort: (port) => port.id !== 'w' });
    handle.onMove!(ctxAt(295, 22));
    expect(previewEnd(handle)).toEqual({ x: 295, y: 22 });
    handle.onEnd!(ctxAt(300, 20), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('joins two ports that declare the same type', () => {
    const commit = vi.fn();
    const same = () => [
      TYPED()[0]!,
      {
        node: node({ diagram: { ports: [{ id: 'w', at: { u: 0, v: 0.5 }, type: 'num' }] } }, 'b'),
        pose: { x: 300, y: 0, width: 100, height: 40 } as Rect,
      },
    ];
    const handle = open({ participants: same, commit }, A_EAST_NUM);
    handle.onEnd!(ctxAt(300, 20), 'commit');
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('commits nothing when released over open canvas', () => {
    const commit = vi.fn();
    const handle = open({ participants: PARTICIPANTS, commit });
    handle.onEnd!(ctxAt(200, 200), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('commits nothing when the gesture is canceled over a valid port', () => {
    const commit = vi.fn();
    const handle = open({ participants: PARTICIPANTS, commit });
    handle.onEnd!(ctxAt(300, 20), 'cancel');
    expect(commit).not.toHaveBeenCalled();
  });

  it('refuses to join a port to itself', () => {
    const commit = vi.fn();
    const handle = open({ participants: PARTICIPANTS, commit });
    handle.onEnd!(ctxAt(100, 20), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('publishes the routed edge as world geometry, tagged for the painter', () => {
    // No DrawCommand: what a connect proposes is a run of world points, and
    // `role` is the whole of what it says about how that run should read.
    const handle = open({ participants: PARTICIPANTS, commit: vi.fn() });
    handle.onMove!(ctxAt(300, 20));
    expect((overlaysOf(handle)[0] ?? null)).toEqual({
      kind: 'polyline',
      points: [{ x: 100, y: 20 }, { x: 300, y: 20 }],
      role: 'connector',
    });
  });

  it('previews and commits nothing once its source is deleted mid-drag', () => {
    let gone = false;
    const participants = () => PARTICIPANTS().filter((p) => !(gone && p.node.id === 'a'));
    const commit = vi.fn();
    const handle = open({ participants, commit });
    handle.onMove!(ctxAt(300, 20));
    expect(overlaysOf(handle)).not.toEqual([]);
    gone = true;
    expect(overlaysOf(handle)).toEqual([]);
    handle.onEnd!(ctxAt(300, 20), 'commit');
    expect(commit).not.toHaveBeenCalled();
  });

  it('stops previewing once the gesture has ended', () => {
    const handle = open({ participants: PARTICIPANTS, commit: vi.fn() });
    handle.onEnd!(ctxAt(300, 20), 'commit');
    expect((overlaysOf(handle)[0] ?? null)).toBeNull();
  });

  it('commits with the deps handed to `start`, not the empty bag `onEnd` gets', () => {
    // The dispatcher builds the deps bag once, on `start`; every later pump
    // event carries `deps: {}`. An action that reads a dep at commit time reads
    // nothing, and the commit silently does nothing at all.
    const seen: unknown[] = [];
    const action = createConnectAction<Rect>({
      participants: PARTICIPANTS,
      commit: (_edge, ctx) => seen.push(ctx.deps['scene']),
    });
    const invoker = action.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    // Scene enough to say the source is still there and editable.
    const marker = { iAmTheScene: true, get: () => ({}), isLocked: () => false };
    const start = ctxAt(100, 20, portPress());
    (start as { deps: Record<string, unknown> }).deps = { scene: marker };
    const handle = invoker.start(start);
    const end = ctxAt(300, 20);
    (end as { deps: Record<string, unknown> }).deps = {};
    handle.onEnd!(end, 'commit');
    expect(seen).toEqual([marker]);
  });

  describe('with `bodies`', () => {
    it('lands on a participant\'s body when no port is in reach', () => {
      const commit = vi.fn();
      const handle = open({ participants: PARTICIPANTS, commit, bodies: true });
      // `b`'s center: its nearest port, `n`, is 20 away — past the snap radius.
      handle.onEnd!(ctxAt(350, 20), 'commit');
      expect(commit).toHaveBeenCalledTimes(1);
      const edge = commit.mock.calls[0]![0] as PendingEdge;
      expect(edge.from).toMatchObject({ nodeId: 'a', id: 'e' });
      expect(edge.to).toEqual({ kind: 'body', nodeId: 'b', point: { x: 350, y: 20 } });
    });

    it('prefers a port within the snap radius over the body under it', () => {
      const commit = vi.fn();
      const handle = open({ participants: PARTICIPANTS, commit, bodies: true });
      handle.onEnd!(ctxAt(395, 22), 'commit');
      expect((commit.mock.calls[0]![0] as PendingEdge).to).toMatchObject({ nodeId: 'b', id: 'e' });
    });

    it('commits nothing when released over open canvas', () => {
      const commit = vi.fn();
      const handle = open({ participants: PARTICIPANTS, commit, bodies: true });
      handle.onEnd!(ctxAt(200, 200), 'commit');
      expect(commit).not.toHaveBeenCalled();
    });

    it('commits nothing when released on the source\'s own body', () => {
      const commit = vi.fn();
      const handle = open({ participants: PARTICIPANTS, commit, bodies: true });
      handle.onEnd!(ctxAt(50, 20), 'commit');
      expect(commit).not.toHaveBeenCalled();
    });

    it('previews the run to the port the body end will resolve to', () => {
      const handle = open({ participants: PARTICIPANTS, commit: vi.fn(), bodies: true });
      handle.onMove!(ctxAt(350, 20));
      // `b`'s west port faces `a`, which is where the committed edge will end.
      expect(previewEnd(handle)).toEqual({ x: 300, y: 20 });
    });
  });
});
