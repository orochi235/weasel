/**
 * A boolean group with a single operand shows that operand's outline, in the
 * group's own paint, whatever its operation.
 */
import { describe, expect, it } from 'vitest';
import { PATH_M, PathBuilder, pathContainsPoint, worldCoords, type Path } from '@weasel-js/geom';
import { booleanOfChildren, operandParts } from './booleanOfChildren';
import { derivedPartsOf, pathFromParts } from './derivedParts';
import type { DerivedDep } from '../nodeFields/nodeFnTypes';
import { createScene } from '../scene';
import { RIGID_POSE_COMPOSITION } from '../posing/composePose';
import { derivedDepOf } from '../posing/effectivePose';
import { asNodeId, type RectPose } from '../types';

const RED = { paint: { kind: 'solid', color: '#ff0000' } } as const;

/** An operand that derives `path`, which is what a dep's `path` holds; a node that derives none is read by its kind. */
const depOf = (path: Path): DerivedDep<unknown> =>
  ({ node: { kind: 'mark', dependsOn: ['src'], derivePath: 'kit:test' }, pose: {}, path } as unknown as DerivedDep<unknown>);

describe('booleanOfChildren with one operand', () => {
  it('paints in the group’s colors, not the operand’s parts', () => {
    const parts = pathFromParts([
      { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: RED },
      { path: { kind: 'rect', x: 20, y: 0, width: 10, height: 10 }, fill: RED },
    ])!;
    const out = booleanOfChildren({ data: { boolean: 'union' } }, [depOf(parts)]);
    expect(out).not.toBeNull();
    expect(derivedPartsOf(out)).toBeUndefined();
  });

  it('keeps a subtract group’s sole open outline', () => {
    const open = new PathBuilder().setOpenFill('none').moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build();
    expect(booleanOfChildren({ data: { boolean: 'subtract' } }, [depOf(open)])).toBe(open);
  });
});

it('uses the same regions as a drawn subtree, with own paint, clips, copies, and consuming children', () => {
  const rect = (x: number, y: number, width: number, height: number): Path => ({ kind: 'rect', x, y, width, height });
  const own = rect(0, 0, 10, 10);
  const clippedChild = rect(25, 0, 20, 10);
  const childClip = rect(20, 0, 15, 10);
  const consumed = rect(60, 0, 10, 10);
  const branch = {
    ...depOf(rect(22, 0, 2, 2)),
    node: { kind: 'mark', clipFromPose: () => childClip },
    children: [depOf(clippedChild)],
  } as unknown as DerivedDep<unknown>;
  const innerBoolean = {
    ...depOf(consumed), node: { kind: 'group', consumesChildren: true },
    children: [depOf(rect(80, 0, 10, 10))],
  } as unknown as DerivedDep<unknown>;
  const group = {
    ...depOf(own),
    node: { kind: 'group', copiesFromPose: () => [[1, 0, 0, 1, 0, 30]], clipFromPose: () => rect(20, 0, 50, 10) },
    children: [branch, innerBoolean],
  } as unknown as DerivedDep<unknown>;
  const result = booleanOfChildren({}, [group]);
  expect(result).not.toBeNull();
  for (const [x, y, drawn] of [
    [5, 5, true], [5, 35, false], [30, 5, true], [39, 5, false], [30, 35, true],
    [65, 5, true], [65, 35, true], [85, 5, false],
  ] as const) expect(pathContainsPoint(result!, x, y), `point ${x}, ${y}`).toBe(drawn);
});

it('clips an operand’s open outline without filling it', () => {
  const makeOpen = (from: number, to: number) =>
    new PathBuilder().setOpenFill('none').moveTo(from, 5).lineTo(to, 5).build();
  const clip = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as const;
  const parts = (path: Path) => operandParts({
    ...depOf(path), path: null,
    node: {
      id: asNodeId('operand'), kind: 'group', layer: 'main', pose: {}, data: {}, parent: null,
      children: [], clipFromPose: () => clip,
    },
    children: [depOf(path)],
  });
  const inside = makeOpen(1, 9);
  expect(parts(inside)).toEqual([inside]);
  const [crossing] = parts(makeOpen(-5, 15));
  if (crossing?.kind !== 'polygon') throw new Error('expected an open polygon path');
  expect(crossing.openFill).toBe('none');
  expect([...worldCoords(crossing)]).toEqual([0, 5, 10, 5]);
  const [outside] = parts(makeOpen(-5, -1));
  expect(outside?.kind === 'polygon' && outside.commands.length).toBe(0);

  const mixed = new PathBuilder().setOpenFill('none')
    .moveTo(2, 1).lineTo(4, 1).lineTo(4, 3).lineTo(2, 3).close()
    .moveTo(-5, 5).lineTo(15, 5).build();
  const [both] = parts(mixed);
  if (both?.kind !== 'polygon') throw new Error('expected a polygon path');
  expect([...both.commands].filter((command) => command === PATH_M)).toHaveLength(2);
  expect(pathContainsPoint(both, 3, 2)).toBe(true);
});

it('converts world-space copy matrices to a rotated parent’s derivation frame', () => {
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION,
  });
  const spec = { layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} } as const;
  const parent = scene.add({ ...spec, kind: 'group', pose: { ...spec.pose, rotation: Math.PI / 2 } });
  const boolean = scene.add({
    ...spec, kind: 'group', parent, dependsOn: 'children',
    derivePose: (node) => node.pose, derivePath: booleanOfChildren,
  });
  const operand = scene.add({
    ...spec, kind: 'group', parent: boolean,
    pose: { ...spec.pose, x: 25 },
    copiesFromPose: (world) => [[1, 0, 0, 1, world.y * 4, 0]],
  });
  scene.add({ ...spec, kind: 'mark', parent: operand });
  const result = derivedDepOf(scene, boolean)?.path;
  expect(result).toBeTruthy();
  expect(pathContainsPoint(result!, 30, 5)).toBe(true);
  expect(pathContainsPoint(result!, 30, -95)).toBe(true);
  expect(pathContainsPoint(result!, 130, 5)).toBe(false);
});

it('refreshes a nested Boolean operand when its own layer is hidden, undone, or redone', () => {
  const scene = createScene<object, 'base' | 'extra', RectPose>({ systemLayers: [{ id: 'base' }, { id: 'extra' }] });
  const spec = { layer: 'base', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} } as const;
  const boolean = scene.add({ ...spec, kind: 'group', dependsOn: 'children', derivePath: booleanOfChildren });
  const group = scene.add({ ...spec, kind: 'group', parent: boolean });
  scene.add({ ...spec, kind: 'mark', layer: 'extra', parent: group });
  const path = () => derivedDepOf(scene, boolean)?.path;
  expect(path()).toBeTruthy();
  scene.setLayerVisible('extra', false);
  expect(path()).toBeNull();
  scene.undo();
  expect(path()).toBeTruthy();
  scene.redo();
  expect(path()).toBeNull();
});
