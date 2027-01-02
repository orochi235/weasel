import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { loadFontOutlines, registerFontOutlines, unregisterFontOutlines } from '@weasel-js/font';
import { solidFill } from '@weasel-js/paint';
import { plainScene } from './testing/plainScene';
import { selectionRegion, selectionRegionSource, selectionRegionsSource } from './selectionRegion';

describe('selectionRegion leaves out what no export draws', () => {
  it('drops a node on an annotation layer, and answers null when that is all there is', () => {
    const { scene } = plainScene();
    expect(selectionRegion(scene, ['n'])).toBeNull();
    expect(selectionRegion(scene, ['r', 'n'])).toEqual({ x: 20, y: 20, width: 60, height: 40 });
  });

  it('drops a hidden node and a node on a hidden layer', () => {
    const { scene } = plainScene();
    scene.setHidden(asNodeId('e'), true);
    expect(selectionRegion(scene, ['e'])).toBeNull();
    expect(selectionRegion(scene, ['r', 'e'])).toEqual({ x: 20, y: 20, width: 60, height: 40 });
  });

  it('drops a node on a hidden layer, but boxes what its children draw', () => {
    const scene = createScene<unknown, 'main' | 'off', RectPose>({ systemLayers: [{ id: 'off', visible: false }, { id: 'main' }] });
    scene.add({ id: 'g', kind: 'group', layer: 'off', parent: null, pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} } as never);
    scene.add({ id: 'c', kind: 'mark', layer: 'main', parent: 'g', pose: { x: 10, y: 10, width: 20, height: 20 }, data: { shape: 'rect', fill: solidFill('#f00') } } as never);
    scene.add({ id: 'o', kind: 'mark', layer: 'off', parent: null, pose: { x: 200, y: 0, width: 5, height: 5 }, data: { shape: 'rect', fill: solidFill('#f00') } } as never);
    expect(selectionRegion(scene, ['o'])).toBeNull();
    expect(selectionRegion(scene, ['g', 'o'])).toEqual({ x: 10, y: 10, width: 20, height: 20 });
  });
});

type Layer = 'main' | 'off' | 'notes';
const layered = () => createScene<unknown, Layer, RectPose>({
  systemLayers: [{ id: 'off', visible: false }, { id: 'main' }, { id: 'notes', annotation: true }],
});
const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const red = { shape: 'rect', fill: solidFill('#f00') };

