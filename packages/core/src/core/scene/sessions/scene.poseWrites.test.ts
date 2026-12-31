import { linePath, type PolygonPath } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { createEditingSession, documentScene } from './editingSession';

import { createScene } from '../scene';
import { createSetPoseOp } from '../../ops/setPose';
import type { LayoutStrategy } from '../../../layout/types';
import { asNodeId, type RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';
import type { PoseRemoval, PoseWrite } from '../poseWrites/poseWrites';

const at = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });
const A = asNodeId('a');

function setup(coalesceWindowMs?: number) {
  const scene = createScene<null, 'l', RectPose>({
    coalesceWindowMs,
    systemLayers: [{ id: 'l' }],
    initial: [{ id: A, kind: 'mark', layer: 'l', pose: at(0), data: null }],
  });
  const seen: PoseWrite<RectPose>[][] = [];
  const removed: PoseRemoval<RectPose>[][] = [];
  scene.onPoseWrite((w, r) => {
    if (w.length > 0) seen.push(w.map((x) => ({ ...x })));
    if (r.length > 0) removed.push([...r]);
  });
  return { scene, seen, removed };
}

describe('Scene.onPoseWrite', () => {
  it('captures the departing pose before its writer reuses the buffer', () => {
    const { scene, removed } = setup();
    const pose = at(3);
    scene.overrides.set(A, { pose });
    scene.batch('Remove', () => {
      scene.remove(A);
      pose.x = 50;
    });
    expect(removed[0]?.[0]?.pose).toEqual(at(3));
  });

  it('keeps a departure when a nested replacement rolls back', () => {
    const { scene, removed } = setup();
    scene.overrides.set(A, { pose: at(10) });
    scene.batch('Remove', () => {
      scene.remove(A);
      expect(() => scene.batch('Replace', () => {
        scene.add({ id: A, kind: 'mark', layer: 'l', pose: at(60), data: null });
        throw new Error('cancel replacement');
      })).toThrow('cancel replacement');
    });
    expect(removed[0]).toMatchObject([{ id: A, pose: at(10), node: { pose: at(0) } }]);
  });

  it('snapshots the override path a removed node showed', () => {
    const { scene, removed } = setup();
    const path = linePath({ x: 0, y: 0 }, { x: 10, y: 10 }) as PolygonPath;
    scene.overrides.set(A, { path });
    const before = [...path.coords];
    scene.batch('Remove', () => {
      scene.remove(A);
      path.coords[2] = 50;
    });
    const shown = removed[0]?.[0]?.path as PolygonPath;
    expect([...shown.coords]).toEqual(before);
  });

  it('reports the actual endpoints when replaying a coalesced move', () => {
    const { scene, seen } = setup(500);
    scene.setPose(A, at(5));
    scene.setPose(A, at(10));
    seen.length = 0;

    scene.undo();
    scene.redo();
    expect(seen.map(([write]) => [write?.from, write?.to])).toEqual([
      [at(10), at(0)],
      [at(0), at(10)],
    ]);
  });

  it('reports a bare setPose as a call, with the pose it left', () => {
    const { scene, seen } = setup();
    scene.setPose(A, at(5));
    expect(seen).toEqual([[{ id: A, from: at(0), to: at(5), origin: 'call', label: 'setPose' }]]);
  });

  it('reports applyBatch as ops under its label, and a batch as a call under its own', () => {
    const { scene, seen } = setup();
    scene.applyBatch([createSetPoseOp<RectPose>({ id: A, from: at(0), to: at(7) })], 'Move', {
      setPose: (id: string, p: RectPose) => scene.setPose(asNodeId(id), p),
      getPose: (id: string) => scene.get(asNodeId(id))!.pose,
    });
    scene.batch('Arrange', () => { scene.setPose(A, at(8)); scene.setPose(A, at(9)); });
    expect(seen.map((ws) => ws.map((w) => [w.origin, w.label, w.from?.x, w.to.x]))).toEqual([
      [['ops', 'Move', 0, 7]],
      [['call', 'Arrange', 7, 9]],
    ]);
  });

  it('reports undo and redo with the direction they moved', () => {
    const { scene, seen } = setup();
    scene.setPose(A, at(5));
    seen.length = 0;
    scene.undo();
    scene.redo();
    expect(seen.map((ws) => ws.map((w) => [w.origin, w.label, w.from?.x, w.to.x]))).toEqual([
      [['undo', undefined, 5, 0]],
      [['redo', undefined, 0, 5]],
    ]);
  });

  it('reports untracked writes as untracked', () => {
    const { scene, seen } = setup();
    scene.untracked(() => scene.setPose(A, at(3)));
    expect(seen[0]?.[0]?.origin).toBe('untracked');
  });

  it('reports an added node with no from, and leaves out one written back or removed', () => {
    const { scene, seen, removed } = setup();
    const b = scene.add({ kind: 'mark', layer: 'l', pose: at(20), data: null });
    scene.batch('there and back', () => { scene.setPose(A, at(4)); scene.setPose(A, at(0)); });
    scene.batch('come and go', () => {
      const c = scene.add({ kind: 'mark', layer: 'l', pose: at(30), data: null });
      scene.remove(c);
    });
    expect(seen).toEqual([[{ id: b, from: undefined, to: at(20), origin: 'call', label: 'add mark' }]]);
    expect(removed).toEqual([]);
  });

  it('reports a removed node as it was shown, with where it was and where the removal came from', () => {
    const { scene, seen, removed } = setup();
    scene.overrides.set(A, { pose: at(3) });
    scene.remove(A);
    expect(seen).toEqual([]);
    expect(removed).toHaveLength(1);
    expect(removed[0]![0]).toMatchObject({ id: A, parent: null, pose: at(3), origin: 'call', children: [] });
    expect(removed[0]![0]!.node).toMatchObject({ id: A, pose: at(0) });
  });

  it('reports a removed container once, carrying its descendants beneath it', () => {
    const scene = createScene<null, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const g = scene.add({ kind: 'group', layer: 'l', pose: at(0), data: null });
    const k = scene.add({ kind: 'mark', layer: 'l', parent: g, pose: at(4), data: null });
    const removed: PoseRemoval<RectPose>[] = [];
    scene.onPoseWrite((_w, r) => removed.push(...r));
    scene.remove(g);
    expect(removed.map((r) => r.id)).toEqual([g]);
    expect(removed[0]!.children.map((c) => [c.node, c.pose])).toEqual([[expect.objectContaining({ id: k }), at(4)]]);
  });

  it('reports how far a removed container and one it carries were scrolled', () => {
    const scene = createScene<null, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const g = scene.add({ kind: 'group', layer: 'l', pose: at(0), data: null });
    const h = scene.add({ kind: 'group', layer: 'l', parent: g, pose: at(4), data: null });
    scene.scroll.set(g, { x: 0, y: 7 });
    scene.scroll.set(h, { x: 3, y: 0 });
    const removed: PoseRemoval<RectPose>[] = [];
    scene.onPoseWrite((_w, r) => removed.push(...r));
    scene.remove(g);
    expect(removed[0]!.scroll).toEqual({ x: 0, y: 7 });
    expect(removed[0]!.children[0]!.scroll).toEqual({ x: 3, y: 0 });
    expect(scene.scroll.get(g)).toBeUndefined();
  });

  it('reports the data and the opacity an override showed a removed node with, beside its stored node', () => {
    const scene = createScene<string, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const g = scene.add({ kind: 'group', layer: 'l', pose: at(0), data: 'g' });
    const k = scene.add({ kind: 'mark', layer: 'l', pose: at(4), data: 'k', parent: g });
    scene.overrides.set(k, { data: (stored) => `${stored} shown`, alpha: 0.25 });
    const removed: PoseRemoval<RectPose>[] = [];
    scene.onPoseWrite((_w, r) => removed.push(...r));
    scene.remove(g);
    expect(removed[0]).not.toHaveProperty('data');
    expect(removed[0]).not.toHaveProperty('alpha');
    expect(removed[0]!.children[0]).toMatchObject({ node: { id: k, data: 'k' }, data: 'k shown', alpha: 0.25 });
  });

  it('reports an undone add as a removal by the undo, its children beneath it', () => {
    const scene = createScene<null, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    let g!: NodeId;
    scene.batch('make', () => {
      g = scene.add({ kind: 'group', layer: 'l', pose: at(0), data: null });
      scene.add({ kind: 'mark', layer: 'l', parent: g, pose: at(4), data: null });
    });
    const removed: PoseRemoval<RectPose>[] = [];
    scene.onPoseWrite((_w, r) => removed.push(...r));
    scene.undo();
    expect(removed.map((r) => [r.id, r.origin, r.children.length])).toEqual([[g, 'undo', 1]]);
  });

  it('reports a node removed and put back within one change as moved, not removed', () => {
    const { scene, seen, removed } = setup();
    scene.batch('swap', () => {
      scene.remove(A);
      scene.add({ id: A, kind: 'mark', layer: 'l', pose: at(6), data: null });
    });
    expect(removed).toEqual([]);
    expect(seen).toEqual([[expect.objectContaining({ id: A, from: at(0), to: at(6) })]]);
  });

  it('reports a node removed and put back within one change from its stored pose, not its override', () => {
    const { scene, seen, removed } = setup();
    scene.overrides.set(A, { pose: at(3) });
    scene.batch('swap', () => {
      scene.remove(A);
      scene.add({ id: A, kind: 'mark', layer: 'l', pose: at(0), data: null });
    });
    expect(removed).toEqual([]);
    expect(seen).toEqual([]);
  });

  it('reports a node moved, removed, and put back within one change from the pose it had before the change', () => {
    const { scene, seen } = setup();
    scene.batch('swap', () => {
      scene.setPose(A, at(4));
      scene.remove(A);
      scene.add({ id: A, kind: 'mark', layer: 'l', pose: at(6), data: null });
    });
    expect(seen).toEqual([[expect.objectContaining({ id: A, from: at(0), to: at(6) })]]);
  });

  it('leaves out a descendant the change both added and removed', () => {
    const scene = createScene<null, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const g = scene.add({ kind: 'group', layer: 'l', pose: at(0), data: null });
    const k = scene.add({ kind: 'mark', layer: 'l', parent: g, pose: at(4), data: null });
    const removed: PoseRemoval<RectPose>[] = [];
    const seen: PoseWrite<RectPose>[] = [];
    scene.onPoseWrite((w, r) => { seen.push(...w); removed.push(...r); });
    scene.batch('fill and drop', () => {
      scene.add({ kind: 'mark', layer: 'l', parent: g, pose: at(8), data: null });
      scene.remove(g);
    });
    expect(seen).toEqual([]);
    expect(removed.map((r) => r.id)).toEqual([g]);
    expect(removed[0]!.children.map((c) => (c.node as { id: NodeId }).id)).toEqual([k]);
  });

  it('reports a child removed with its parent and put back within one change as moved', () => {
    const scene = createScene<null, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const g = scene.add({ kind: 'group', layer: 'l', pose: at(0), data: null });
    const k = scene.add({ kind: 'mark', layer: 'l', parent: g, pose: at(4), data: null });
    const removed: PoseRemoval<RectPose>[] = [];
    const seen: PoseWrite<RectPose>[] = [];
    scene.onPoseWrite((w, r) => { seen.push(...w); removed.push(...r); });
    scene.batch('reinsert', () => {
      scene.remove(g);
      scene.add({ id: g, kind: 'group', layer: 'l', pose: at(0), data: null });
      scene.add({ id: k, kind: 'mark', layer: 'l', parent: g, pose: at(5), data: null });
    });
    expect(removed).toEqual([]);
    expect(seen).toEqual([expect.objectContaining({ id: k, from: at(4), to: at(5) })]);
  });

  it('still reports a child as removed when only its parent is put back', () => {
    const scene = createScene<null, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const g = scene.add({ kind: 'group', layer: 'l', pose: at(0), data: null });
    const k = scene.add({ kind: 'mark', layer: 'l', parent: g, pose: at(4), data: null });
    const removed: PoseRemoval<RectPose>[] = [];
    scene.onPoseWrite((_w, r) => removed.push(...r));
    scene.batch('reinsert', () => {
      scene.remove(g);
      scene.add({ id: g, kind: 'group', layer: 'l', pose: at(0), data: null });
    });
    expect(removed.map((r) => [r.id, r.parent, r.pose])).toEqual([[k, g, at(4)]]);
  });

  it('reports a node an undo brings back as added', () => {
    const { scene, seen } = setup();
    scene.remove(A);
    expect(seen).toEqual([]);
    scene.undo();
    expect(seen).toEqual([[{ id: A, from: undefined, to: at(0), origin: 'undo' }]]);
  });

  it("reports a layout's arranging as layout", () => {
    const stack: LayoutStrategy<RectPose> = {
      snap: { pickTarget: () => null },
      // Newest first, so each arrival pushes the others down.
      childPoses: (c, children) => new Map(children.map((ch, i) => [ch.id, { ...c.bounds, y: (children.length - 1 - i) * 5, height: 5 }])),
      getDropTargets: () => [],
      reflowPoses: () => new Map(),
      commitDrop: () => [],
    };
    const C = asNodeId('C');
    const scene = createScene<null, 'l', RectPose>({
      systemLayers: [{ id: 'l' }],
      initial: [{ id: C, kind: 'group', layer: 'l', pose: { x: 0, y: 0, width: 9, height: 90 }, data: null, layout: stack }],
    });
    const k = scene.add({ kind: 'mark', layer: 'l', parent: C, pose: at(50, 50), data: null });
    const seen: PoseWrite<RectPose>[] = [];
    scene.onPoseWrite((w) => seen.push(...w));
    scene.add({ kind: 'mark', layer: 'l', parent: C, pose: at(50, 50), data: null });
    expect(seen.find((w) => w.id === k)).toMatchObject({ from: { y: 0 }, to: { y: 5 }, origin: 'layout' });
  });

  it('does not report loadState or the initial nodes', () => {
    const { scene, seen } = setup();
    scene.loadState(scene.toJSON());
    expect(seen).toEqual([]);
  });

  it('reports before the scene notifies its subscribers, and stops when unsubscribed', () => {
    const scene = createScene<null, 'l', RectPose>({
      systemLayers: [{ id: 'l' }],
      initial: [{ id: A, kind: 'mark', layer: 'l', pose: at(0), data: null }],
    });
    const order: string[] = [];
    scene.subscribe(() => order.push('notify'));
    const off = scene.onPoseWrite(() => order.push('write'));
    scene.setPose(A, at(1));
    off();
    scene.setPose(A, at(2));
    expect(order).toEqual(['write', 'notify', 'notify']);
  });
});

