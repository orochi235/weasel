import { describe, expect, it } from 'vitest';
import {
  asNodeId, composeWorldPose, createScene, RIGID_POSE_COMPOSITION, scenePoseAdapter, type LayoutChild, type RectPose,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { gridSlots, ringSlots, rowSlots } from './arrangements';
import { slots } from './slots';
import { dropOf } from './testing/drops';

type P = { x: number; y: number; width: number; height: number };

const container = { id: 'C', bounds: { x: 0, y: 0, width: 300, height: 100 } };
const at = (id: string, cx: number, cy = 50): LayoutChild<P> => ({
  id,
  pose: { x: cx - 5, y: cy - 5, width: 10, height: 10 },
});
const centers = (poses: Map<string, P>, ids: string[]) =>
  ids.map((id) => {
    const p = poses.get(id)!;
    return [Math.round(p.x + p.width / 2), Math.round(p.y + p.height / 2)];
  });

describe('arrangements', () => {
  it('rowSlots spreads the count along the axis, centered across it', () => {
    expect(rowSlots()(container.bounds, 3).map((s) => [s.x, s.y])).toEqual([[50, 50], [150, 50], [250, 50]]);
    expect(rowSlots({ axis: 'y' })({ x: 0, y: 0, width: 40, height: 100 }, 2).map((s) => [s.x, s.y])).toEqual([
      [20, 25],
      [20, 75],
    ]);
  });

  it('rowSlots at a fixed pitch stays centered whatever the count', () => {
    expect(rowSlots({ pitch: 20 })(container.bounds, 3).map((s) => s.x)).toEqual([130, 150, 170]);
  });

  it('gridSlots adds a row when the last one fills', () => {
    const grid = gridSlots({ cols: 2 });
    const bounds = { x: 0, y: 0, width: 100, height: 100 };
    expect(grid(bounds, 2).map((s) => [s.x, s.y])).toEqual([[25, 50], [75, 50]]);
    expect(grid(bounds, 3).map((s) => [s.x, s.y])).toEqual([[25, 25], [75, 25], [25, 75]]);
  });

  it('ringSlots walks the ellipse inscribed in the bounds from the top', () => {
    const ring = ringSlots()({ x: 0, y: 0, width: 200, height: 100 }, 4);
    expect(ring.map((s) => [Math.round(s.x), Math.round(s.y)])).toEqual([[100, 0], [200, 50], [100, 100], [0, 50]]);
    expect(ring[1]!.angle).toBeCloseTo(0);
  });

  it('ringSlots faces each slot on an ellipse along its line from the center', () => {
    const [slot] = ringSlots({ start: Math.PI / 4 })({ x: 0, y: 0, width: 200, height: 100 }, 1);
    expect(slot!.angle).toBeCloseTo(Math.atan2(slot!.y - 50, slot!.x - 100));
    expect(slot!.angle).toBeCloseTo(Math.atan2(1, 2));
  });

  it('ringSlots collapses an axis its inset would pull past the center', () => {
    const flat = ringSlots({ inset: 30 })({ x: 0, y: 0, width: 100, height: 20 }, 4);
    expect(flat.map((s) => [Math.round(s.x), Math.round(s.y)])).toEqual([[50, 10], [70, 10], [50, 10], [30, 10]]);
  });

  it('ringSlots over a partial sweep puts a slot on each end', () => {
    const arc = ringSlots({ start: Math.PI, sweep: Math.PI })({ x: 0, y: 0, width: 200, height: 200 }, 3);
    expect(arc.map((s) => [Math.round(s.x), Math.round(s.y)])).toEqual([[0, 100], [100, 0], [200, 100]]);
  });
});

describe('slots', () => {
  const layout = slots<P>({ arrangement: rowSlots() });

  it('gives each child a slot in the order they sit in, keeping their size', () => {
    const got = layout.childPoses(container, [at('b', 210), at('a', 20), at('c', 140)]);
    expect(centers(got, ['a', 'c', 'b'])).toEqual([[50, 50], [150, 50], [250, 50]]);
    expect(got.get('a')).toMatchObject({ width: 10, height: 10 });
  });

  it('offers a drag from inside every slot, and shifts the siblings between', () => {
    const children = [at('b', 150), at('c', 250)];
    const dragged = dropOf({ id: 'a', originPose: at('a', 50).pose, pose: at('a', 240).pose, sourceContainerId: 'C' });
    const targets = layout.getDropTargets(container, children, dragged);
    expect(targets.map((t) => t.origin.x)).toEqual([50, 150, 250]);
    const preview = layout.reflowPoses(container, children, dragged, targets[2]!);
    expect(centers(preview, ['b', 'c', 'a'])).toEqual([[50, 50], [150, 50], [250, 50]]);
    const ops = layout.commitDrop(container, children, dragged, targets[2]!);
    expect(ops).toHaveLength(3);
  });

  it('lands a drop of several together, in drag order, against the count before the drag', () => {
    // Four slots at 37.5, 112.5, 187.5, 262.5; a and b move two slots right.
    const children = [at('c', 187.5), at('d', 262.5)];
    const drop = dropOf(
      { id: 'a', originPose: at('a', 37.5).pose, pose: at('a', 187.5).pose, sourceContainerId: 'C' },
      { id: 'b', originPose: at('b', 112.5).pose, pose: at('b', 262.5).pose, sourceContainerId: 'C' },
    );
    const targets = layout.getDropTargets(container, children, drop);
    expect(targets.map((t) => t.origin.x)).toEqual([37.5, 112.5, 187.5]);
    const target = layout.snap.pickTarget(targets, drop.members[0]!.probe)!;
    const landed = layout.reflowPoses(container, children, drop, target);
    expect(centers(landed, ['c', 'd', 'a', 'b']).map(([x]) => x)).toEqual([38, 113, 188, 263]);
  });

  it('counts a drop of several from outside whole', () => {
    // Two here at 75 and 225; two more make four slots, and the pair is offered three places.
    const children = [at('c', 75), at('d', 225)];
    const drop = dropOf(
      { id: 'a', originPose: at('a', 900).pose, pose: at('a', 187.5).pose, sourceContainerId: null },
      { id: 'b', originPose: at('b', 950).pose, pose: at('b', 262.5).pose, sourceContainerId: null },
    );
    const targets = layout.getDropTargets(container, children, drop);
    expect(targets.map((t) => t.origin.x)).toEqual([37.5, 112.5, 187.5]);
    const landed = layout.reflowPoses(container, children, drop, layout.snap.pickTarget(targets, drop.members[0]!.probe)!);
    expect(centers(landed, ['c', 'd', 'a', 'b']).map(([x]) => x)).toEqual([38, 113, 188, 263]);
    expect(layout.commitDrop(container, children, drop, targets[2]!)).toHaveLength(4);
  });

  it('makes room for a drag from outside, at the slot it picks', () => {
    const children = [at('a', 75), at('b', 225)];
    const dragged = dropOf({ id: 'z', originPose: at('z', 900).pose, pose: at('z', 140).pose, sourceContainerId: null });
    const targets = layout.getDropTargets(container, children, dragged);
    expect(targets.map((t) => t.origin.x)).toEqual([50, 150, 250]);
    const preview = layout.reflowPoses(container, children, dragged, targets[1]!);
    expect(centers(preview, ['a', 'b'])).toEqual([[50, 50], [250, 50]]);
    expect(targets[1]!.pose).toMatchObject({ x: 145, y: 45 });
  });

  it('places an arrival at the slot nearest where it was put, and leaves the order of the rest', () => {
    const children = [at('a', 75), at('b', 225), at('new', 160)];
    const got = layout.arrive!(container, children, new Set(['new']))!;
    expect(centers(got.poses, ['a', 'new', 'b'])).toEqual([[50, 50], [150, 50], [250, 50]]);
  });

  it('leaves a drop from outside where it was shown when the layout pass arrives it', () => {
    const narrow = { id: 'C', bounds: { x: 0, y: 0, width: 120, height: 100 } };
    const children = [at('z', 30), at('y', 90)];
    const dragged = dropOf({ id: 'X', originPose: at('X', 900).pose, pose: at('X', 110).pose, sourceContainerId: null });
    const target = layout.getDropTargets(narrow, children, dragged)[2]!;
    const shifted = layout.reflowPoses(narrow, children, dragged, target);
    // The scene after commitDrop: the siblings shifted, the drop at its slot.
    const dropped = [...children.map((c) => ({ id: c.id, pose: shifted.get(c.id) ?? c.pose })), { id: 'X', pose: target.pose }];
    const got = layout.arrive!(narrow, dropped, new Set(['X']))!;
    const final = (id: string) => got.poses.get(id) ?? dropped.find((c) => c.id === id)!.pose;
    expect(['z', 'y', 'X'].map((id) => final(id).x + 5)).toEqual([20, 60, 100]);
  });

  it('places an arrival at its nearest slot in a container far from the origin', () => {
    const far = { id: 'C', bounds: { x: 1e9, y: 0, width: 1, height: 1 } };
    const dot = (id: string, cx: number): LayoutChild<P> => ({ id, pose: { x: cx - 0.05, y: 0.45, width: 0.1, height: 0.1 } });
    const got = slots<P>({ arrangement: rowSlots() }).arrive!(far, [dot('a', 1e9 + 0.5), dot('z', 1e9 + 0.125)], new Set(['z']));
    expect(got!.poses.get('z')!.x + 0.05 - 1e9).toBeCloseTo(0.25);
    expect(got!.poses.get('a')!.x + 0.05 - 1e9).toBeCloseTo(0.75);
  });

  it('closes up in order when a child departs', () => {
    const children = [at('a', 50), at('c', 250)];
    const got = layout.depart!(container, children, new Set(['b']))!;
    expect(centers(got.poses, ['a', 'c'])).toEqual([[75, 50], [225, 50]]);
  });

  it('refuses arrivals and outside drops past the slots an arrangement offers', () => {
    const two = slots<P>({ arrangement: (bounds, count) => rowSlots()(bounds, Math.min(count, 2)) });
    const children = [at('a', 75), at('b', 225)];
    expect(two.arrive!(container, [...children, at('c', 10)], new Set(['c']))).toBeNull();
    const dragged = dropOf({ id: 'z', originPose: at('z', 900).pose, pose: at('z', 140).pose, sourceContainerId: null });
    expect(two.getDropTargets(container, children, dragged)).toEqual([]);
  });

  it('refuses arrivals and outside drops past its capacity', () => {
    const two = slots<P>({ arrangement: rowSlots(), capacity: 2 });
    const children = [at('a', 75), at('b', 225)];
    expect(two.arrive!(container, [...children, at('c', 10)], new Set(['c']))).toBeNull();
    const dragged = dropOf({ id: 'z', originPose: at('z', 900).pose, pose: at('z', 140).pose, sourceContainerId: null });
    expect(two.getDropTargets(container, children, dragged)).toEqual([]);
  });

  it('keeps the order of a container over its capacity when one leaves, whatever the ids', () => {
    // Five across 300, as a row placed them before the cap: the last two ids sort opposite to their places.
    const five = slots<P>({ arrangement: rowSlots(), capacity: 4 });
    const placed = [at('b', 30), at('c', 90), at('d', 150), at('z', 210), at('y', 270)];
    const got = five.depart!(container, placed.slice(1), new Set(['b']))!;
    expect(centers(got.poses, ['c', 'd', 'z', 'y'])).toEqual([[38, 50], [113, 50], [188, 50], [263, 50]]);
  });

  it('hands a slot its angle through slotToPose', () => {
    type Spun = P & { rotation: number };
    const ring = slots<Spun>({
      arrangement: ringSlots(),
      slotToPose: (slot, pose) => ({ ...pose, x: slot.x, y: slot.y, rotation: slot.angle ?? 0 }),
    });
    const got = ring.childPoses({ id: 'R', bounds: { x: 0, y: 0, width: 100, height: 100 } }, [
      { id: 'a', pose: { x: 50, y: 0, width: 0, height: 0, rotation: 0 } },
      { id: 'b', pose: { x: 50, y: 100, width: 0, height: 0, rotation: 0 } },
    ]);
    expect(got.get('a')!.rotation).toBeCloseTo(-Math.PI / 2);
    expect(got.get('b')!.rotation).toBeCloseTo(Math.PI / 2);
  });

  it('puts a custom centerOf point on the slot by default, so the order holds on the next layout', () => {
    const byLeft = slots<P>({ arrangement: rowSlots(), centerOf: (p) => ({ x: p.x, y: p.y + p.height / 2 }) });
    const box = { id: 'C', bounds: { x: 0, y: 0, width: 200, height: 100 } };
    const first = byLeft.childPoses(box, [
      { id: 'z', pose: { x: 50, y: 45, width: 20, height: 10 } },
      { id: 'a', pose: { x: 150, y: 45, width: 180, height: 10 } },
    ]);
    expect([first.get('z')!.x, first.get('a')!.x]).toEqual([50, 150]);
    const again = byLeft.childPoses(box, [...first].map(([id, pose]) => ({ id, pose })));
    expect([again.get('z')!.x, again.get('a')!.x]).toEqual([50, 150]);
  });

  it('commits a sibling whose slot turns in place', () => {
    type Turned = P & { angle: number };
    const turning = slots<Turned>({
      arrangement: (_bounds, count) =>
        count === 1 ? [{ x: 50, y: 50, angle: 0 }] : [{ x: 50, y: 50, angle: 1 }, { x: 80, y: 50, angle: 0 }],
      slotToPose: (slot, pose) => ({ ...pose, x: slot.x - pose.width / 2, y: slot.y - pose.height / 2, angle: slot.angle ?? 0 }),
    });
    const a = { id: 'a', pose: { x: 45, y: 45, width: 10, height: 10, angle: 0 } };
    const drop = dropOf<Turned>({
      id: 'z', originPose: { x: 500, y: 500, width: 10, height: 10, angle: 0 },
      pose: { x: 75, y: 45, width: 10, height: 10, angle: 0 }, sourceContainerId: null,
    });
    const target = turning.getDropTargets(container, [a], drop).find((t) => t.pose.x === 75)!;
    const ops = turning.commitDrop(container, [a], drop, target);
    expect(ops.map((op) => (op.args as { id: string; to: Turned }).to.angle)).toEqual([1, 0]);
  });
});

describe('slots as a scene layout', () => {
  const box = (cx: number, cy = 50): RectPose => ({ x: cx - 5, y: cy - 5, width: 10, height: 10 });

  it('re-spaces the row on insert and delete, each as one undo step', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const G = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 300, height: 100 },
      layout: slots<RectPose>({ arrangement: rowSlots() }),
    });
    const leaf = (pose: RectPose) => scene.add({ kind: 'mark', layer: 'main', data: {}, pose, parent: G as NodeId });
    const a = leaf(box(10));
    expect(scene.get(a)!.pose).toEqual(box(150));
    const b = leaf(box(290));
    expect(scene.get(a)!.pose).toEqual(box(75));
    expect(scene.get(b)!.pose).toEqual(box(225));
    scene.remove(a);
    expect(scene.get(b)!.pose).toEqual(box(150));
    scene.undo();
    expect(scene.get(a)!.pose).toEqual(box(75));
    expect(scene.get(b)!.pose).toEqual(box(225));
  });

  it('keeps the row\'s order when the container is resized, reading each child against the slots it was placed in', () => {
    for (const composition of [undefined, RIGID_POSE_COMPOSITION]) {
      const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition });
      const G = scene.add({
        kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 100 },
        layout: slots<RectPose>({ arrangement: rowSlots() }),
      });
      const leaf = (id: string, pose: RectPose) => scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', data: {}, pose, parent: G as NodeId });
      // The id tie-break would put a first: both old centers are nearest the second slot of the narrower row.
      const z = leaf('z', box(25));
      const a = leaf('a', box(75));
      const world = (id: NodeId) => (composeWorldPose(scenePoseAdapter(scene as never), id, scene.composition.compose as never) as RectPose).x + 5;
      expect([world(z), world(a)]).toEqual([25, 75]);
      // Narrowed from the right, then from the left, where a frame takes its children along.
      scene.setPose(G, { x: 0, y: 0, width: 40, height: 100 });
      expect([world(z), world(a)]).toEqual([10, 30]);
      scene.setPose(G, { x: 60, y: 0, width: 40, height: 100 });
      expect([world(z), world(a)]).toEqual([70, 90]);
    }
  });
});
