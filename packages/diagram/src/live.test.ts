import { createPageRun, createScene, scenePoseFrame } from '@weasel-js/core';
import { easeInOutQuad, lerp, type Point as Vec2 } from '@weasel-js/geom';
import { describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { createElement, useLayoutEffect } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import type { RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { EDGE_DERIVE_PATH } from './edge';
import { force } from './force';
import { easedProducer, forceProducer, useLiveLayout, type LiveLayout } from './live';
import { sceneParticipants } from './portLayer';
import { layered } from './layered';
import { layoutDiagram } from './layoutAction';
import { box, graphOf, makeClock, scene } from './liveFixture';

const NO_PINS: ReadonlyMap<NodeId, RectPose> = new Map();

describe('forceProducer', () => {
  it('lands where the one-shot force lands, tick for tick', () => {
    // The guard against two force lists drifting apart: they are the same
    // list, so N frames and N ticks produce the same arrangement. Only the
    // arrangement — the one-shot re-anchors its answer over the graph's old
    // bounding box and a live run does not, which is a rigid translation.
    const s = scene();
    const oneShot = force(graphOf(s.scene), { iterations: 20 });
    const producer = forceProducer<RectPose>(graphOf(s.scene));
    let frame = producer({ pinned: NO_PINS, frame: 0 });
    for (let i = 1; i < 20; i++) frame = producer({ pinned: NO_PINS, frame: i });

    const ids = [...oneShot.keys()];
    const first = ids[0]!;
    const shift = {
      x: oneShot.get(first)!.x - frame.result.get(first)!.x,
      y: oneShot.get(first)!.y - frame.result.get(first)!.y,
    };
    for (const id of ids) {
      expect(frame.result.get(id)!.x + shift.x).toBeCloseTo(oneShot.get(id)!.x, 6);
      expect(frame.result.get(id)!.y + shift.y).toBeCloseTo(oneShot.get(id)!.y, 6);
    }
  });

  it('holds a pinned node exactly where the pointer put it', () => {
    const s = scene();
    const producer = forceProducer<RectPose>(graphOf(s.scene));
    const pinned = new Map<NodeId, RectPose>([[s.a, box(500, 500)]]);
    let frame = producer({ pinned, frame: 0 });
    for (let i = 1; i < 10; i++) frame = producer({ pinned, frame: i });
    expect(frame.result.get(s.a)).toEqual({ x: 500, y: 500 });
  });

  it('lets a released node move again', () => {
    const s = scene();
    const producer = forceProducer<RectPose>(graphOf(s.scene));
    const pinned = new Map<NodeId, RectPose>([[s.a, box(500, 500)]]);
    for (let i = 0; i < 5; i++) producer({ pinned, frame: i });
    let frame = producer({ pinned: NO_PINS, frame: 5 });
    for (let i = 6; i < 12; i++) frame = producer({ pinned: NO_PINS, frame: i });
    expect(frame.result.get(s.a)).not.toEqual({ x: 500, y: 500 });
  });

  it('keeps running while something is held, however long', () => {
    const s = scene();
    const producer = forceProducer<RectPose>(graphOf(s.scene));
    const pinned = new Map<NodeId, RectPose>([[s.a, box(500, 500)]]);
    let frame = producer({ pinned, frame: 0 });
    for (let i = 1; i < 400; i++) frame = producer({ pinned, frame: i });
    expect(frame.done).toBe(false);
  });

  /** Frames until the producer reports done, and the largest move any node
   *  made on each frame. */
  function runOut(producer: ReturnType<typeof forceProducer<RectPose>>, cap = 1000) {
    const moves: number[] = [];
    let prev = producer({ pinned: NO_PINS, frame: 0 });
    moves.push(Infinity);
    let i = 1;
    for (; !prev.done && i < cap; i++) {
      const next = producer({ pinned: NO_PINS, frame: i });
      let max = 0;
      for (const [id, at] of next.result) {
        const was = prev.result.get(id)!;
        max = Math.max(max, Math.hypot(at.x - was.x, at.y - was.y));
      }
      moves.push(max);
      prev = next;
    }
    return { frames: i, moves, last: prev };
  }

  it('finishes when the motion stops, long before alpha cools', () => {
    const s = scene();
    const { frames, moves } = runOut(forceProducer<RectPose>(graphOf(s.scene)));
    // Alpha takes ~300 ticks to cool; the graph stops moving far sooner.
    expect(frames).toBeLessThan(150);
    // It ended on still frames, not on a lull between two moving ones.
    for (const move of moves.slice(-5)) expect(move).toBeLessThan(0.1);
  });

  it('does not finish while nodes are still visibly moving', () => {
    const s = scene();
    const { moves } = runOut(forceProducer<RectPose>(graphOf(s.scene)));
    expect(moves.slice(1, 4).some((m) => m >= 0.1)).toBe(true);
  });

  it('runs the whole cooling schedule when restDistance is 0', () => {
    const s = scene();
    const { frames } = runOut(forceProducer<RectPose>(graphOf(s.scene), { restDistance: 0 }));
    expect(frames).toBeGreaterThan(250);
  });

  it('finishes promptly once a released drag has settled', () => {
    const s = scene();
    const producer = forceProducer<RectPose>(graphOf(s.scene));
    const pinned = new Map<NodeId, RectPose>([[s.a, box(500, 500)]]);
    // Held long enough for everything else to go still around it.
    for (let i = 0; i < 200; i++) expect(producer({ pinned, frame: i }).done).toBe(false);
    let frame = producer({ pinned: NO_PINS, frame: 200 });
    let i = 201;
    for (; !frame.done && i < 1000; i++) frame = producer({ pinned: NO_PINS, frame: i });
    expect(i - 200).toBeLessThan(150);
  });
});

describe('forceProducer with a declared pin', () => {
  const centerOf = (at: { x: number; y: number }) => ({ x: at.x + 20, y: at.y + 10 });
  const far = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);

  for (const how of ['trait', 'layout.pin'] as const) {
    for (const end of ['cancel', 'commit'] as const) {
      it(`leaves a node pinned by ${how} out of its frames, and holds it where the document has it after a ${end}`, () => {
        const s = scene();
        if (how === 'trait') s.scene.update(s.a, { data: { diagram: { pinned: true } } });
        const producer = forceProducer<RectPose>(graphOf(s.scene), how === 'layout.pin' ? { pin: [s.a] } : {});
        const dragged = box(500, 500);
        const pinned = new Map<NodeId, RectPose>([[s.a, dragged]]);
        for (let i = 0; i < 5; i++) expect(producer({ pinned, frame: i }).result.has(s.a)).toBe(false);
        // A cancel puts the node back; a commit leaves it at the drop.
        const doc = end === 'cancel' ? box(0, 0) : dragged;
        let frame = producer({ pinned: NO_PINS, frame: 5, documentPose: (id) => (id === s.a ? doc : undefined) });
        for (let i = 6; i < 300; i++) frame = producer({ pinned: NO_PINS, frame: i, documentPose: (id) => (id === s.a ? doc : undefined) });
        expect(frame.result.has(s.a)).toBe(false);
        // `b` is joined to `a`, so it settles near wherever `a` really holds.
        const b = centerOf(frame.result.get(s.b)!);
        const other = end === 'cancel' ? dragged : box(0, 0);
        expect(far(b, centerOf(doc))).toBeLessThan(far(b, centerOf(other)));
      });
    }
  }
});

describe('easedProducer', () => {
  it('starts where the nodes are and arrives at the layout', () => {
    const s = scene();
    const graph = graphOf(s.scene);
    const target = layered(graph);
    const producer = easedProducer<RectPose>(graph, layered, { frames: 8 });

    const first = producer({ pinned: NO_PINS, frame: 0 });
    // The first frame has barely left the start — nearer where it was than
    // where it is going.
    const startedAt = 200;
    const goingTo = target.get(s.b)!.x;
    expect(Math.abs(first.result.get(s.b)!.x - startedAt))
      .toBeLessThan(Math.abs(goingTo - startedAt) / 4);
    expect(first.done).toBe(false);

    let last = first;
    for (let i = 1; i < 8; i++) last = producer({ pinned: NO_PINS, frame: i });
    expect(last.done).toBe(true);
    for (const [id, at] of target) {
      expect(last.result.get(id)!.x).toBeCloseTo(at.x, 6);
      expect(last.result.get(id)!.y).toBeCloseTo(at.y, 6);
    }
  });

  it('leaves a pinned node out of the frame entirely', () => {
    const s = scene();
    const graph = graphOf(s.scene);
    const producer = easedProducer<RectPose>(graph, layered, { frames: 4 });
    const frame = producer({ pinned: new Map([[s.a, box(9, 9)]]), frame: 2 });
    expect(frame.result.has(s.a)).toBe(false);
  });
});

describe('useLiveLayout', () => {
  function live(algorithm: string) {
    const s = scene();
    const clock = makeClock();
    const { result } = renderHook(() => useLiveLayout<RectPose>({
      scene: s.scene,
      source: sceneParticipants<RectPose>(s.scene as never),
      algorithm,
      frames: 4,
      requestFrame: clock.requestFrame,
      cancelFrame: clock.cancelFrame,
    }));
    return { ...s, clock, handle: () => result.current };
  }

  it('shows frames without writing, then commits one entry', () => {
    const { scene: s, b, clock, handle } = live('layered');
    const before = s.get(b)!.pose;
    act(() => { handle().start(); });
    act(() => { clock.frames(2); });
    expect(s.get(b)!.pose).toEqual(before);
    expect(s.overrides.ids().length).toBeGreaterThan(0);

    act(() => { clock.frames(2); });
    expect(handle().isRunning()).toBe(false);
    expect(s.get(b)!.pose).not.toEqual(before);
    expect(s.overrides.ids()).toEqual([]);
    expect(s.historyEntries().at(-1)?.label).toBe('Layout');
  });

  it('runs an algorithm named for an Object.prototype member as layered', () => {
    const named = live('constructor');
    const plain = live('layered');
    for (const run of [named, plain]) {
      act(() => { run.handle().start(); });
      act(() => { run.clock.frames(4); });
    }
    expect(named.scene.get(named.b)!.pose).toEqual(plain.scene.get(plain.b)!.pose);
  });

  it('settles through the committed options, not an abandoned render\'s', () => {
    const s = scene();
    const clock = makeClock();
    const committed = vi.fn();
    const abandoned = vi.fn();
    let layout!: LiveLayout;
    function Probe({ onSettle }: { onSettle: () => void }): null {
      const l = useLiveLayout<RectPose>({
        scene: s.scene,
        source: sceneParticipants<RectPose>(s.scene as never),
        algorithm: 'layered',
        frames: 4,
        requestFrame: clock.requestFrame,
        cancelFrame: clock.cancelFrame,
        onSettle,
      });
      useLayoutEffect(() => { layout = l; });
      return null;
    }
    renderThenAbandon(committed, abandoned, (onSettle) => createElement(Probe, { onSettle }));
    act(() => { layout.start(); });
    act(() => { clock.frames(4); });
    expect(abandoned).not.toHaveBeenCalled();
    expect(committed).toHaveBeenCalledTimes(1);
  });

  it('routes a long edge in the same entry once it arrives, and not when stopped short', () => {
    for (const stopped of [false, true]) {
      const s = live('layered');
      const long = s.scene.add({
        kind: 'mark', layer: 'main', pose: box(0, 0, 0, 0),
        data: { diagram: { from: {}, to: {} } },
        dependsOn: [s.a, s.c],
      });
      const entries = s.scene.historyEntries().length;
      act(() => { s.handle().start(); });
      act(() => { s.clock.frames(2); });
      if (stopped) act(() => { s.handle().stop(); });
      else act(() => { s.clock.frames(2); });
      const waypoints = (s.scene.get(long)!.data as { diagram: { waypoints?: unknown[] } }).diagram.waypoints;
      expect(waypoints?.length ?? 0).toBe(stopped ? 0 : 2);
      expect(s.scene.historyEntries().length).toBe(entries + 1);
    }
  });

  it('leaves the document alone when canceled', () => {
    const { scene: s, b, clock, handle } = live('layered');
    const before = s.get(b)!.pose;
    act(() => { handle().start(); });
    act(() => { clock.frames(2); });
    act(() => { handle().cancel(); });
    expect(s.get(b)!.pose).toEqual(before);
    expect(s.overrides.ids()).toEqual([]);
  });

  it('takes a pinned box out of the frame with its whole subtree', () => {
    // The box's label is stored in its frame, so it goes where the box is shown
    // and never needs a pose of its own published.
    const { scene: s, b, clock, handle } = live('layered');
    const label = s.add({
      kind: 'mark', layer: 'main', parent: b, pose: box(4, 4, 10, 6), data: {},
    });
    act(() => { handle().start(); });
    act(() => { clock.frames(1); });
    expect(s.overrides.ids()).not.toContain(label);

    // Somebody grabs the box.
    act(() => { s.overrides.set(b, { pose: box(300, 300) }); });
    act(() => { clock.frames(1); });
    expect(s.overrides.ids()).not.toContain(label);
    // The override on the box is the grabber's, and the run leaves it alone.
    expect(s.overrides.get(b)?.pose).toEqual(box(300, 300));
    expect(scenePoseFrame(s as never).world(label)).toMatchObject({ x: 304, y: 304 });
  });

  /** `s` with a long edge `a -> c`, and that edge's written waypoints. */
  function withLong(s: ReturnType<typeof live>) {
    const long = s.scene.add({
      kind: 'mark', layer: 'main', pose: box(0, 0, 0, 0),
      data: { diagram: { from: {}, to: {} } },
      dependsOn: [s.a, s.c],
    });
    const route = () => (s.scene.get(long)!.data as { diagram: { waypoints?: Vec2[] } }).diagram.waypoints ?? [];
    return { long, route };
  }

  it('keeps a locked participant still in an eased run, and writes the routes planned around it', () => {
    const s = live('layered');
    const { long, route } = withLong(s);
    act(() => { s.scene.setLocked(s.b, true); });
    const plan = layered.plan!(graphOf(s.scene));
    const before = s.scene.get(s.b)!.pose;
    act(() => { s.handle().start(); });
    act(() => { s.clock.frames(2); });
    expect(s.scene.overrides.ids()).not.toContain(s.b);
    act(() => { s.clock.frames(2); });
    expect(s.handle().isRunning()).toBe(false);
    expect(s.scene.get(s.b)!.pose).toEqual(before);
    expect(route()).toEqual(plan.waypoints?.get(long) ?? []);
  });

  it('keeps a locked participant still in a force run', () => {
    const s = live('force');
    act(() => { s.scene.setLocked(s.b, true); });
    const before = s.scene.get(s.b)!.pose;
    act(() => { s.handle().start(); });
    for (let i = 0; i < 10; i++) {
      act(() => { s.clock.frames(1); });
      expect(s.scene.overrides.ids()).not.toContain(s.b);
    }
    act(() => { s.clock.frames(200); });
    expect(s.scene.get(s.b)!.pose).toEqual(before);
  });

  it('holds a participant locked mid-run, and writes no routes laid out for where it was going', () => {
    const s = live('layered');
    const { route } = withLong(s);
    const before = s.scene.get(s.b)!.pose;
    act(() => { s.handle().start(); });
    act(() => { s.clock.frames(2); });
    act(() => { s.scene.setLocked(s.b, true); });
    act(() => { s.clock.frames(2); });
    expect(s.handle().isRunning()).toBe(false);
    expect(s.scene.get(s.b)!.pose).toEqual(before);
    expect(route()).toEqual([]);
  });

  it('commits a force run once its motion stops', () => {
    const { scene: s, clock, handle } = live('force');
    act(() => { handle().start(); });
    act(() => { clock.frames(150); });
    expect(handle().isRunning()).toBe(false);
    expect(s.overrides.ids()).toEqual([]);
  });

  it('re-heats when the graph gains a node mid-run', () => {
    const { scene: s, clock, handle } = live('layered');
    act(() => { handle().start(); });
    act(() => { clock.frames(3); });
    act(() => {
      s.add({ kind: 'mark', layer: 'main', pose: box(400, 400), data: { diagram: {} } });
    });
    // Without the re-heat the run would have finished on frame 4.
    act(() => { clock.frames(1); });
    expect(handle().isRunning()).toBe(true);
  });

  it('eases a long edge\'s route along with the nodes, and shows the document\'s once it arrives', () => {
    const s = live('layered');
    const long = s.scene.add({
      kind: 'mark', layer: 'main', pose: box(0, 0, 0, 0),
      data: { diagram: { from: {}, to: {}, router: 'straight' } },
      dependsOn: [s.a, s.c],
      derivePath: EDGE_DERIVE_PATH as never,
    });
    const route = () => (s.scene.get(long)!.data as { diagram: { waypoints?: Vec2[] } }).diagram.waypoints ?? [];
    act(() => { s.handle().start(); });
    act(() => { s.clock.frames(4); });
    const next = route();
    expect(next).toHaveLength(2);

    // As an earlier run left it somewhere else: the next run routes it back.
    const was = next.map((p) => ({ x: p.x + 50, y: p.y - 30 }));
    const data = s.scene.get(long)!.data as { diagram: object };
    act(() => { s.scene.update(long, { data: { ...data, diagram: { ...data.diagram, waypoints: was, laidOut: was } } }); });
    expect(layered.plan!(graphOf(s.scene)).waypoints!.get(long)).toEqual(next);
    act(() => { s.handle().start(); });
    act(() => { s.clock.frames(2); });
    // Two frames of four, eased in and out: about halfway.
    const shown = s.scene.overrides.read(long)?.path;
    expect(shown?.kind).toBe('polygon');
    const coords = Array.from((shown as { coords: Float32Array }).coords);
    const passes = (p: Vec2) => coords.some((x, i) => i % 2 === 0 && Math.abs(x - p.x) < 1e-3 && Math.abs(coords[i + 1]! - p.y) < 1e-3);
    const u = easeInOutQuad(0.5);
    for (const [k, p] of was.entries()) expect(passes({ x: lerp(p.x, next[k]!.x, u), y: lerp(p.y, next[k]!.y, u) })).toBe(true);

    act(() => { s.clock.frames(2); });
    expect(route()).toEqual(next);
    expect(s.scene.overrides.ids()).toEqual([]);
  });
});

describe('a live layout in a paged scene', () => {
  /** Two loose shapes on each of two pages. */
  function paged() {
    const s = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    createPageRun(s, [{ id: 'p1', width: 1000, height: 1000 }, { id: 'p2', width: 1000, height: 1000 }]);
    for (const [id, page, x, y] of [['a1', 'p1', 300, 200], ['b1', 'p1', 60, 240], ['a2', 'p2', 500, 400], ['b2', 'p2', 100, 640]] as const) {
      s.add({ id: id as NodeId, kind: 'mark', layer: 'main', parent: page as NodeId, pose: box(x, y), data: { diagram: {} } });
    }
    return s;
  }
  const poses = (s: ReturnType<typeof paged>) => ['a1', 'b1', 'a2', 'b2'].map((id) => s.get(id as NodeId)!.pose);

  it.each(['grid', 'tree'])('lands where the layout action lands with %s', (algorithm) => {
    const s = paged();
    const written = paged();
    layoutDiagram(written, sceneParticipants<RectPose>(written as never), algorithm);
    const clock = makeClock();
    const { result } = renderHook(() => useLiveLayout<RectPose>({ scene: s as never, source: sceneParticipants<RectPose>(s as never), algorithm, requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame }));
    act(() => { result.current.start(); clock.frames(40); });
    expect(result.current.isRunning()).toBe(false);
    poses(s).forEach((pose, i) => {
      expect(pose.x).toBeCloseTo(poses(written)[i]!.x, 6);
      expect(pose.y).toBeCloseTo(poses(written)[i]!.y, 6);
    });
  });

  it("relaxes each page without the other's shapes pushing on it", () => {
    const clock = makeClock();
    const s = paged();
    const alone = paged();
    alone.removeMany(['a2' as NodeId, 'b2' as NodeId]);
    for (const at of [s, alone]) {
      const { result } = renderHook(() => useLiveLayout<RectPose>({ scene: at as never, source: sceneParticipants<RectPose>(at as never), algorithm: 'force', requestFrame: clock.requestFrame, cancelFrame: clock.cancelFrame }));
      act(() => { result.current.start(); clock.frames(2000); });
      expect(result.current.isRunning()).toBe(false);
    }
    for (const id of ['a1', 'b1'] as NodeId[]) {
      expect(s.get(id)!.pose.x).toBeCloseTo(alone.get(id)!.pose.x, 0);
      expect(s.get(id)!.pose.y).toBeCloseTo(alone.get(id)!.pose.y, 0);
    }
  });
});