describe('departure frames', () => {
  const group = asNodeId('departure-frame');

  it.each([false, true])('preserves the departure under a newly singular parent (removed: %s)', (removeParent) => {
    const { scene, removed } = setup();
    scene.add({ id: group, kind: 'group', layer: 'l', pose: at(10), data: null });
    scene.move(A, group);
    scene.setPose(A, at(3));
    scene.batch('Remove and flatten', () => {
      scene.remove(A);
      scene.setPose(group, { ...at(60), transform: [0, 0, 0, 1] });
      if (removeParent) scene.remove(group);
    });
    expect(removed[0]).toContainEqual(expect.objectContaining({ id: A, parent: null, pose: expect.objectContaining({ x: 13 }) }));
  });

  it('reports a child in a view that did not observe its parent leave', () => {
    const { scene, removed } = setup();
    scene.add({ id: group, kind: 'group', layer: 'l', pose: at(10), data: null });
    scene.move(A, group);
    scene.setPose(A, at(3));
    const session = createEditingSession(scene);
    const heard: PoseRemoval<RectPose>[] = [];
    const listen = () => session.onPoseWrite((_writes, departures) => heard.push(...departures));
    const off = listen();
    scene.batch('Remove child and parent', () => {
      scene.remove(A);
      off();
      scene.remove(group);
      listen();
    });
    expect(removed[0]).toMatchObject([{ id: group, children: [{ id: A }] }]);
    expect(heard).toMatchObject([{ id: A, parent: null, pose: { x: 13 } }]);
  });

  it('keeps a separately removed child in the world position where it departed', () => {
    const { scene, removed } = setup();
    const initial = { ...at(10), rotation: Math.PI / 2 };
    scene.add({ id: group, kind: 'group', layer: 'l', pose: initial, data: null });
    scene.move(A, group);
    scene.setPose(A, at(3));
    scene.batch('Remove child and parent', () => {
      scene.remove(A);
      scene.setPose(group, at(60));
      scene.remove(group);
    });
    const [parent] = removed[0]!;
    const world = scene.composition.compose(parent!.pose, parent!.children[0]!.pose);
    const expected = scene.composition.compose(initial, at(3));
    expect(world.x).toBeCloseTo(expected.x);
    expect(world.y).toBeCloseTo(expected.y);
    expect(world.rotation).toBeCloseTo(expected.rotation!);
  });

  it.each([false, true])('uses the original position through a temporary scrolled parent (removed first: %s)', (separate) => {
    const { scene, removed } = setup();
    scene.batch('Temporary grouping', () => {
      scene.add({ id: group, kind: 'group', layer: 'l', pose: at(20), data: null });
      scene.move(A, group);
      scene.setPose(A, at(5));
      scene.scroll.set(group, { x: 2, y: 0 });
      if (separate) scene.remove(A);
      scene.remove(group);
    });
    expect(removed[0]).toMatchObject([{ id: A, parent: null, pose: { x: 23 } }]);
  });

  it('reports a child in its surviving parent’s updated frame', () => {
    const { scene, removed } = setup();
    scene.add({ id: group, kind: 'group', layer: 'l', pose: at(10), data: null });
    scene.move(A, group);
    scene.setPose(A, at(3));
    scene.batch('Remove child and move parent', () => {
      scene.remove(A);
      scene.setPose(group, at(60));
    });
    expect(scene.composition.compose(at(60), removed[0]![0]!.pose).x).toBeCloseTo(13);
  });

  it.each([false, true])('reports departures as each session showed them (session edits: %s)', (sessionEdits) => {
    const { scene, removed } = setup();
    const session = createEditingSession(scene);
    const departing: PoseRemoval<RectPose>[] = [];
    const sameView: PoseRemoval<RectPose>[] = [];
    session.onPoseWrite((_writes, batch) => departing.push(...batch));
    session.onPoseWrite((_writes, batch) => sameView.push(...batch));
    session.overrides.set(A, { pose: at(80), alpha: 0.5 });
    session.scroll.set(A, { x: 5, y: 2 });
    (sessionEdits ? session : scene).remove(A);
    expect(removed[0]![0]!.pose.x).toBe(0);
    expect(departing).toMatchObject([{ id: A, pose: { x: 80 }, alpha: 0.5, scroll: { x: 5, y: 2 } }]);
    expect(sameView).toEqual(departing);
  });
});

describe('Scene.onPoseWrite — a removed derived node', () => {
  it('resolves its reported pose against the scene, so a table kept per scene is the one its derivation finds', () => {
    const scene = createScene<null, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const source = scene.add({ kind: 'mark', layer: 'l', pose: at(0), data: null });
    const read: object[] = [];
    const derived = scene.add({
      kind: 'mark', layer: 'l', pose: at(0), data: null, dependsOn: [source],
      derivePose: (_node, [dep]) => { read.push(dep!.scene!); return at(4); },
    });
    const removed: PoseRemoval<RectPose>[] = [];
    scene.onPoseWrite((_w, r) => removed.push(...r));
    scene.remove(derived);
    expect(removed[0]?.pose).toEqual(at(4));
    expect(read.length).toBeGreaterThan(0);
    for (const s of read) expect(documentScene(s)).toBe(scene);
  });
});
