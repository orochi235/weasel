/**
 * A boolean group derives the same geometry through `@weasel-js/core/engine` alone as through the main entry: its
 * built-in operands and their clips are read in core, not by painter modules that only the canvas loads. Nothing
 * here may import the barrel or a canvas module, which would install the painter-backed readers and hide a gap.
 */
import { describe, expect, it } from 'vitest';
import { pathContainsPoint, type Path } from '@weasel-js/geom';
import { booleanOfChildren, createScene, derivedDepOf, documentOf, unionOfChildren } from './engine';
import type { NodeId, RectPose } from './engine';

type Data = Record<string, unknown>;
const box = (x: number, y: number, width = 100, height = 100, rotation?: number): RectPose =>
  ({ x, y, width, height, ...(rotation === undefined ? {} : { rotation }) });

function booleanScene(op: string) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const group = scene.add({
    kind: 'mark', consumesChildren: true, dependsOn: 'children',
    derivePath: booleanOfChildren as never, derivePose: unionOfChildren as never,
    layer: 'main', pose: box(0, 0, 0, 0), data: { boolean: op },
  });
  const pathOf = (): Path | null => derivedDepOf(documentOf(scene), group)?.path ?? null;
  return { scene, group, pathOf };
}

const covers = (path: Path | null, x: number, y: number) => path !== null && pathContainsPoint(path, x, y);

describe('a boolean group on the engine entry alone', () => {
  it.each([
    ['a rect shape', { shape: 'rect' }],
    ['an ellipse', { shape: 'ellipse' }],
    ['a data path', { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } }],
    ['an image', { image: { src: 'data:image/png;base64,' } }],
    ['a plain rect mark (the rect fallback)', {}],
  ])('takes %s as an operand', (_name, data) => {
    const { scene, group, pathOf } = booleanScene('union');
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(0, 0), data });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(300, 0), data: { shape: 'rect' } });
    const p = pathOf();
    expect([covers(p, 50, 50), covers(p, 350, 50), covers(p, 200, 50)]).toEqual([true, true, false]);
  });

  it('takes a path-posed mark as an operand', () => {
    const { scene, group, pathOf } = booleanScene('union');
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { kind: 'rect', x: 0, y: 0, width: 100, height: 100 } as never, data: {} });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(300, 0), data: { shape: 'rect' } });
    expect(covers(pathOf(), 50, 50)).toBe(true);
  });

  it('reads an ellipse by its outline, not its box', () => {
    const { scene, group, pathOf } = booleanScene('union');
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(0, 0), data: { shape: 'ellipse' } });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(300, 0), data: { shape: 'rect' } });
    expect([covers(pathOf(), 50, 50), covers(pathOf(), 3, 3)]).toEqual([true, false]);
  });

  it('turns a rotated operand through its pose frame', () => {
    const { scene, group, pathOf } = booleanScene('union');
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(0, 0, 100, 100, Math.PI / 4), data: { shape: 'rect' } });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(300, 0), data: { shape: 'rect' } });
    // A diamond reaching 70.7 from the centre: above the box's top edge, and not in its corner.
    expect([covers(pathOf(), 50, -15), covers(pathOf(), 3, 3)]).toEqual([true, false]);
  });

  it('cuts a nested group operand to a clipFromPose that excludes its path', () => {
    const { scene, group, pathOf } = booleanScene('intersect');
    const square = { kind: 'rect', x: 0, y: 0, width: 100, height: 100 };
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(0, 0), data: { path: square } });
    const clipped = scene.add({
      kind: 'group', layer: 'main', parent: group, pose: box(0, 0), data: {},
      clipFromPose: () => ({ kind: 'rect', x: 500, y: 500, width: 10, height: 10 }),
    } as never) as NodeId;
    scene.add({ kind: 'mark', layer: 'main', parent: clipped, pose: box(0, 0), data: { path: square } });
    expect(covers(pathOf(), 50, 50)).toBe(false);
  });

  it('cuts a group operand declaring clip: \'outline\' to its box', () => {
    const { scene, group, pathOf } = booleanScene('union');
    const clipped = scene.add({ kind: 'group', layer: 'main', parent: group, pose: box(0, 0, 50, 100), data: {}, clip: 'outline' });
    scene.add({ kind: 'mark', layer: 'main', parent: clipped, pose: box(0, 0), data: { shape: 'rect' } });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(300, 0), data: { shape: 'rect' } });
    const p = pathOf();
    expect([covers(p, 25, 50), covers(p, 75, 50), covers(p, 350, 50)]).toEqual([true, false, true]);
  });
});
