import { describe, expect, expectTypeOf, it } from 'vitest';
import { asNodeId, createScene, unionOfChildren, type RectPose } from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import { bakeSymmetry, carryPose, type BoxPose } from './bake';
import { createSymmetry } from './controller';
import { symmetryRegistry } from './group';
import { VERTICAL_AXIS } from './kinds';

function setup() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
  const sym = createSymmetry(scene as never);
  const group = sym.create({ center: { x: 0, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
  scene.add({
    kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'),
    pose: { x: 20, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
  });
  return { scene, group };
}

describe('bakeSymmetry', () => {
  it('keeps the group\'s own stated fields and data, less its symmetry', () => {
    const { scene, group } = setup();
    scene.update(group, { data: { ...(scene.get(group)!.data as object), label: 'L' } });
    scene.setHidden(group, true);
    const baked = scene.get(bakeSymmetry(scene as never, group)!.group)!;
    expect(baked.data).toEqual({ label: 'L' });
    expect(baked).toMatchObject({ hidden: true });
  });

  it('bakes a nested container\'s own copies first, so the mirrored copy\'s repeats run mirrored', () => {
    const { scene, group } = setup();
    const copies = () => [[1, 0, 0, 1, 50, 0] as const];
    const inner = scene.add({
      kind: 'group', layer: 'main', parent: group, pose: { x: 40, y: 0, width: 10, height: 10 }, data: {},
      copiesFromPose: copies as never,
    } as never);
    // Stored in the inner group's frame: it draws at 80..90, and its repeat at 130..140.
    scene.add({ kind: 'mark', layer: 'main', parent: inner, id: asNodeId('dot'), pose: { x: 40, y: 0, width: 10, height: 10 }, data: {} });
    const baked = bakeSymmetry(scene as never, group)!.group;
    const under = (id: string): string[] => scene.childrenOf(id as never).flatMap((c) => [c, ...under(c)]);
    const nodes = under(baked).map((c) => scene.get(c as never)!);
    expect(nodes.some((n) => (n as { copiesFromPose?: unknown }).copiesFromPose)).toBe(false);
    const dots = nodes.filter((n) => n.kind === 'mark' && n.id !== 'sq' && (n.pose as RectPose).y === 0);
    expect(dots.map((n) => (n.pose as RectPose).x + 5).sort((a, b) => a - b)).toEqual([-135, -85, 85, 135]);
  });
});

describe('carryPose', () => {
  it('keeps extra fields and makes the outgoing frame optional', () => {
    const pose = { x: 0, y: 0, width: 10, height: 10, rotation: 0, name: 'square' as const };
    const carried = carryPose(pose, [1, 0, 0, 1, 5, 0]);
    expectTypeOf(carried.rotation).toEqualTypeOf<number | undefined>();
    expectTypeOf(carried.name).toEqualTypeOf<'square'>();
    expect(carried).toEqual({ x: 5, y: 0, width: 10, height: 10, name: 'square' });
  });

  it('returns numeric coordinates even when the input coordinates are literals', () => {
    const pose = { x: 0, y: 0, width: 10, height: 10 } as const;
    const carried = carryPose(pose, [1, 0, 0, 1, 5, 3]);
    expectTypeOf(carried.x).toEqualTypeOf<number>();
    expectTypeOf(carried.y).toEqualTypeOf<number>();
    expectTypeOf(carried.width).toEqualTypeOf<10>();
    expect(carried).toMatchObject({ x: 5, y: 3 });
  });

  it('keeps an authored scale below 1e-12 rather than rounding the baked frame to a singular one', () => {
    const pose: BoxPose = { x: 0, y: 0, width: 10, height: 10, transform: [1e-13, 0, 0, 1e-13] };
    expect(carryPose(pose, [1, 0, 0, 1, 5, 0]).transform).toEqual([1e-13, 0, 0, 1e-13]);
    const turned = carryPose(pose, [0, 1, -1, 0, 0, 0]);
    expect(turned.rotation).toBeCloseTo(Math.PI / 2, 12);
    expect(turned.transform).toEqual([1e-13, 0, 0, 1e-13]);
  });

  it('still rounds what a quarter turn leaves in a unit frame', () => {
    const out = carryPose<BoxPose>({ x: 0, y: 0, width: 10, height: 10 }, [Math.cos(Math.PI / 2), 1, -1, Math.cos(Math.PI / 2), 0, 0]);
    expect(out.rotation).toBe(Math.PI / 2);
    expect(out.transform).toBeUndefined();
  });
});

describe('bakeSymmetry, copying a subtree', () => {
  const ids = (scene: ReturnType<typeof setup>['scene'], baked: string) => scene.childrenOf(baked as never);

  it('bakes a locked shape and a locked group, each copy locked and holding its children', () => {
    const { scene, group } = setup();
    const box = scene.add({
      kind: 'group', layer: 'main', parent: group, id: asNodeId('box'), pose: { x: 40, y: 0, width: 10, height: 10 }, data: {},
    });
    scene.add({ kind: 'mark', layer: 'main', parent: box, pose: { x: 40, y: 0, width: 5, height: 5 }, data: {} });
    scene.setLocked(asNodeId('sq'), true);
    scene.setLocked(box, true);
    const baked = bakeSymmetry(scene as never, group)!.group;
    const kids = ids(scene, baked).map((c) => scene.get(c)!);
    expect(kids.map((n) => n.locked === true)).toEqual([true, true, true, true]);
    expect(kids.map((n) => scene.childrenOf(n.id).length)).toEqual([0, 1, 0, 1]);
  });

  it('carries a derived path and its id-list dependsOn, remapped to the copies made with it', () => {
    const { scene, group } = setup();
    const route = () => rectPath(0, 0, 1, 1);
    scene.add({ kind: 'mark', layer: 'main', parent: group, id: asNodeId('b'), pose: { x: 50, y: 10, width: 10, height: 10 }, data: {} });
    scene.add({
      kind: 'mark', layer: 'main', parent: group, id: asNodeId('edge'), pose: { x: 20, y: 10, width: 40, height: 10 }, data: {},
      dependsOn: [asNodeId('sq'), asNodeId('b')], derivePath: route as never,
    });
    const shell = scene.add({
      kind: 'group', layer: 'main', parent: group, pose: { x: 70, y: 0, width: 10, height: 10 }, data: {},
      dependsOn: 'children', derivePath: route as never,
    });
    const baked = bakeSymmetry(scene as never, group)!.group;
    const [sq, b, edge, , sqCopy, bCopy, edgeCopy, shellCopy] = ids(scene, baked).map((c) => scene.get(c)!);
    expect([sq!.id, b!.id, edge!.id]).toEqual(['sq', 'b', 'edge']);
    expect(edge!.dependsOn).toEqual(['sq', 'b']);
    expect(edgeCopy!.derivePath).toBe(route);
    expect(edgeCopy!.dependsOn).toEqual([sqCopy!.id, bCopy!.id]);
    expect(shellCopy!.id).not.toBe(shell);
    expect(shellCopy).toMatchObject({ dependsOn: 'children', derivePath: route });
  });

  it('lands an empty derived group\'s copy at its carried place', () => {
    const { scene, group } = setup();
    scene.add({
      kind: 'group', layer: 'main', parent: group, id: asNodeId('empty'), pose: { x: 40, y: 0, width: 10, height: 10 },
      data: {}, dependsOn: 'children', derivePose: unionOfChildren,
    });
    const baked = bakeSymmetry(scene as never, group)!.group;
    const copy = scene.get(ids(scene, baked).at(-1)!)!;
    expect(copy.derivePose).toBe(unionOfChildren);
    expect(copy.pose).toMatchObject({ x: -50, y: 0 });
  });
});

describe('bakeSymmetry, on a locked group', () => {
  it('refuses, and leaves the group as it was', () => {
    const { scene, group } = setup();
    scene.setLocked(group, true);
    expect(() => bakeSymmetry(scene as never, group)).toThrow(/locked/);
    expect(scene.childrenOf(group)).toEqual(['sq']);
  });
});