describe('selectionRegion frames what the selection draws, and only that', () => {
  it('leaves out a selected container\'s members on an annotation layer', () => {
    const scene = layered();
    scene.add({ id: 'g', kind: 'group', layer: 'main', parent: null, pose: rect(10, 10, 20, 20), data: {} } as never);
    scene.add({ id: 'c', kind: 'mark', layer: 'main', parent: 'g', pose: rect(0, 0, 20, 20), data: red } as never);
    scene.add({ id: 'n', kind: 'mark', layer: 'notes', parent: 'g', pose: rect(200, 0, 5, 5), data: red } as never);
    expect(selectionRegion(scene, ['g'])).toEqual(rect(10, 10, 20, 20));
  });

  it('takes in the copies a selected container draws', () => {
    const scene = layered();
    scene.add({ id: 's', kind: 'group', layer: 'main', parent: null, pose: rect(10, 10, 20, 20), data: {}, copiesFromPose: () => [[1, 0, 0, 1, 100, 0]] } as never);
    scene.add({ id: 'c', kind: 'mark', layer: 'main', parent: 's', pose: rect(0, 0, 20, 20), data: red } as never);
    expect(selectionRegion(scene, ['s'])).toEqual(rect(10, 10, 120, 20));
    expect(selectionRegion(scene, ['c'])).toEqual(rect(10, 10, 120, 20));
  });

  it('takes in the copies a container nested in the selection draws', () => {
    const scene = layered();
    scene.add({ id: 'g', kind: 'group', layer: 'main', parent: null, pose: rect(10, 10, 20, 20), data: {} } as never);
    scene.add({ id: 's', kind: 'group', layer: 'main', parent: 'g', pose: rect(0, 0, 20, 20), data: {}, copiesFromPose: () => [[1, 0, 0, 1, 100, 0]] } as never);
    scene.add({ id: 'c', kind: 'mark', layer: 'main', parent: 's', pose: rect(0, 0, 20, 20), data: red } as never);
    expect(selectionRegion(scene, ['g'])).toEqual(rect(10, 10, 120, 20));
  });

  it('answers null for an operand, which only its consuming node draws', () => {
    const scene = layered();
    scene.add({ id: 'b', kind: 'mark', layer: 'main', parent: null, pose: rect(0, 0, 10, 10), data: red, consumesChildren: true } as never);
    scene.add({ id: 'o', kind: 'mark', layer: 'main', parent: 'b', pose: rect(50, 50, 10, 10), data: red } as never);
    expect(selectionRegion(scene, ['o'])).toBeNull();
  });

  it('answers null for a consuming node on a hidden layer, whose operands are not drawn either', () => {
    const scene = layered();
    scene.add({ id: 'b', kind: 'mark', layer: 'off', parent: null, pose: rect(0, 0, 10, 10), data: red, consumesChildren: true } as never);
    scene.add({ id: 'o', kind: 'mark', layer: 'main', parent: 'b', pose: rect(50, 50, 10, 10), data: red } as never);
    expect(selectionRegion(scene, ['b'])).toBeNull();
  });

  it('omits a consuming mark whose derived path is empty', () => {
    const scene = layered();
    const driver = scene.add({ kind: 'mark', layer: 'main', pose: rect(0, 0, 10, 10), data: red });
    const id = scene.add({
      kind: 'mark', layer: 'main', pose: rect(0, 0, 100, 100), data: {},
      dependsOn: [driver], derivePath: () => null, consumesChildren: true,
    });
    expect(selectionRegion(scene, [id])).toBeNull();
  });

  it.each([false, true])('frames a label whose derived path is empty (clipped: %s)', async (clipped) => {
    registerFontOutlines('sans-serif', {}, new ArrayBuffer(4), {
      parser: () => ({ unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => '' }),
    });
    try {
      await loadFontOutlines('sans-serif');
      const scene = layered();
      const parent = scene.add({
        kind: 'group', layer: 'main', pose: rect(0, 0, 100, 100), data: {},
        ...(clipped ? { clip: 'outline' as const } : {}),
      });
      const driver = scene.add({ kind: 'mark', layer: 'main', pose: rect(0, 0, 10, 10), data: red });
      const id = scene.add({
        kind: 'mark', layer: 'main', parent, pose: rect(10, 10, 5, 5), data: { label: 'Name' },
        dependsOn: [driver], derivePath: () => null,
      });
      const region = selectionRegion(scene, [id]);
      expect(region?.width).toBeGreaterThan(5);
      expect(region?.x).toBeGreaterThan(10);
    } finally {
      unregisterFontOutlines('sans-serif');
    }
  });

  it('answers null for a box with no area, which no format can write', () => {
    const scene = layered();
    scene.add({ id: 'flat', kind: 'mark', layer: 'main', parent: null, pose: rect(0, 10, 40, 0), data: red } as never);
    expect(selectionRegion(scene, ['flat'])).toBeNull();
    expect(() => selectionRegionSource(['flat'])(scene)).toThrow(/draws nothing/);
  });
});

describe('selectionRegion at an export scale', () => {
  it('measures a screen-pixel stroke at the scale the export draws it', () => {
    const { scene } = plainScene();
    scene.update(asNodeId('r'), { data: { ...(scene.get(asNodeId('r'))!.data as object), stroke: { paint: solidFill('#000'), width: { px: 10 } } } });
    // 10 output px at scale 0.5 is 20 world units: a half-width of 10 past each edge.
    expect(selectionRegion(scene, ['r'], { scale: 0.5 })).toEqual({ x: 10, y: 10, width: 80, height: 60 });
    expect(selectionRegion(scene, ['r'], { scale: 2, name: 'S' })).toEqual({ x: 17.5, y: 17.5, width: 65, height: 45, name: 'S' });
  });

  it('measures a screen-pixel stroke at the magnitude of a scale that flips the image', () => {
    const { scene } = plainScene();
    scene.update(asNodeId('r'), { data: { ...(scene.get(asNodeId('r'))!.data as object), stroke: { paint: solidFill('#000'), width: { px: 10 } } } });
    expect(selectionRegion(scene, ['r'], { scale: -0.5 })).toEqual(selectionRegion(scene, ['r'], { scale: 0.5 }));
    expect(selectionRegion(scene, ['r'], { scale: -2 })).toEqual({ x: 17.5, y: 17.5, width: 65, height: 45 });
  });
});

describe('selectionRegionSource', () => {
  it('reads the bounds from the document it is handed', () => {
    const { scene } = plainScene();
    const read = selectionRegionSource(['r'], { name: 'Selection' });
    expect(read(scene)).toEqual({ x: 20, y: 20, width: 60, height: 40, name: 'Selection' });
    scene.setPose(asNodeId('r'), { x: 30, y: 20, width: 90, height: 40 });
    expect(read(scene)).toMatchObject({ x: 30, width: 90 });
    expect(selectionRegionsSource(['r'])(scene)).toEqual([{ x: 30, y: 20, width: 90, height: 40 }]);
  });

  it('fails when the selection draws nothing in that document', () => {
    const { scene } = plainScene();
    expect(() => selectionRegionSource(['n'])(scene)).toThrow(/draws nothing/);
  });
});
